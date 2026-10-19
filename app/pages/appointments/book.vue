<template>
  <div class="min-h-[70vh] bg-slate-50">
    <div class="container-main py-7 sm:py-10">
      <nav aria-label="Breadcrumb" class="mb-5 flex items-center gap-2 text-sm text-slate-500">
        <NuxtLink to="/" class="hover:text-medical-800">Home</NuxtLink>
        <span aria-hidden="true">/</span>
        <span aria-current="page" class="font-medium text-slate-700">Request an appointment</span>
      </nav>

      <div class="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 class="font-display text-4xl font-semibold tracking-tight text-slate-950 sm:text-[44px]">
            Request an appointment
          </h1>
          <p class="mt-2 max-w-2xl text-base leading-6 text-slate-600">
            Tell us what care you need and when you prefer to visit. Our team will follow up to confirm a time.
          </p>
        </div>
        <NuxtLink
          to="/auth/login"
          class="text-sm font-semibold text-medical-800 underline decoration-medical-200 underline-offset-4"
        >
          Sign in instead
          <span class="sr-only">to book directly in the patient portal</span>
        </NuxtLink>
      </div>

      <div class="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_328px] lg:gap-10">
        <div
          v-if="booking"
          role="status"
          class="min-w-0 rounded-lg border border-healing-200 bg-white p-6 sm:p-8"
        >
          <span class="flex h-11 w-11 items-center justify-center rounded-full bg-healing-100">
            <Icon name="i-lucide-calendar-check" class="h-5 w-5 text-healing-800" aria-hidden="true" />
          </span>
          <h2 class="mt-4 font-display text-2xl font-semibold tracking-tight text-slate-950">
            Request received
          </h2>
          <p class="mt-2 text-base leading-6 text-slate-600">
            Thank you, {{ booking.patientName }}. Your request is with our reception team and they will
            contact you to confirm the appointment.
          </p>

          <dl class="mt-6 divide-y divide-slate-200 border-y border-slate-200 text-sm">
            <div class="flex items-baseline justify-between gap-4 py-3">
              <dt class="text-slate-500">Reference number</dt>
              <dd class="font-mono text-base font-semibold text-slate-950">{{ booking.appointmentNumber }}</dd>
            </div>
            <div class="flex items-baseline justify-between gap-4 py-3">
              <dt class="text-slate-500">Department</dt>
              <dd class="text-right font-medium text-slate-900">{{ booking.departmentName }}</dd>
            </div>
            <div class="flex items-baseline justify-between gap-4 py-3">
              <dt class="text-slate-500">Clinician</dt>
              <dd class="text-right font-medium text-slate-900">{{ booking.doctorName }}</dd>
            </div>
            <div class="flex items-baseline justify-between gap-4 py-3">
              <dt class="text-slate-500">Requested time</dt>
              <dd class="text-right font-medium text-slate-900">{{ formattedSlot }}</dd>
            </div>
            <div class="flex items-baseline justify-between gap-4 py-3">
              <dt class="text-slate-500">Status</dt>
              <dd class="text-right">
                <span class="badge-warm">Awaiting confirmation</span>
              </dd>
            </div>
          </dl>

          <div class="mt-6 flex flex-wrap gap-3">
            <UButton color="primary" @click="resetForm">Request another appointment</UButton>
            <UButton color="neutral" variant="outline" to="/">Back to home</UButton>
          </div>
        </div>

        <form
          v-else
          class="min-w-0 rounded-lg border border-slate-200 bg-white p-6 sm:p-8"
          aria-label="Appointment request form"
          @submit.prevent="handleBooking"
        >
          <div class="mb-6 flex items-start gap-4">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-medical-800 text-sm font-semibold text-white">1</span>
            <div>
              <h2 class="font-display text-xl font-semibold text-slate-900">Care selected</h2>
              <p class="mt-1 text-sm text-slate-500">Choose a department and visit type.</p>
            </div>
          </div>

          <div v-if="departmentsError" class="mb-5 rounded-md border border-emergency-200 bg-emergency-50 p-3 text-sm text-emergency-900">
            We could not load the list of departments just now. Please refresh the page, or call
            <a class="font-semibold underline underline-offset-2" href="tel:+2347045033528">0704 503 3528</a>
            and we will book it for you.
          </div>

          <div class="grid gap-5 sm:grid-cols-2">
            <label class="block text-sm font-semibold text-slate-700">
              Department <span class="text-emergency-700">*</span>
              <select
                v-model="form.department"
                class="input-field mt-1.5 text-sm font-normal"
                required
                :disabled="departmentsLoading"
                @change="onDepartmentChange"
              >
                <option value="">
                  {{ departmentsLoading ? 'Loading departments…' : 'Select a department' }}
                </option>
                <option v-for="dept in departments" :key="dept.slug" :value="dept.slug">
                  {{ dept.name }}
                </option>
              </select>
            </label>

            <label class="block text-sm font-semibold text-slate-700">
              Doctor or clinician <span class="font-normal text-slate-500">(optional)</span>
              <select
                v-model="form.doctor"
                class="input-field mt-1.5 text-sm font-normal"
                :disabled="!form.department"
              >
                <option value="">
                  {{ form.department ? 'Any available clinician' : 'Choose a department first' }}
                </option>
                <option v-for="doctor in visibleDoctors" :key="doctor.id" :value="doctor.id">
                  {{ doctor.name }}<template v-if="doctor.specialization"> — {{ doctor.specialization }}</template>
                </option>
              </select>
              <span class="mt-1.5 block text-xs font-normal text-slate-500">
                Leave this on “any available” and we will assign the first free clinician in the department.
              </span>
            </label>

            <fieldset class="sm:col-span-2">
              <legend class="mb-2.5 text-sm font-semibold text-slate-700">
                Appointment type <span class="text-emergency-700">*</span>
              </legend>
              <div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                <label
                  v-for="type in appointmentTypes"
                  :key="type.value"
                  class="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md border px-3.5 text-sm transition-colors"
                  :class="form.type === type.value ? 'border-medical-700 bg-medical-50 text-medical-950' : 'border-slate-300 text-slate-700 hover:bg-slate-50'"
                >
                  <input
                    v-model="form.type"
                    class="h-4 w-4 accent-medical-700"
                    type="radio"
                    name="appointment-type"
                    :value="type.value"
                  />
                  {{ type.label }}
                </label>
              </div>
            </fieldset>
          </div>

          <div class="mt-6 mb-6 flex items-start gap-4">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-medical-800 text-sm font-semibold text-white">2</span>
            <div>
              <h2 class="font-display text-xl font-semibold text-slate-900">Date and time</h2>
              <p class="mt-1 text-sm text-slate-500">Share a preferred date. We’ll contact you to confirm availability.</p>
            </div>
          </div>

          <div class="grid gap-5 sm:grid-cols-2">
            <label class="block text-sm font-semibold text-slate-700">
              Preferred date <span class="text-emergency-700">*</span>
              <input
                v-model="form.date"
                class="input-field mt-1.5 text-sm"
                type="date"
                :min="minDate"
                :max="maxDate"
                required
              />
            </label>
            <label class="block text-sm font-semibold text-slate-700">
              Preferred time of day <span class="text-emergency-700">*</span>
              <select v-model="form.time" class="input-field mt-1.5 text-sm font-normal" required>
                <option value="">Select a preference</option>
                <option v-for="slot in timePreferences" :key="slot.value" :value="slot.value">
                  {{ slot.label }}
                </option>
              </select>
              <span class="mt-1.5 block text-xs font-normal text-slate-500">
                A time preference — not a bookable slot. We’ll confirm with you.
              </span>
            </label>
          </div>

          <div class="mt-6 mb-6 flex items-start gap-4">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-medical-800 text-sm font-semibold text-white">3</span>
            <div>
              <h2 class="font-display text-xl font-semibold text-slate-900">Patient details</h2>
              <p class="mt-1 text-sm text-slate-500">Add the patient’s contact details and reason for the visit.</p>
            </div>
          </div>

          <div class="grid gap-5 sm:grid-cols-2">
            <label class="block text-sm font-semibold text-slate-700">
              First name <span class="text-emergency-700">*</span>
              <input
                v-model="form.firstName"
                autocomplete="given-name"
                class="input-field mt-1.5 text-sm font-normal"
                placeholder="Chidinma"
                required
              />
            </label>
            <label class="block text-sm font-semibold text-slate-700">
              Last name <span class="text-emergency-700">*</span>
              <input
                v-model="form.lastName"
                autocomplete="family-name"
                class="input-field mt-1.5 text-sm font-normal"
                placeholder="Okafor"
                required
              />
            </label>
            <label class="block text-sm font-semibold text-slate-700">
              Email address <span class="font-normal text-slate-500">(optional)</span>
              <input
                v-model="form.email"
                autocomplete="email"
                class="input-field mt-1.5 text-sm font-normal"
                type="email"
                placeholder="name@example.com"
              />
            </label>
            <label class="block text-sm font-semibold text-slate-700">
              Phone number <span class="text-emergency-700">*</span>
              <input
                v-model="form.phone"
                autocomplete="tel"
                class="input-field mt-1.5 text-sm font-normal"
                type="tel"
                placeholder="+234 803 000 0000"
                required
              />
              <span class="mt-1.5 block text-xs font-normal text-slate-500">
                We will call this number to confirm.
              </span>
            </label>
            <label class="block text-sm font-semibold text-slate-700">
              Date of birth <span class="text-emergency-700">*</span>
              <input
                v-model="form.dateOfBirth"
                class="input-field mt-1.5 text-sm font-normal"
                type="date"
                :max="today"
                required
              />
            </label>
            <label class="block text-sm font-semibold text-slate-700">
              Gender <span class="font-normal text-slate-500">(optional)</span>
              <select v-model="form.gender" class="input-field mt-1.5 text-sm font-normal">
                <option v-for="option in genderOptions" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </label>
            <label class="block text-sm font-semibold text-slate-700 sm:col-span-2">
              Reason for visit <span class="font-normal text-slate-500">(optional)</span>
              <textarea
                v-model="form.reason"
                class="textarea-field mt-1.5 text-sm font-normal"
                placeholder="Briefly tell us what you'd like help with"
                rows="3"
              ></textarea>
            </label>
          </div>

          <div class="mt-8 flex items-start gap-3">
            <input
              id="privacy-agree"
              v-model="form.privacy"
              type="checkbox"
              class="mt-1 h-4 w-4 rounded border-slate-300 text-medical-600 focus:ring-medical-500"
              required
            />
            <label for="privacy-agree" class="text-sm text-slate-600">
              I agree to the
              <NuxtLink to="/privacy" class="font-semibold text-medical-800 underline underline-offset-2">Privacy Policy</NuxtLink>
              and understand my information will be used to respond to my inquiry.
            </label>
          </div>

          <UButton
            type="submit"
            size="lg"
            class="mt-6 w-full sm:w-auto"
            :loading="loading"
            color="primary"
          >
            Submit request
          </UButton>

          <div class="mt-4 flex items-start gap-3 rounded-md border border-warm-200 bg-warm-50 px-4 py-3 text-sm text-warm-900">
            <Icon name="i-lucide-circle-alert" class="mt-0.5 h-4 w-4 shrink-0 text-warm-700" aria-hidden="true" />
            <p>
              This is a request only — nothing is confirmed until a care team member contacts you. For a medical
              emergency, call
              <a class="font-semibold underline underline-offset-2" href="tel:112">112</a>.
            </p>
          </div>
        </form>

        <aside class="space-y-5">
          <div class="rounded-lg border border-emergency-200 bg-emergency-50 px-4 py-3.5">
            <div class="flex items-start gap-3">
              <Icon name="i-lucide-circle-alert" class="mt-0.5 h-5 w-5 text-emergency-700" />
              <p class="text-sm leading-5 text-emergency-900">
                <strong class="block font-semibold">Need urgent help?</strong>
                For a medical emergency, call
                <a class="font-semibold underline underline-offset-2" href="tel:112">112</a> or
                <NuxtLink class="font-semibold underline underline-offset-2" to="/emergency">view emergency care</NuxtLink>.
              </p>
            </div>
          </div>

          <PreviewDemoContentNotice compact />
        </aside>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, computed } from 'vue'
import { useToast } from '#ui/composables/useToast'
import PreviewDemoContentNotice from '~/components/preview/DemoContentNotice.vue'

definePageMeta({ layout: 'public' })
useHead({ title: 'Request an Appointment | MedCore Hospital' })

interface DepartmentOption {
  id: string
  name: string
  slug: string
  doctorCount: number
}

interface DoctorOption {
  id: string
  name: string
  specialization: string | null
  department: { slug: string } | null
}

interface BookingResult {
  appointmentNumber: string
  status: string
  scheduledStart: string
  patientName: string
  doctorName: string
  departmentName: string
}

const toast = useToast()
const loading = ref(false)
const booking = ref<BookingResult | null>(null)

const form = reactive({
  department: '',
  doctor: '',
  date: '',
  time: '',
  type: 'IN_PERSON',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  dateOfBirth: '',
  gender: 'UNDISCLOSED',
  reason: '',
  privacy: false,
})

const today = new Date().toISOString().slice(0, 10)
const minDate = today
const maxDate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 180).toISOString().slice(0, 10)

/**
 * The department and clinician lists come from the database, so the booking
 * form cannot drift from what the hospital can actually schedule.
 */
const api = useApi()

const {
  data: departmentsResponse,
  status: departmentsStatus,
  error: departmentsError,
} = await useAsyncData('booking-departments', () =>
  api.get<DepartmentOption[]>('/api/v1/departments', { bookable: true }),
)

const { data: doctorsResponse } = await useAsyncData('booking-doctors', () =>
  api.get<DoctorOption[]>('/api/v1/doctors', { limit: 100 }),
)

const departments = computed(() => departmentsResponse.value?.data ?? [])
const departmentsLoading = computed(() => departmentsStatus.value === 'pending')

// The bookable roster is small (a dozen clinicians), so it is fetched once and
// filtered here. The API also accepts ?departmentSlug= when a caller would
// rather filter on the server.
const visibleDoctors = computed(() =>
  (doctorsResponse.value?.data ?? []).filter(
    (doctor) => doctor.department?.slug === form.department,
  ),
)

const timePreferences = [
  { label: 'Morning', value: 'morning' },
  { label: 'Afternoon', value: 'afternoon' },
  { label: 'Any time', value: 'any' },
]

const appointmentTypes = [
  { label: 'In-person visit', value: 'IN_PERSON' },
  { label: 'Telemedicine', value: 'TELEMEDICINE' },
  { label: 'Follow-up', value: 'FOLLOW_UP' },
  { label: 'Specialist referral', value: 'SPECIALIST' },
]

const genderOptions = [
  { label: 'Female', value: 'FEMALE' },
  { label: 'Male', value: 'MALE' },
  { label: 'Other', value: 'OTHER' },
  { label: 'Prefer not to say', value: 'UNDISCLOSED' },
]

const formattedSlot = computed(() => {
  if (!booking.value) return ''
  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(new Date(booking.value.scheduledStart))
})

function onDepartmentChange() {
  form.doctor = ''
}

async function handleBooking() {
  if (!form.privacy) {
    toast.add({ title: 'Agreement required', description: 'Please agree to the privacy policy to continue.', color: 'error' })
    return
  }

  loading.value = true
  try {
    const response = await api.post<BookingResult>('/api/v1/appointments', {
      firstName: form.firstName,
      lastName: form.lastName,
      phone: form.phone,
      email: form.email,
      dateOfBirth: form.dateOfBirth,
      gender: form.gender,
      departmentSlug: form.department,
      doctorId: form.doctor || undefined,
      appointmentType: form.type,
      preferredDate: form.date,
      timePreference: form.time,
      reason: form.reason || undefined,
    })

    booking.value = response.data
    toast.add({
      title: 'Request received',
      description: `Your reference number is ${response.data.appointmentNumber}.`,
      color: 'success',
    })
  } catch (error: any) {
    toast.add({
      title: apiErrorMessage(error, 'We could not submit your request'),
      description: 'Please check your details and try again.',
      color: 'error',
    })
  } finally {
    loading.value = false
  }
}

function resetForm() {
  booking.value = null
  Object.assign(form, {
    department: '',
    doctor: '',
    date: '',
    time: '',
    type: 'IN_PERSON',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    dateOfBirth: '',
    gender: 'UNDISCLOSED',
    reason: '',
    privacy: false,
  })
}
</script>
