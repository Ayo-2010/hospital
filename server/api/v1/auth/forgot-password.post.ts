import { z } from 'zod'

const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
})

/**
 * Issues a single-use password reset token.
 *
 * The response is deliberately identical whether or not the address exists, so
 * this endpoint cannot be used to discover which emails have accounts.
 */
export default defineEventHandler(async (event) => {
  const { email } = await validateBody(event, forgotSchema)

  enforceRateLimit(event, 'forgot-password', '', {
    limit: 10,
    windowMs: 60 * 60_000,
    message: 'Too many password-reset requests from this network. Please try again later.',
  })

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, status: true },
  })

  let devToken: string | undefined

  if (user && user.status === 'ACTIVE') {
    const { token, tokenHash, expiresAt } = createResetToken()

    await prisma.$transaction([
      // Any earlier unused link stops working the moment a new one is issued.
      prisma.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
      prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt },
      }),
    ])

    const origin = getRequestURL(event).origin
    const link = `${origin}/auth/reset-password?token=${token}`

    // No mail transport is configured yet, so the link is recorded on the server.
    // Wire an email provider here and drop the devToken return below.
    console.info(`[auth] password reset link for ${email}: ${link}`)

    if (process.env.NODE_ENV !== 'production') {
      devToken = token
    }
  }

  return ok({
    requested: true,
    ...(devToken ? { devResetToken: devToken, devNote: 'Returned because NODE_ENV is not production.' } : {}),
  })
})
