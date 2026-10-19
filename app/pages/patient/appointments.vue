<template>
  <div class="space-y-6">
    <header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.14em] text-medical-700">Patient portal</p>
        <h1 class="mt-1 font-display text-3xl font-semibold text-slate-950">My appointments</h1>
        <p class="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
          Requests you have made and visits the hospital has confirmed.
        </p>
      </div>
      <UButton to="/appointments/book" color="primary">
        <Icon name="i-lucide-calendar-plus" class="mr-2 h-4 w-4" aria-hidden="true" />
        Request an appointment
      </UButton>
    </header>

    <div
      v-if="pending && !data"
      class="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500"
    >
      Loading your appointments…
    </div>

    <div
      v-else-if="error"
      role="alert"
      class="rounded-lg border border-emergency-200 bg-emergency-50 p-4 text-sm text-emergency-900"
    >
      We could not load your appointments just now. Please refresh the page. If it keeps happening,
      call <a class="font-semibold underline underline-offset-2" href="tel:+2347045033528">0704 503 3528</a>.
    </div>

    <div
      v-else-if="appointments.length === 0"
      class="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center"
    >
      <Icon name="i-lucide-calendar" class="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
      <h2 class="mt-3 font-display text-lg font-semibold text-slate-900">No appointments yet</h2>
      <p class="mt-1 text-sm text-slate-600">
        When you request a visit, it will appear here so you can track its status.
      </p>
      <UButton to="/appointments/book" color="primary" class="mt-5">Request an appointment</UButton>
    </div>

    <template v-else>
      <section
        v-if="upcoming.length"
        class="overflow-hidden rounded-lg border border-slate-200 bg-white"
      >
        <header class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 class="font-display text-lg font-semibold text-slate-950">Upcoming</h2>
          <span class="badge-medical">{{ upcoming.length }}</span>
        </header>

        <ul class="divide-y divide-slate-200">
          <li v-for="appointment in upcoming" :key="appointment.id" class="px-5 py-5">
            <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span :class="`badge-${APPOINTMENT_STATUS_TONES[appointment.status]}`">
                    {{ APPOINTMENT_STATUS_LABELS[appointment.status] }}
                  </span>
                  <span class="font-mono text-xs text-slate-500">{{ appointment.appointmentNumber }}</span>
                </div>

                <p class="mt-2 font-medium text-slate-900">{{ appointment.doctor.name }}</p>
                <p class="text-sm text-slate-600">
                  {{ appointment.department.name }}
                  <span aria-hidden="true">·</span>
                  {{ APPOINTMENT_TYPE_LABELS[appointment.type] }}
                </p>
                <p class="mt-1 flex items-center gap-1.5 text-sm font-medium text-medical-800">
                  <Icon name="i-lucide-calendar-clock" class="h-4 w-4" aria-hidden="true" />
                  {{ formatAppointmentSlot(appointment.scheduledStart) }}
                </p>
                <p v-if="appointment.reason" class="mt-1 text-sm text-slate-500">
                  Reason: {{ appointment.reason }}
                </p>
              </div>

              <div v-if="canCancel(appointment)" class="flex shrink-0 items-center gap-2">
                <template v-if="confirmingId === appointment.id">
                  <UButton
                    color="error"
                    size="sm"
                    :loading="cancellingId === appointment.id"
                    @click="cancel(appointment)"
                  >
                    Confirm cancel
                  </UButton>
                  <UButton color="neutral" variant="ghost" size="sm" @click="confirmingId = null">
                    Keep
                  </UButton>
                </template>
                <UButton
                  v-else
                  color="neutral"
                  variant="outline"
                  size="sm"
                  @click="confirmingId = appointment.id"
                >
                  Cancel
                </UButton>
              </div>
            </div>
          </li>
        </ul>
      </section>

      <section
        v-if="past.length"
        class="overflow-hidden rounded-lg border border-slate-200 bg-white"
      >
        <header class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 class="font-display text-lg font-semibold text-slate-950">Past and closed</h2>
          <span class="badge-slate">{{ past.length }}</span>
        </header>

        <ul class="divide-y divide-slate-200">
          <li v-for="appointment in past" :key="appointment.id" class="px-5 py-4">
            <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span :class="`badge-${APPOINTMENT_STATUS_TONES[appointment.status]}`">
                    {{ APPOINTMENT_STATUS_LABELS[appointment.status] }}
                  </span>
                  <span class="font-mono text-xs text-slate-500">{{ appointment.appointmentNumber }}</span>
                </div>
                <p class="mt-1.5 text-sm font-medium text-slate-900">{{ appointment.doctor.name }}</p>
                <p class="text-sm text-slate-600">
                  {{ appointment.department.name }}
                  <span aria-hidden="true">·</span>
                  {{ formatAppointmentSlot(appointment.scheduledStart) }}
                </p>
              </div>
            </div>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { ApiResponse } from '~/composables/useApi'
import type { AppointmentSummary } from '#shared/types/appointments'

definePageMeta({
  middleware: ['auth', 'role'],
  roles: ['PATIENT'],
  layout: 'dashboard',
})

useHead({ title: 'My Appointments | MedCore Hospital' })

const api = useApi()
const toast = useToast()

/**
 * `useFetch` forwards the session cookie during SSR, so the page renders the
 * patient's real list on the first paint instead of flashing an empty state.
 */
const { data, pending, error, refresh } = await useFetch<ApiResponse<AppointmentSummary[]>>(
  '/api/v1/appointments?limit=100',
)

const appointments = computed(() => data.value?.data ?? [])

const upcoming = computed(() =>
  appointments.value
    .filter((appointment) => OPEN_APPOINTMENT_STATUSES.includes(appointment.status))
    .sort((a, b) => new Date(a.scheduledStart).getTime() - new Date(b.scheduledStart).getTime()),
)

const past = computed(() =>
  appointments.value
    .filter((appointment) => !OPEN_APPOINTMENT_STATUSES.includes(appointment.status))
    .sort((a, b) => new Date(b.scheduledStart).getTime() - new Date(a.scheduledStart).getTime()),
)

const confirmingId = ref<string | null>(null)
const cancellingId = ref<string | null>(null)

function canCancel(appointment: AppointmentSummary) {
  const isOpen = appointment.status === 'PENDING' || appointment.status === 'CONFIRMED'
  return isOpen && new Date(appointment.scheduledStart).getTime() > Date.now()
}

async function cancel(appointment: AppointmentSummary) {
  cancellingId.value = appointment.id
  try {
    await api.patch(`/api/v1/appointments/${appointment.id}`, { status: 'CANCELLED' })
    confirmingId.value = null
    await refresh()
    toast.add({
      title: 'Appointment cancelled',
      description: `${appointment.appointmentNumber} has been cancelled.`,
      color: 'success',
    })
  } catch (err) {
    toast.add({
      title: apiErrorMessage(err, 'We could not cancel this appointment'),
      color: 'error',
    })
  } finally {
    cancellingId.value = null
  }
}
</script>
