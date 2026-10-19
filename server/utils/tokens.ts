import { createHash, randomBytes } from 'node:crypto'

export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000 // one hour

/** Only the hash is persisted, so a database leak cannot be replayed. */
export function hashResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function createResetToken() {
  const token = randomBytes(32).toString('hex')
  return {
    token,
    tokenHash: hashResetToken(token),
    expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
  }
}
