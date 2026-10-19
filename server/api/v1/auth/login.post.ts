import bcrypt from 'bcryptjs'
import { z } from 'zod'

/**
 * A real bcrypt hash. When the email is unknown we still spend the cost of a
 * comparison so the response time cannot be used to enumerate accounts.
 */
const DUMMY_HASH = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
})

export default defineEventHandler(async (event) => {
  const { email, password } = await validateBody(event, loginSchema)

  // Two counters: one per address (stops spraying many accounts from a single
  // host) and one per address+account (stops a slow brute force on one account
  // without letting a shared hospital NAT lock everyone out).
  enforceRateLimit(event, 'login-ip', '', { limit: 60, windowMs: 15 * 60_000 })
  enforceRateLimit(event, 'login-account', email, {
    limit: 10,
    windowMs: 15 * 60_000,
    message: 'Too many sign-in attempts for this account. Please wait 15 minutes or reset your password.',
  })

  const invalid = () =>
    createError({ statusCode: 401, statusMessage: 'Invalid email or password.' })

  const user = await prisma.user.findUnique({
    where: { email },
    include: USER_ACCESS_INCLUDE,
  })

  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH).catch(() => false)
    throw invalid()
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash).catch(() => false)
  if (!passwordMatches) throw invalid()

  if (user.status !== 'ACTIVE') {
    throw createError({
      statusCode: 403,
      statusMessage: 'This account is not active. Please contact the hospital.',
    })
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  })

  const sessionUser = toSessionUser(user)
  await startSession(event, sessionUser)

  // A successful sign-in proves ownership, so earlier typos should not keep
  // counting against the account.
  resetRateLimit('login-account', email)
  recordAudit(event, sessionUser.id, {
    action: 'login',
    resource: 'user',
    resourceId: sessionUser.id,
  })

  return ok({ user: sessionUser })
})
