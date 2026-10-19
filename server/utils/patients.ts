import type { Gender } from '@prisma/client'
import { prisma } from './prisma'
import { nextPatientNumber, retryOnUnique } from './identifiers'

export interface PatientDraft {
  firstName: string
  lastName: string
  phone: string
  email?: string | null
  dateOfBirth?: string | null
  gender?: Gender
}

/**
 * Finds the patient record that belongs to whoever is booking, creating one
 * only when there genuinely is not one yet.
 *
 * Order of preference:
 *   1. the signed-in caller's own Patient record (a returning patient, or a
 *      relative booking on their behalf stays on their own file),
 *   2. an existing chart matching the phone number supplied on the form,
 *   3. a brand new chart.
 */
export async function findOrCreatePatient(
  draft: PatientDraft,
  options: { patientId?: string | null } = {},
) {
  const dateOfBirth = draft.dateOfBirth ? new Date(draft.dateOfBirth) : null
  const gender = draft.gender ?? 'UNDISCLOSED'

  if (options.patientId) {
    const existing = await prisma.patient.findUnique({
      where: { id: options.patientId },
      select: { id: true, email: true, dateOfBirth: true },
    })

    if (existing) {
      return prisma.patient.update({
        where: { id: existing.id },
        data: {
          // Fill in details the booking form knows but the chart is missing.
          email: existing.email ?? draft.email ?? undefined,
          dateOfBirth: dateOfBirth ?? undefined,
        },
        select: { id: true, patientNumber: true, firstName: true, lastName: true },
      })
    }
  }

  const byPhone = await prisma.patient.findFirst({
    where: { phone: draft.phone },
    orderBy: { createdAt: 'asc' },
    select: { id: true, patientNumber: true, firstName: true, lastName: true },
  })

  if (byPhone) return byPhone

  return retryOnUnique(async (attempt) => {
    const patientNumber = await nextPatientNumber(attempt)

    return prisma.patient.create({
      data: {
        patientNumber,
        firstName: draft.firstName,
        lastName: draft.lastName,
        phone: draft.phone,
        email: draft.email ?? null,
        dateOfBirth: dateOfBirth ?? new Date('1900-01-01T00:00:00Z'),
        gender,
        status: 'ACTIVE',
      },
      select: { id: true, patientNumber: true, firstName: true, lastName: true },
    })
  })
}
