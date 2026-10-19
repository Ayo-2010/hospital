import type { AppointmentStatus, AppointmentType } from '#shared/types/appointments'

type Tone = 'medical' | 'healing' | 'warm' | 'emergency' | 'slate'

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  PENDING: 'Awaiting confirmation',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Checked in',
  IN_CONSULTATION: 'In consultation',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'Did not attend',
}

export const APPOINTMENT_STATUS_TONES: Record<AppointmentStatus, Tone> = {
  PENDING: 'warm',
  CONFIRMED: 'medical',
  CHECKED_IN: 'medical',
  IN_CONSULTATION: 'medical',
  COMPLETED: 'healing',
  CANCELLED: 'slate',
  NO_SHOW: 'emergency',
}

export const APPOINTMENT_TYPE_LABELS: Record<AppointmentType, string> = {
  IN_PERSON: 'In-person visit',
  TELEMEDICINE: 'Telemedicine',
  FOLLOW_UP: 'Follow-up',
  SPECIALIST: 'Specialist referral',
  EMERGENCY: 'Emergency',
}

/** e.g. "Thu 22 Oct 2026 at 09:00". */
export function formatAppointmentSlot(value: string) {
  return new Intl.DateTimeFormat('en-NG', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(new Date(value))
    .replace(',', '')
    .replace(/(\d{4})\s+(\d)/, '$1 at $2')
}
