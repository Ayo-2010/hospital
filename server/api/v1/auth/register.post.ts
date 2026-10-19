import bcrypt from 'bcryptjs'
import { z } from 'zod'

const registerSchema = z.object({
  firstName: z.string().trim().min(2, 'Enter your first name').max(60),
  lastName: z.string().trim().min(2, 'Enter your last name').max(60),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    .max(72, 'Password is too long'),
  phone: z.string().trim().min(7, 'Enter a valid phone number').max(20).optional(),
})

export default defineEventHandler(async (event) => {
  const input = await validateBody(event, registerSchema)

  enforceRateLimit(event, 'register', '', {
    limit: 10,
    windowMs: 60 * 60_000,
    message: 'Too many sign-up attempts from this network. Please try again later.',
  })

  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  })

  if (existing) {
    throw createError({
      statusCode: 409,
      statusMessage: 'An account with this email already exists.',
    })
  }

  const patientRole = await prisma.role.findUnique({
    where: { name: 'PATIENT' },
    select: { id: true },
  })

  if (!patientRole) {
    throw createError({
      statusCode: 500,
      statusMessage: 'The PATIENT role is missing. Run `pnpm db:seed` against this database.',
    })
  }

  const passwordHash = await bcrypt.hash(input.password, 12)

  let user
  try {
    user = await prisma.user.create({
      data: {
        email: input.email,
        phone: input.phone,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        status: 'ACTIVE',
        roles: { create: [{ roleId: patientRole.id }] },
      },
      include: USER_ACCESS_INCLUDE,
    })
  } catch (error) {
    // `email` and `phone` are both unique. The pre-check above catches the
    // common case; this handles a concurrent signup and a phone that is
    // already on another account.
    if (!isUniqueViolation(error)) throw error

    const target = (error as { meta?: { target?: unknown } }).meta?.target
    const field = Array.isArray(target) ? String(target[0]) : String(target ?? '')

    throw createError({
      statusCode: 409,
      statusMessage:
        field === 'phone'
          ? 'This phone number is already registered. Try signing in instead.'
          : 'An account with this email already exists.',
    })
  }

  // Registered patients sign in explicitly, so the UI keeps its
  // "account created — please sign in" step.
  return ok({ user: toSessionUser(user) })
})
