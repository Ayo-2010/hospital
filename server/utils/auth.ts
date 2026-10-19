import type { H3Event } from 'h3'
import type { Prisma } from '@prisma/client'
import { isRoleName, type RoleName, type SessionUser } from '#shared/types/auth'
import { prisma } from './prisma'
import { endSession, getSessionUser } from './session'

/**
 * Everything needed to answer "who is this, and what do they work as?".
 * Kept out of the cookie so that a changed role or department takes effect on
 * the very next request rather than when the 7-day cookie expires.
 */
export interface Actor {
  user: SessionUser
  /** Set when the account has a Patient record (patients, and patients' relatives). */
  patientId: string | null
  /** Set for anyone with a Staff record. */
  staffId: string | null
  /** Set for clinicians who take appointments. */
  doctorId: string | null
  departmentId: string | null
}

/** Shared shape for `prisma.user.findUnique({ include: ... })` when a session is needed. */
export const USER_ACCESS_INCLUDE = {
  roles: {
    include: {
      role: {
        include: {
          permissions: { include: { permission: { select: { name: true } } } },
        },
      },
    },
  },
} satisfies Prisma.UserInclude

type AccessUser = Prisma.UserGetPayload<{ include: typeof USER_ACCESS_INCLUDE }>

/**
 * Flattens the RBAC tables into the flat list a session carries.
 * Unknown role names in the database are ignored rather than trusted.
 */
export function toSessionUser(user: AccessUser): SessionUser {
  const roles = user.roles.map((assignment) => assignment.role.name).filter(isRoleName)

  const permissions = [
    ...new Set(
      user.roles.flatMap((assignment) =>
        assignment.role.permissions.map((rp) => rp.permission.name),
      ),
    ),
  ].sort()

  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    roles,
    permissions,
  }
}

export function hasRole(user: SessionUser, ...roles: RoleName[]): boolean {
  return roles.some((role) => user.roles.includes(role))
}

export function isStaff(user: SessionUser): boolean {
  return user.roles.some((role) => role !== 'PATIENT')
}

/** SUPER_ADMIN short-circuits so a newly added permission cannot lock them out. */
export function hasPermission(user: SessionUser, permission: string): boolean {
  return user.roles.includes('SUPER_ADMIN') || user.permissions.includes(permission)
}

export async function requireAuth(event: H3Event): Promise<SessionUser> {
  const user = await getSessionUser(event)

  if (!user) {
    throw createError({
      statusCode: 401,
      statusMessage: 'You need to sign in to continue.',
      data: { code: 'UNAUTHENTICATED' },
    })
  }

  return user
}

export async function requireRole(event: H3Event, ...roles: RoleName[]): Promise<SessionUser> {
  const user = await requireAuth(event)

  if (roles.length && !hasRole(user, ...roles)) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Your account does not have access to this resource.',
      data: { code: 'FORBIDDEN' },
    })
  }

  return user
}

export async function requirePermission(event: H3Event, permission: string): Promise<SessionUser> {
  const user = await requireAuth(event)

  if (!hasPermission(user, permission)) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Your account does not have access to this resource.',
      data: { code: 'FORBIDDEN', permission },
    })
  }

  return user
}

/**
 * Loads the caller's Patient/Staff/Doctor identity, cached for the request.
 *
 * Deactivating an account takes effect here immediately, even while a valid
 * session cookie is still being presented.
 */
export async function resolveActor(event: H3Event): Promise<Actor> {
  const cached = event.context.actor as Actor | undefined
  if (cached) return cached

  const user = await requireAuth(event)

  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      status: true,
      patient: { select: { id: true, status: true } },
      staff: {
        select: {
          id: true,
          departmentId: true,
          employmentStatus: true,
          doctor: { select: { id: true } },
        },
      },
    },
  })

  if (!record || record.status !== 'ACTIVE') {
    await endSession(event)
    throw createError({
      statusCode: 401,
      statusMessage: 'This account is no longer active.',
      data: { code: 'ACCOUNT_INACTIVE' },
    })
  }

  if (record.staff && record.staff.employmentStatus === 'TERMINATED') {
    await endSession(event)
    throw createError({
      statusCode: 401,
      statusMessage: 'This staff account has been closed.',
      data: { code: 'ACCOUNT_CLOSED' },
    })
  }

  const actor: Actor = {
    user,
    patientId: record.patient && record.patient.status === 'ACTIVE' ? record.patient.id : null,
    staffId: record.staff?.id ?? null,
    doctorId: record.staff?.doctor?.id ?? null,
    departmentId: record.staff?.departmentId ?? null,
  }

  event.context.actor = actor
  return actor
}

/**
 * The caller must be this patient, or hold the capability to read them.
 *
 * Deliberately capability-based: an administrator holds `patients.read` without
 * having a Staff row of their own, so requiring `actor.staffId` here would lock
 * them out of every chart. A patient does not hold `patients.read`, so they
 * only ever reach their own record through the first branch.
 */
export function assertPatientAccess(
  actor: Actor,
  patientId: string,
  permission = 'patients.read',
): void {
  if (actor.patientId === patientId) return
  if (hasPermission(actor.user, permission)) return

  throw createError({
    statusCode: 403,
    statusMessage: 'You do not have access to this patient record.',
    data: { code: 'PATIENT_FORBIDDEN' },
  })
}
