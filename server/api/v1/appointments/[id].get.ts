export default defineEventHandler(async (event) => {
  const actor = await resolveActor(event)
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'An appointment id is required.' })
  }

  const appointment = await prisma.appointment.findUnique({
    where: { id },
    select: { ...APPOINTMENT_SELECT, patientId: true, doctorId: true, departmentId: true },
  })

  if (!appointment) {
    throw createError({ statusCode: 404, statusMessage: 'Appointment not found.' })
  }

  const isOwn = actor.patientId !== null && actor.patientId === appointment.patientId
  const isTheirClinic = actor.doctorId !== null && actor.doctorId === appointment.doctorId
  const canSeeAll = hasPermission(actor.user, 'appointments.read.all')

  // Deliberately no department-wide shortcut: the list endpoint scopes a
  // clinician to their own clinic, so the by-id endpoint must match. Anyone who
  // needs the whole department holds `appointments.read.all`.
  if (!isOwn && !isTheirClinic && !canSeeAll) {
    throw createError({
      statusCode: 403,
      statusMessage: 'You do not have access to this appointment.',
    })
  }

  recordAudit(event, actor.user.id, {
    action: 'read',
    resource: 'appointment',
    resourceId: appointment.id,
  })

  return ok(serializeAppointment(appointment))
})
