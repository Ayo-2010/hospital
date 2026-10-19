<template>
  <div class="space-y-6">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="font-display text-3xl font-semibold text-slate-950">
          {{ firstName ? `Welcome back, ${firstName}` : 'Patient dashboard' }}
        </h1>
        <p class="mt-1 text-sm text-slate-600">Your appointments and care at a glance.</p>
      </div>
      <UButton to="/appointments/book" color="primary">
        <Icon name="i-lucide-calendar-plus" class="mr-2 h-4 w-4" aria-hidden="true" />
        Request an appointment
      </UButton>
    </div>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div
        v-for="stat in stats"
        :key="stat.label"
        class="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div class="flex items-center gap-4">
          <div class="flex h-12 w-12 items-center justify-center rounded-lg" :class="stat.tone">
            <Icon :name="stat.icon" class="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p class="text-sm text-slate-600">{{ stat.label }}</p>
            <p class="text-2xl font-semibold text-slate-950">{{ stat.value }}</p>
          </div>
        </div>
      </div>
    </div>

    <div class="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
      <div class="flex items-center justify-between gap-4">
        <div>
          <h2 class="font-display text-lg font-semibold text-slate-950">Upcoming appointments</h2>
          <p class="mt-1 text-sm text-slate-600">
            Scheduled visits and requests awaiting confirmation.
          </p>
        </div>
        <NuxtLink to="/patient/appointments" class="link shrink-0 text-sm">View all</NuxtLink>
      </div>

      <p v-if="pending && !data" class="mt-4 text-sm text-slate-500">Loading…</p>

      <div
        v-else-if="error"
        role="alert"
        class="mt-4 rounded-md border border-emergency-200 bg-emergency-50 p-3 text-sm text-emergency-900"
      >
        We could not load your appointments. Please refresh the page.
      </div>

      <p v-else-if="upcoming.length === 0" class="mt-4 text-sm text-slate-600">
        You have no upcoming visits.
        <NuxtLink to="/appointments/book" class="link">Request an appointment</NuxtLink>.
      </p>

      <ul v-else class="mt-4 divide-y divide-slate-200">
        <li
          v-for="appointment in upcoming.slice(0, 3)"
          :key="appointment.id"
          class="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span :class="`badge-${APPOINTMENT_STATUS_TONES[appointment.status]}`">
                {{ APPOINTMENT_STATUS_LABELS[appointment.status] }}
              </span>
              <span class="font-mono text-xs text-slate-500">{{ appointment.appointmentNumber }}</span>
            </div>
            <p class="mt-1.5 text-sm font-medium text-slate-900">{{ appointment.doctor.name }}</p>
            <p class="text-xs text-slate-500">{{ appointment.department.name }}</p>
          </div>
          <span class="shrink-0 text-sm font-medium text-medical-800">
            {{ formatAppointmentSlot(appointment.scheduledStart) }}
          </span>
        </li>
      </ul>
    </div>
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

const { user } = useSession()
const firstName = computed(() => user.value?.firstName ?? '')

const { data, pending, error } = await useFetch<ApiResponse<AppointmentSummary[]>>(
  '/api/v1/appointments?limit=100',
)

const appointments = computed(() => data.value?.data ?? [])

const upcoming = computed(() =>
  appointments.value
    .filter((appointment) => OPEN_APPOINTMENT_STATUSES.includes(appointment.status))
    .sort((a, b) => new Date(a.scheduledStart).getTime() - new Date(b.scheduledStart).getTime()),
)

const stats = computed(() => [
  {
    label: 'Upcoming visits',
    value: upcoming.value.length,
    icon: 'i-lucide-calendar',
    tone: 'bg-medical-100 text-medical-700',
  },
  {
    label: 'Awaiting confirmation',
    value: appointments.value.filter((appointment) => appointment.status === 'PENDING').length,
    icon: 'i-lucide-clock',
    tone: 'bg-warm-100 text-warm-700',
  },
  {
    label: 'Completed visits',
    value: appointments.value.filter((appointment) => appointment.status === 'COMPLETED').length,
    icon: 'i-lucide-circle-check',
    tone: 'bg-healing-100 text-healing-700',
  },
])
</script>
