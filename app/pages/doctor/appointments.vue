<template>
  <div class="space-y-6">
    <header>
      <h1 class="font-display text-3xl font-semibold text-slate-950">Appointments</h1>
      <p class="mt-1 text-sm text-slate-600">
        Requests and visits booked with you. Confirm a request once you have agreed a time with the patient.
      </p>
    </header>

    <div class="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
      <UButton
        v-for="filter in filters"
        :key="filter.value"
        size="sm"
        :color="statusFilter === filter.value ? 'primary' : 'neutral'"
        :variant="statusFilter === filter.value ? 'solid' : 'outline'"
        @click="statusFilter = filter.value"
      >
        {{ filter.label }}
      </UButton>
    </div>

    <div
      v-if="pending && !data"
      class="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500"
    >
      Loading appointments…
    </div>

    <div
      v-else-if="error"
      role="alert"
      class="rounded-lg border border-emergency-200 bg-emergency-50 p-4 text-sm text-emergency-900"
    >
      We could not load your appointments. Please refresh the page.
    </div>

    <div
      v-else-if="filtered.length === 0"
      class="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center"
    >
      <Icon name="i-lucide-calendar" class="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
      <p class="mt-3 text-sm text-slate-600">No appointments match this filter.</p>
    </div>

    <div v-else class="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table class="min-w-full divide-y divide-slate-200 text-sm">
        <caption class="sr-only">Appointments booked with you</caption>
        <thead class="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" class="px-4 py-3 font-semibold">Patient</th>
            <th scope="col" class="px-4 py-3 font-semibold">When</th>
            <th scope="col" class="px-4 py-3 font-semibold">Department</th>
            <th scope="col" class="px-4 py-3 font-semibold">Type</th>
            <th scope="col" class="px-4 py-3 font-semibold">Status</th>
            <th scope="col" class="px-4 py-3 text-right font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-200">
          <tr v-for="appointment in filtered" :key="appointment.id">
            <td class="px-4 py-3 align-top">
              <p class="font-medium text-slate-900">{{ appointment.patient.name }}</p>
              <p class="font-mono text-xs text-slate-500">{{ appointment.appointmentNumber }}</p>
            </td>
            <td class="px-4 py-3 align-top text-slate-700">
              {{ formatAppointmentSlot(appointment.scheduledStart) }}
            </td>
            <td class="px-4 py-3 align-top text-slate-700">{{ appointment.department.name }}</td>
            <td class="px-4 py-3 align-top text-slate-700">
              {{ APPOINTMENT_TYPE_LABELS[appointment.type] }}
            </td>
            <td class="px-4 py-3 align-top">
              <span :class="`badge-${APPOINTMENT_STATUS_TONES[appointment.status]}`">
                {{ APPOINTMENT_STATUS_LABELS[appointment.status] }}
              </span>
            </td>
            <td class="px-4 py-3 align-top">
              <div class="flex justify-end gap-2">
                <UButton
                  v-if="appointment.status === 'PENDING'"
                  size="xs"
                  color="primary"
                  :loading="busyId === appointment.id"
                  @click="updateStatus(appointment, 'CONFIRMED')"
                >
                  Confirm
                </UButton>
                <UButton
                  v-if="appointment.status === 'CONFIRMED'"
                  size="xs"
                  color="success"
                  :loading="busyId === appointment.id"
                  @click="updateStatus(appointment, 'COMPLETED')"
                >
                  Complete
                </UButton>
                <UButton
                  v-if="appointment.status === 'PENDING' || appointment.status === 'CONFIRMED'"
                  size="xs"
                  color="neutral"
                  variant="ghost"
                  :loading="busyId === appointment.id"
                  @click="updateStatus(appointment, 'CANCELLED')"
                >
                  Cancel
                </UButton>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ApiResponse } from '~/composables/useApi'
import type { AppointmentStatus, AppointmentSummary } from '#shared/types/appointments'

definePageMeta({
  middleware: ['auth', 'role'],
  roles: ['DOCTOR'],
  layout: 'dashboard',
})

useHead({ title: 'Appointments | Doctor Workspace | MedCore Hospital' })

const api = useApi()
const toast = useToast()

const { data, pending, error, refresh } = await useFetch<ApiResponse<AppointmentSummary[]>>(
  '/api/v1/appointments?limit=100',
)

const filters = [
  { label: 'All', value: 'ALL' },
  { label: 'Awaiting confirmation', value: 'PENDING' },
  { label: 'Confirmed', value: 'CONFIRMED' },
  { label: 'Completed', value: 'COMPLETED' },
] as const

const statusFilter = ref<'ALL' | AppointmentStatus>('ALL')
const busyId = ref<string | null>(null)

const appointments = computed(() =>
  [...(data.value?.data ?? [])].sort(
    (a, b) => new Date(a.scheduledStart).getTime() - new Date(b.scheduledStart).getTime(),
  ),
)

const filtered = computed(() =>
  statusFilter.value === 'ALL'
    ? appointments.value
    : appointments.value.filter((appointment) => appointment.status === statusFilter.value),
)

async function updateStatus(appointment: AppointmentSummary, status: AppointmentStatus) {
  busyId.value = appointment.id
  try {
    await api.patch(`/api/v1/appointments/${appointment.id}`, { status })
    await refresh()
    toast.add({
      title: `Appointment ${APPOINTMENT_STATUS_LABELS[status].toLowerCase()}`,
      description: appointment.appointmentNumber,
      color: 'success',
    })
  } catch (err) {
    toast.add({
      title: apiErrorMessage(err, 'We could not update this appointment'),
      color: 'error',
    })
  } finally {
    busyId.value = null
  }
}
</script>
