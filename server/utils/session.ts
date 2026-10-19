import { useSession, createError, type H3Event } from 'h3'
import type { AuthSession, SessionUser } from '#shared/types/auth'

/**
 * The session is an encrypted, tamper-proof cookie (h3 `sealSession`, i.e. iron)
 * keyed by AUTH_SECRET. Nothing about the user is trusted unless it round-trips
 * through that seal, which is what makes the cookie safe to put roles in.
 */
export const SESSION_COOKIE = 'medcore_session'
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7 // 7 days

/** iron-webcrypto refuses to derive a key from anything shorter. */
const MIN_SECRET_LENGTH = 32

function sessionConfig(event: H3Event) {
  const { authSecret } = useRuntimeConfig(event)

  if (!authSecret || authSecret.length < MIN_SECRET_LENGTH) {
    throw createError({
      statusCode: 500,
      statusMessage:
        `AUTH_SECRET must be at least ${MIN_SECRET_LENGTH} characters — sessions cannot be signed without it. ` +
        'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'base64url\'))"',
    })
  }

  return {
    name: SESSION_COOKIE,
    password: authSecret,
    cookie: {
      httpOnly: true,
      sameSite: 'lax' as const,
      // Secure cookies over HTTPS only; local development runs on plain HTTP.
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SESSION_MAX_AGE,
    },
  }
}

/**
 * Reads the session, treating an absent or tampered cookie as "signed out"
 * rather than letting the crypto layer turn it into a 500.
 */
export async function getSessionUser(event: H3Event): Promise<SessionUser | null> {
  try {
    const session = await useSession<AuthSession>(event, sessionConfig(event))
    return session.data?.user?.id ? session.data.user : null
  } catch {
    return null
  }
}

export async function startSession(event: H3Event, user: SessionUser): Promise<void> {
  const session = await useSession<AuthSession>(event, sessionConfig(event))
  await session.update({ user })
}

export async function endSession(event: H3Event): Promise<void> {
  try {
    const session = await useSession<AuthSession>(event, sessionConfig(event))
    await session.clear()
  } catch {
    // Already gone / unreadable: clearing is a no-op in that case.
  }
}
