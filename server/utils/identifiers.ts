import { randomUUID } from 'node:crypto'
import { prisma } from './prisma'

/**
 * Human-readable hospital identifiers.
 *
 * The next value is derived from the current row count, which means two
 * simultaneous bookings can collide — `retryOnUnique` lets the caller re-run
 * the insert with the next number instead of failing the patient's request.
 */
export async function nextPatientNumber(offset = 0): Promise<string> {
  const year = new Date().getFullYear()
  const sequence = (await prisma.patient.count()) + 1 + offset
  return `MC-${year}-${String(sequence).padStart(5, '0')}`
}

export async function nextAppointmentNumber(offset = 0): Promise<string> {
  const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, '')
  const sequence = (await prisma.appointment.count()) + 1 + offset
  return `APT-${stamp}-${String(sequence).padStart(4, '0')}`
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  )
}

export async function retryOnUnique<T>(
  operation: (attempt: number) => Promise<T>,
  attempts = 5,
): Promise<T> {
  let lastError: unknown

  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await operation(attempt)
    } catch (error) {
      if (!isUniqueViolation(error)) throw error
      lastError = error
    }
  }

  throw lastError
}

/** Last-resort suffix so a unique column never blocks a booking. */
export function randomSuffix(): string {
  return randomUUID().slice(0, 6).toUpperCase()
}
