import type { Prisma } from '@prisma/client'

/**
 * Appointment list, automatically scoped to the caller:
 *   - `appointments.read.all` (admin, management, reception) sees everything,
 *   - a clinician sees their own clinic list,
 *   - a patient sees their own bookings only.
 */
export default defineEventHandler(async (event) => {
  const actor = await resolveActor(event)
  const query = getQuery(event)

  const page = intQuery(query.page, 1, 1, 10_000)
  const limit = intQuery(query.limit, 20, 1, 100)

  const where: Prisma.AppointmentWhereInput = {}

  if (typeof query.status === 'string' && isAppointmentStatus(query.status)) {
    where.status = query.status
  }

  if (hasPermission(actor.user, 'appointments.read.all')) {
    if (typeof query.departmentId === 'string' && query.departmentId) {
      where.departmentId = query.departmentId
    }
    if (typeof query.doctorId === 'string' && query.doctorId) {
      where.doctorId = query.doctorId
    }
    if (typeof query.patientId === 'string' && query.patientId) {
      where.patientId = query.patientId
    }
  } else if (actor.doctorId) {
    where.doctorId = actor.doctorId
  } else if (actor.patientId) {
    where.patientId = actor.patientId
  } else {
    throw createError({
      statusCode: 403,
      statusMessage: 'No patient or staff profile is linked to this account.',
    })
  }

  const [rows, total] = await Promise.all([
    prisma.appointment.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { scheduledStart: 'desc' },
      select: APPOINTMENT_SELECT,
    }),
    prisma.appointment.count({ where }),
  ])

  return paginated(rows.map(serializeAppointment), total, page, limit)
})
