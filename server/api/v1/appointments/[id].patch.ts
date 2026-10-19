import type { Prisma } from '@prisma/client'
import { z } from 'zod'

const updateSchema = z.object({
  status: z
    .enum(['CONFIRMED', 'CHECKED_IN', 'IN_CONSULTATION', 'COMPLETED', 'CANCELLED', 'NO_SHOW'])
    .optional(),
  scheduledStart: z.string().datetime({ offset: true }).optional(),
  notes: z.string().trim().max(2000).optional(),
  reason: z.string().trim().max(1000).optional(),
})

/**
 * Staff who run the clinic confirm, reschedule or close an appointment.
 * A patient may only cancel their own, and nothing else.
 */
export default defineEventHandler(async (event) => {
  const actor = await resolveActor(event)
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'An appointment id is required.' })
  }

  const input = await validateBody(event, updateSchema)

  const appointment = await prisma.appointment.findUnique({
    where: { id },
    select: {
      id: true,
      patientId: true,
      doctorId: true,
      departmentId: true,
      status: true,
    },
  })

  if (!appointment) {
    throw createError({ statusCode: 404, statusMessage: 'Appointment not found.' })
  }

  const isOwn = actor.patientId !== null && actor.patientId === appointment.patientId
  const isTheirClinic = actor.doctorId !== null && actor.doctorId === appointment.doctorId
  const canManageAll = hasPermission(actor.user, 'appointments.read.all')

  // Same rule as GET /appointments/[id]: clinic-wide editing requires
  // `appointments.read.all`, not merely sharing a department.
  const isStaffEditor =
    (isTheirClinic || canManageAll) && hasPermission(actor.user, 'appointments.update')

  if (!isStaffEditor) {
    const patientMayCancel =
      isOwn &&
      hasPermission(actor.user, 'appointments.cancel') &&
      input.status === PATIENT_CANCELLABLE_STATUS &&
      input.scheduledStart === undefined &&
      input.notes === undefined &&
      input.reason === undefined

    if (!patientMayCancel) {
      throw createError({
        statusCode: 403,
        statusMessage: 'You do not have access to change this appointment.',
      })
    }
  }

  const closed =
    appointment.status === 'COMPLETED' ||
    appointment.status === 'CANCELLED' ||
    appointment.status === 'NO_SHOW'

  if (closed && input.status && input.status !== appointment.status) {
    throw createError({
      statusCode: 409,
      statusMessage: 'This appointment is already closed and cannot be changed.',
    })
  }

  const data: Prisma.AppointmentUpdateInput = {}

  if (input.status) data.status = input.status
  if (input.notes !== undefined) data.notes = input.notes
  if (input.reason !== undefined) data.reason = input.reason

  if (input.scheduledStart) {
    const start = new Date(input.scheduledStart)
    data.scheduledStart = start
    data.scheduledEnd = new Date(start.getTime() + SLOT_MINUTES * 60_000)
  }

  const updated = await prisma.appointment.update({
    where: { id },
    data,
    select: APPOINTMENT_SELECT,
  })

  recordAudit(event, actor.user.id, {
    action: 'update',
    resource: 'appointment',
    resourceId: id,
    oldValues: { status: appointment.status },
    newValues: input,
  })

  return ok(serializeAppointment(updated))
})
