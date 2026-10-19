<template>
  <UDropdownMenu
    :items="items"
    :ui="{ content: 'w-56 p-1' }"
    :content="{ align: 'end' }"
  >
    <button
      type="button"
      class="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
    >
      <div class="flex h-8 w-8 items-center justify-center rounded-full bg-medical-100 text-medical-700">
        <Icon name="i-lucide-user" class="h-4 w-4" />
      </div>
      <span>{{ userName }}</span>
      <Icon name="i-lucide-chevron-down" class="h-4 w-4 text-slate-500" />
    </button>
  </UDropdownMenu>
</template>

<script setup lang="ts">
const router = useRouter()
const { session, clearSession } = useSession()

const user = computed(() => session.value?.user ?? null)
const userName = computed(() => user.value?.firstName || user.value?.email || 'Account')
const isPatient = computed(() => user.value?.roles.includes('PATIENT') ?? false)

/**
 * The dashboard shell is shared by every role, so the menu offers the current
 * user's own workspace rather than hard-coded `/patient/*` links that a
 * clinician would be bounced out of.
 */
const items = computed(() => {
  const workspace = user.value ? getHomeForRoles(user.value.roles) : '/'

  const groups: Array<Array<Record<string, unknown>>> = [
    [
      {
        label: 'Workspace home',
        icon: 'i-lucide-layout-dashboard',
        onSelect: () => navigateTo(workspace),
      },
    ],
  ]

  if (isPatient.value) {
    groups.push([
      {
        label: 'My appointments',
        icon: 'i-lucide-calendar',
        onSelect: () => navigateTo('/patient/appointments'),
      },
      {
        label: 'Request an appointment',
        icon: 'i-lucide-calendar-plus',
        onSelect: () => navigateTo('/appointments/book'),
      },
    ])
  }

  groups.push([
    {
      label: 'Sign out',
      icon: 'i-lucide-log-out',
      onSelect: handleSignOut,
      class:
        'text-emergency-600 hover:bg-emergency-50 dark:text-emergency-400 dark:hover:bg-emergency-900/20',
    },
  ])

  return groups
})

async function handleSignOut() {
  try {
    await $fetch('/api/v1/auth/logout', { method: 'POST' })
  } catch {
    // Clear the session locally even if the request fails.
  }
  clearSession()
  await router.push('/auth/login')
}
</script>
