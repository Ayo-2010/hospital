/**
 * "Who am I?" — also the point where a session is re-validated against the
 * database, so a revoked role or deactivated account cannot keep browsing for
 * the lifetime of the cookie.
 */
export default defineEventHandler(async (event) => {
  const current = await getSessionUser(event)
  if (!current) {
    return { success: false as const, data: null }
  }

  const user = await prisma.user.findUnique({
    where: { id: current.id },
    include: USER_ACCESS_INCLUDE,
  })

  if (!user || user.status !== 'ACTIVE') {
    await endSession(event)
    return { success: false as const, data: null }
  }

  const sessionUser = toSessionUser(user)

  // Refresh the cookie: picks up permission changes and slides the expiry.
  await startSession(event, sessionUser)

  return ok({ user: sessionUser })
})
