import bcrypt from 'bcryptjs'
import { z } from 'zod'

const resetSchema = z.object({
  token: z.string().min(32, 'This reset link is not valid'),
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    .max(72, 'Password is too long'),
})

export default defineEventHandler(async (event) => {
  const { token, password } = await validateBody(event, resetSchema)

  enforceRateLimit(event, 'reset-password', '', {
    limit: 20,
    windowMs: 60 * 60_000,
    message: 'Too many reset attempts from this network. Please try again later.',
  })

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashResetToken(token) },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  })

  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
    throw createError({
      statusCode: 400,
      statusMessage: 'This reset link is invalid or has expired. Please request a new one.',
    })
  }

  const passwordHash = await bcrypt.hash(password, 12)

  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
    // Burn this token, and every other outstanding link for the account.
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.passwordResetToken.updateMany({
      where: { userId: record.userId, usedAt: null },
      data: { usedAt: new Date() },
    }),
  ])

  recordAudit(event, record.userId, {
    action: 'reset_password',
    resource: 'user',
    resourceId: record.userId,
  })

  return ok({ reset: true })
})
