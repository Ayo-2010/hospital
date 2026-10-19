import type { Prisma } from '@prisma/client'

/**
 * The patient register. `patients.read` is a staff capability — a patient
 * reading their own chart goes through `/patients/:id` instead, which checks
 * ownership rather than a blanket permission.
 */
export default defineEventHandler(async (event) => {
  await requirePermission(event, 'patients.read')

  const query = getQuery(event)
  const page = intQuery(query.page, 1, 1, 10_000)
  const limit = intQuery(query.limit, 20, 1, 100)
  const search = typeof query.search === 'string' ? query.search.trim() : ''

  const where: Prisma.PatientWhereInput = {}

  if (search) {
    where.OR = [
      { firstName: { contains: search, mode: 'insensitive' } },
      { lastName: { contains: search, mode: 'insensitive' } },
      { patientNumber: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search } },
    ]
  }

  const [rows, total] = await Promise.all([
    prisma.patient.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        patientNumber: true,
        firstName: true,
        lastName: true,
        dateOfBirth: true,
        gender: true,
        phone: true,
        email: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.patient.count({ where }),
  ])

  return paginated(rows, total, page, limit)
})
