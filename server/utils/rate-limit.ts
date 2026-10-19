import { createError, getRequestIP, setResponseHeader, type H3Event } from 'h3'

/**
 * A small fixed-window rate limiter for the credential endpoints.
 *
 * Deliberately in-process: this deployment is a single Nuxt/Nitro instance, and
 * a counter that lives for fifteen minutes does not justify a table. If the app
 * is ever scaled horizontally, move the store to Redis or Postgres — the call
 * sites stay the same.
 */
interface Bucket {
  count: number
  resetAt: number
}

const buckets = new Map<string, Bucket>()

/** Stops a flood of unique keys (e.g. sprayed emails) from growing unbounded. */
const MAX_BUCKETS = 10_000

export interface RateLimitOptions {
  /** Attempts allowed inside the window. */
  limit: number
  /** Window length in milliseconds. */
  windowMs: number
  message?: string
}

function sweep(now: number) {
  if (buckets.size <= MAX_BUCKETS) return

  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key)
  }
}

/**
 * Counts one attempt and throws 429 once the limit is exceeded.
 *
 * `identifier` narrows the key to one account (login) or is left empty for a
 * per-address limit (registration, password resets).
 */
export function enforceRateLimit(
  event: H3Event,
  name: string,
  identifier: string,
  options: RateLimitOptions,
) {
  const now = Date.now()
  sweep(now)

  // `getRequestIP` reads the socket address. Behind a reverse proxy, configure
  // the proxy to set `X-Forwarded-For` and pass `{ xForwardedFor: true }` here
  // only once the app can trust that header.
  const ip = getRequestIP(event) ?? 'unknown'
  const key = `${name}:${ip}:${identifier}`
  const bucket = buckets.get(key)

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + options.windowMs })
    return
  }

  bucket.count += 1

  if (bucket.count > options.limit) {
    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
    setResponseHeader(event, 'retry-after', retryAfter)

    throw createError({
      statusCode: 429,
      statusMessage:
        options.message ?? 'Too many attempts. Please wait a few minutes and try again.',
      data: { retryAfter, code: 'RATE_LIMITED' },
    })
  }
}

/** Exposed for tests and for the reset path after a successful credential change. */
export function resetRateLimit(name: string, identifier = '') {
  for (const key of buckets.keys()) {
    if (key.startsWith(`${name}:`) && key.endsWith(`:${identifier}`)) buckets.delete(key)
  }
}
