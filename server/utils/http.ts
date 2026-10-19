import type { H3Event } from 'h3'
import type { z, ZodTypeAny } from 'zod'

/**
 * The API speaks one envelope everywhere:
 *   { success: true,  data, meta? }
 *   { success: false, error: { message, issues? } }
 */
export function ok<T>(data: T, meta?: Record<string, unknown>) {
  return meta ? { success: true as const, data, meta } : { success: true as const, data }
}

export function fail(message: string, extra?: Record<string, unknown>) {
  return { success: false as const, error: { message, ...extra } }
}

/**
 * Validates a JSON body against a Zod schema.
 *
 * Deliberately not named `readValidatedBody`: h3 exports a function of that name
 * with a different signature, and shadowing it would be a trap for the next
 * person to open this file.
 *
 * Zod failures are turned into a 400 with a readable message — a plain
 * `schema.parse()` would surface as an unhandled 500.
 */
export async function validateBody<S extends ZodTypeAny>(
  event: H3Event,
  schema: S,
): Promise<z.infer<S>> {
  const body = await readBody(event).catch(() => undefined)
  const result = schema.safeParse(body ?? {})

  if (!result.success) {
    const issues = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || '(body)',
      message: issue.message,
    }))

    throw createError({
      statusCode: 400,
      statusMessage: issues[0]?.message ?? 'Validation failed',
      data: { issues },
    })
  }

  return result.data
}

/** Parses a query-string integer with bounds, falling back to a default. */
export function intQuery(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(Math.max(Math.trunc(parsed), min), max)
}

/**
 * Pagination envelope shared by every list endpoint.
 */
export async function paginated<T>(
  rows: T[],
  total: number,
  page: number,
  limit: number,
) {
  return ok(rows, {
    page,
    limit,
    total,
    totalPages: Math.max(Math.ceil(total / limit), 1),
  })
}
