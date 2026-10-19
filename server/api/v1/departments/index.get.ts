export default defineEventHandler(async (event) => {
  const query = getQuery(event)

  // The public booking form only wants departments it can actually book into.
  const bookableOnly = query.bookable === 'true'

  const departments = await prisma.department.findMany({
    where: {
      status: 'ACTIVE',
      ...(bookableOnly ? { doctors: { some: { isAvailable: true } } } : {}),
    },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      location: true,
      phone: true,
      _count: { select: { doctors: true } },
    },
  })

  return ok(
    departments.map((department) => ({
      id: department.id,
      name: department.name,
      slug: department.slug,
      description: department.description,
      location: department.location,
      phone: department.phone,
      doctorCount: department._count.doctors,
    })),
  )
})
