export default defineEventHandler(async (event) => {
  const actor = await resolveActor(event)
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'A patient id is required.' })
  }

  // The patient themself, or a member of staff holding `patients.read`.
  assertPatientAccess(actor, id)

  const patient = await prisma.patient.findUnique({
    where: { id },
    select: {
      id: true,
      patientNumber: true,
      firstName: true,
      lastName: true,
      middleName: true,
      dateOfBirth: true,
      gender: true,
      bloodGroup: true,
      genotype: true,
      phone: true,
      email: true,
      address: true,
      city: true,
      state: true,
      country: true,
      status: true,
      createdAt: true,
      emergencyContacts: {
        select: { id: true, name: true, phone: true, relationship: true },
      },
      allergies: {
        select: { id: true, allergen: true, reaction: true, severity: true, status: true },
      },
    },
  })

  if (!patient) {
    throw createError({ statusCode: 404, statusMessage: 'Patient not found.' })
  }

  recordAudit(event, actor.user.id, {
    action: 'read',
    resource: 'patient',
    resourceId: patient.id,
    newValues: { selfAccess: actor.patientId === patient.id },
  })

  return ok(patient)
})
