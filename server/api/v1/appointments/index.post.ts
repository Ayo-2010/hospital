import { z } from 'zod'

/**
 * Public appointment request.
 *
 * No session is required — this is the form on the public website. It creates
 * (or matches) a patient chart and files the request as PENDING, which is what
 * reception then confirms. Staff confirm or reschedule afterwards.
 */
const bookingSchema = z.object({
  firstName: z.string().trim().min(2, 'Enter the patient\u2019s first name').max(60),
  lastName: z.string().trim().min(2, 'Enter the patient\u2019s last name').max(60),
  phone: z.string().trim().min(7, 'Enter a phone number we can reach you on').max(20),
  email: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().toLowerCase().email('Enter a valid email address').optional(),
  ),
  dateOfBirth: z
    .string()
    .trim()
    .refine((value) => !Number.isNaN(Date.parse(value)), 'Enter a valid date of birth')
    .refine((value) => Date.parse(value) < Date.now(), 'Date of birth must be in the past'),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNDISCLOSED']).default('UNDISCLOSED'),
  departmentSlug: z.string().trim().min(1, 'Choose a department'),
  doctorId: z.string().uuid('Choose a doctor from the list').optional(),
  appointmentType: z
    .enum(['IN_PERSON', 'TELEMEDICINE', 'FOLLOW_UP', 'SPECIALIST', 'EMERGENCY'])
    .default('IN_PERSON'),
  preferredDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a preferred date'),
  timePreference: z.enum(['morning', 'afternoon', 'any']).default('any'),
  reason: z.string().trim().max(1000, 'Please keep the description under 1000 characters').optional(),
})

export default defineEventHandler(async (event) => {
  const input = await validateBody(event, bookingSchema)

  const department = await prisma.department.findFirst({
    where: { slug: input.departmentSlug, status: 'ACTIVE' },
    select: { id: true, name: true },
  })

  if (!department) {
    throw createError({
      statusCode: 400,
      statusMessage: 'That department is not open for booking. Please choose another.',
    })
  }

  const doctor = input.doctorId
    ? await prisma.doctor.findFirst({
        where: { id: input.doctorId, isAvailable: true },
        select: BOOKABLE_DOCTOR_SELECT,
      })
    : await prisma.doctor.findFirst({
        where: { departmentId: department.id, isAvailable: true },
        orderBy: { appointments: { _count: 'asc' } },
        select: BOOKABLE_DOCTOR_SELECT,
      })

  if (!doctor) {
    throw createError({
      statusCode: 409,
      statusMessage: `No doctor is currently available in ${department.name}. Please choose another department.`,
    })
  }

  const { start, end } = buildAppointmentSlot(input.preferredDate, input.timePreference)

  if (start.getTime() < Date.now()) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Please choose a preferred date in the future.',
    })
  }

  // If a signed-in patient is booking, keep the appointment on their own chart.
  const sessionUser = await getSessionUser(event)
  let patientId: string | null = null

  if (sessionUser) {
    const own = await prisma.patient.findUnique({
      where: { userId: sessionUser.id },
      select: { id: true },
    })
    patientId = own?.id ?? null
  }

  const patient = await findOrCreatePatient(
    {
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
      email: input.email ?? null,
      dateOfBirth: input.dateOfBirth,
      gender: input.gender,
    },
    { patientId },
  )

  const appointment = await retryOnUnique(async (attempt) => {
    const appointmentNumber = await nextAppointmentNumber(attempt)

    return prisma.appointment.create({
      data: {
        appointmentNumber,
        patientId: patient.id,
        doctorId: doctor.id,
        departmentId: doctor.departmentId ?? department.id,
        appointmentType: input.appointmentType,
        scheduledStart: start,
        scheduledEnd: end,
        reason: input.reason ?? null,
        status: 'PENDING',
      },
      select: APPOINTMENT_SELECT,
    })
  })

  return ok({
    appointmentNumber: appointment.appointmentNumber,
    status: appointment.status,
    type: appointment.appointmentType,
    scheduledStart: appointment.scheduledStart,
    scheduledEnd: appointment.scheduledEnd,
    patientName: appointmentPatientName(appointment),
    doctorName: appointmentDoctorName(appointment),
    departmentName: appointment.department.name,
  })
})
