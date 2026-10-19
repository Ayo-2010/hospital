import type { AppointmentStatus, Prisma } from '@prisma/client'

export const APPOINTMENT_SELECT = {
  id: true,
  appointmentNumber: true,
  appointmentType: true,
  status: true,
  scheduledStart: true,
  scheduledEnd: true,
  reason: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
  patient: {
    select: {
      id: true,
      patientNumber: true,
      firstName: true,
      lastName: true,
      phone: true,
    },
  },
  doctor: {
    select: {
      id: true,
      specialization: true,
      staff: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
    },
  },
  department: { select: { id: true, name: true, slug: true } },
} satisfies Prisma.AppointmentSelect

export type AppointmentRow = Prisma.AppointmentGetPayload<{ select: typeof APPOINTMENT_SELECT }>

export function appointmentDoctorName(row: AppointmentRow): string {
  return `Dr ${row.doctor.staff.user.firstName} ${row.doctor.staff.user.lastName}`
}

export function appointmentPatientName(row: AppointmentRow): string {
  return `${row.patient.firstName} ${row.patient.lastName}`
}

export function serializeAppointment(row: AppointmentRow) {
  return {
    id: row.id,
    appointmentNumber: row.appointmentNumber,
    type: row.appointmentType,
    status: row.status,
    scheduledStart: row.scheduledStart,
    scheduledEnd: row.scheduledEnd,
    reason: row.reason,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    patient: {
      id: row.patient.id,
      patientNumber: row.patient.patientNumber,
      name: appointmentPatientName(row),
      phone: row.patient.phone,
    },
    doctor: {
      id: row.doctor.id,
      name: appointmentDoctorName(row),
      specialization: row.doctor.specialization,
    },
    department: row.department,
  }
}

const APPOINTMENT_STATUSES = new Set<string>([
  'PENDING',
  'CONFIRMED',
  'CHECKED_IN',
  'IN_CONSULTATION',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
])

export function isAppointmentStatus(value: string): value is AppointmentStatus {
  return APPOINTMENT_STATUSES.has(value)
}

/** A patient may cancel their own appointment, and nothing else. */
export const PATIENT_CANCELLABLE_STATUS = 'CANCELLED'

const SLOT_HOURS: Record<string, number> = { morning: 9, afternoon: 14, any: 10 }
export const SLOT_MINUTES = 30

/**
 * Turns "2026-03-04" + "morning" into a concrete local slot.
 * Booking is a preference, not a confirmed time — staff triage then confirm.
 */
export function buildAppointmentSlot(date: string, preference: string) {
  const hour = SLOT_HOURS[preference] ?? SLOT_HOURS.any
  const start = new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`)
  return { start, end: new Date(start.getTime() + SLOT_MINUTES * 60_000) }
}

export const BOOKABLE_DOCTOR_SELECT = {
  id: true,
  departmentId: true,
  specialization: true,
  staff: { select: { user: { select: { firstName: true, lastName: true } } } },
} satisfies Prisma.DoctorSelect
