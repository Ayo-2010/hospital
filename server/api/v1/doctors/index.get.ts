import type { Prisma } from '@prisma/client'

const doctorCard = {
  id: true,
  specialization: true,
  subSpecialization: true,
  bio: true,
  yearsExperience: true,
  consultationFee: true,
  isAvailable: true,
  department: { select: { id: true, name: true, slug: true } },
  staff: {
    select: {
      id: true,
      jobTitle: true,
      user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
    },
  },
} satisfies Prisma.DoctorSelect

/**
 * Public directory used by the appointment booking form.
 * Only directory-safe fields are selected — no contact details, no records.
 */
export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const departmentSlug =
    typeof query.departmentSlug === 'string' ? query.departmentSlug.trim() : ''
  const search = typeof query.search === 'string' ? query.search.trim() : ''
  const take = intQuery(query.limit, 50, 1, 100)

  const where: Prisma.DoctorWhereInput = {}

  if (departmentSlug) where.department = { slug: departmentSlug }
  if (query.availableOnly !== 'false') where.isAvailable = true

  if (search) {
    where.OR = [
      { specialization: { contains: search, mode: 'insensitive' } },
      { staff: { user: { firstName: { contains: search, mode: 'insensitive' } } } },
      { staff: { user: { lastName: { contains: search, mode: 'insensitive' } } } },
    ]
  }

  const doctors = await prisma.doctor.findMany({
    where,
    take,
    orderBy: [{ staff: { user: { lastName: 'asc' } } }],
    select: doctorCard,
  })

  return ok(
    doctors.map((doctor) => ({
      id: doctor.id,
      firstName: doctor.staff.user.firstName,
      lastName: doctor.staff.user.lastName,
      name: `Dr ${doctor.staff.user.firstName} ${doctor.staff.user.lastName}`,
      avatarUrl: doctor.staff.user.avatarUrl,
      jobTitle: doctor.staff.jobTitle,
      specialization: doctor.specialization,
      subSpecialization: doctor.subSpecialization,
      bio: doctor.bio,
      yearsExperience: doctor.yearsExperience,
      consultationFee: Number(doctor.consultationFee),
      isAvailable: doctor.isAvailable,
      department: doctor.department,
    })),
  )
})
