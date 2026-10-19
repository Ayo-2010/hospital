/**
 * Types shared by the Nuxt app and the Nitro server.
 *
 * Import from here with `#shared/types/auth` so the browser, the server and the
 * database layer all describe a session in exactly the same way.
 */

export const ROLE_NAMES = [
  'SUPER_ADMIN',
  'HOSPITAL_ADMIN',
  'MANAGEMENT',
  'DOCTOR',
  'SURGEON',
  'HEAD_OF_SURGERY',
  'NURSE',
  'LAB_TECHNICIAN',
  'RADIOLOGIST',
  'PHARMACIST',
  'RECEPTIONIST',
  'ACCOUNTANT',
  'PATIENT',
] as const

export type RoleName = (typeof ROLE_NAMES)[number]

export function isRoleName(value: string): value is RoleName {
  return (ROLE_NAMES as readonly string[]).includes(value)
}

/** Everyone who works for the hospital rather than being a patient. */
export const STAFF_ROLES: readonly RoleName[] = [
  'SUPER_ADMIN',
  'HOSPITAL_ADMIN',
  'MANAGEMENT',
  'DOCTOR',
  'SURGEON',
  'HEAD_OF_SURGERY',
  'NURSE',
  'LAB_TECHNICIAN',
  'RADIOLOGIST',
  'PHARMACIST',
  'RECEPTIONIST',
  'ACCOUNTANT',
]

/** The identity stored inside the signed session cookie. */
export interface SessionUser {
  id: string
  email: string
  firstName: string
  lastName: string
  roles: RoleName[]
  permissions: string[]
}

export interface AuthSession {
  user: SessionUser
}
