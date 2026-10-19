/** Shapes returned by `/api/v1/appointments`, shared by the patient screens. */

export type AppointmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'IN_CONSULTATION'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW'

export type AppointmentType =
  | 'IN_PERSON'
  | 'TELEMEDICINE'
  | 'FOLLOW_UP'
  | 'SPECIALIST'
  | 'EMERGENCY'

export interface AppointmentSummary {
  id: string
  appointmentNumber: string
  type: AppointmentType
  status: AppointmentStatus
  scheduledStart: string
  scheduledEnd: string
  reason: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
  patient: {
    id: string
    patientNumber: string
    name: string
    phone: string
  }
  doctor: {
    id: string
    name: string
    specialization: string | null
  }
  department: {
    id: string
    name: string
    slug: string
  }
}

/** Statuses that mean the visit has not happened yet. */
export const OPEN_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'PENDING',
  'CONFIRMED',
  'CHECKED_IN',
  'IN_CONSULTATION',
]
