import { getHeader, getRequestIP, type H3Event } from 'h3'
import type { Prisma } from '@prisma/client'
import { prisma } from './prisma'

export interface AuditEntry {
  /** Verb: `read`, `create`, `update`, `delete`, `login`, `reset_password` … */
  action: string
  /** Table or domain the action touched. */
  resource: string
  resourceId?: string | null
  oldValues?: unknown
  newValues?: unknown
}

/**
 * Appends an audit row for a record access or mutation.
 *
 * Fire-and-forget on purpose: an audit write must never turn a successful
 * clinical read into a 500, and a failure is logged rather than surfaced.
 */
export function recordAudit(
  event: H3Event,
  userId: string | null | undefined,
  entry: AuditEntry,
): void {
  if (!userId) return

  const data: Prisma.AuditLogUncheckedCreateInput = {
    userId,
    action: entry.action,
    resource: entry.resource,
    resourceId: entry.resourceId ?? null,
    ipAddress: getRequestIP(event) ?? null,
    userAgent: getHeader(event, 'user-agent') ?? null,
    ...(entry.oldValues != null ? { oldValues: entry.oldValues as Prisma.InputJsonValue } : {}),
    ...(entry.newValues != null ? { newValues: entry.newValues as Prisma.InputJsonValue } : {}),
  }

  prisma.auditLog.create({ data }).catch((error: unknown) => {
    console.error('[audit] failed to record', entry.action, entry.resource, error)
  })
}
