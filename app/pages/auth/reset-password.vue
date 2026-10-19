<template>
  <div class="flex min-h-screen">
    <aside
      class="hidden bg-medical-900 p-12 text-white lg:flex lg:w-1/2 lg:flex-col lg:items-center lg:justify-center"
    >
      <div class="max-w-md text-center">
        <span class="mx-auto flex h-20 w-20 items-center justify-center rounded-xl bg-white/10">
          <Icon name="i-lucide-key-round" class="h-10 w-10" aria-hidden="true" />
        </span>
        <p class="mt-6 font-display text-3xl font-semibold tracking-tight">
          Choose a new password
        </p>
        <p class="mt-4 text-medical-100">
          Pick something you have not used before. Your reset link works once and then expires.
        </p>
      </div>
    </aside>

    <div class="flex flex-1 items-center justify-center bg-slate-50 px-4 py-12">
      <div class="w-full max-w-md">
        <div class="mb-8 text-center lg:hidden">
          <NuxtLink to="/" class="inline-flex items-center gap-3 text-medical-900">
            <span class="flex h-10 w-10 items-center justify-center rounded-lg bg-medical-700 text-white">
              <Icon name="i-lucide-heart-pulse" class="h-5 w-5" aria-hidden="true" />
            </span>
            <span class="font-display text-lg font-semibold">MedCore Hospital</span>
          </NuxtLink>
        </div>

        <div class="rounded-xl border border-slate-200 bg-white p-8 shadow-soft">
          <!-- No token in the URL: the link was mangled or opened by hand. -->
          <template v-if="!token">
            <span class="flex h-12 w-12 items-center justify-center rounded-lg bg-warm-50 text-warm-700">
              <Icon name="i-lucide-link-2-off" class="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 class="mt-5 font-display text-3xl font-semibold tracking-tight text-slate-950">
              This link is incomplete
            </h1>
            <p class="mt-2 text-sm leading-6 text-slate-600">
              A password-reset link needs a token. Open the most recent link from your email, or request
              a fresh one.
            </p>
            <NuxtLink to="/auth/forgot-password" class="btn-primary mt-6 w-full">
              Request a new link
            </NuxtLink>
          </template>

          <!-- Token already used. -->
          <template v-else-if="done">
            <span class="flex h-12 w-12 items-center justify-center rounded-lg bg-healing-50 text-healing-700">
              <Icon name="i-lucide-check" class="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 class="mt-5 font-display text-3xl font-semibold tracking-tight text-slate-950">
              Password updated
            </h1>
            <p class="mt-2 text-sm leading-6 text-slate-600">
              Your password has been changed and the reset link is no longer valid. Sign in with your
              new password to continue.
            </p>
            <NuxtLink to="/auth/login" class="btn-primary mt-6 w-full">
              Continue to sign in
            </NuxtLink>
          </template>

          <template v-else>
            <h1 class="font-display text-3xl font-semibold tracking-tight text-slate-950">
              Set a new password
            </h1>
            <p class="mt-2 text-sm text-slate-600">
              Choose a password of at least 8 characters.
            </p>

            <form class="mt-6 space-y-5" @submit.prevent="handleSubmit">
              <div>
                <label for="new-password" class="label-field">New password</label>
                <input
                  id="new-password"
                  v-model="password"
                  type="password"
                  autocomplete="new-password"
                  required
                  minlength="8"
                  maxlength="72"
                  class="input-field"
                  placeholder="••••••••"
                >
              </div>

              <div>
                <label for="confirm-password" class="label-field">Confirm new password</label>
                <input
                  id="confirm-password"
                  v-model="confirmPassword"
                  type="password"
                  autocomplete="new-password"
                  required
                  minlength="8"
                  maxlength="72"
                  class="input-field"
                  placeholder="••••••••"
                >
              </div>

              <p
                v-if="errorMessage"
                role="alert"
                class="rounded-md border border-emergency-200 bg-emergency-50 px-3 py-2.5 text-sm text-emergency-900"
              >
                {{ errorMessage }}
                <NuxtLink
                  v-if="expired"
                  to="/auth/forgot-password"
                  class="font-semibold underline underline-offset-2"
                >
                  Request a new link
                </NuxtLink>
              </p>

              <UButton type="submit" block color="primary" :loading="loading">
                Set new password
              </UButton>

              <p class="text-center text-sm text-slate-600">
                <NuxtLink to="/auth/login" class="link">Back to sign in</NuxtLink>
              </p>
            </form>
          </template>
        </div>

        <p class="mt-6 text-center text-xs text-slate-500">
          For a medical emergency, call <a class="font-semibold text-emergency-700" href="tel:112">112</a>
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'auth' })
useHead({ title: 'Choose a New Password | MedCore Hospital' })

const route = useRoute()
const toast = useToast()

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))
const password = ref('')
const confirmPassword = ref('')
const loading = ref(false)
const done = ref(false)
const errorMessage = ref('')
const expired = ref(false)

async function handleSubmit() {
  errorMessage.value = ''
  expired.value = false

  if (password.value !== confirmPassword.value) {
    errorMessage.value = 'The two passwords do not match.'
    return
  }

  loading.value = true
  try {
    await $fetch('/api/v1/auth/reset-password', {
      method: 'POST',
      body: { token: token.value, password: password.value },
    })

    done.value = true
    toast.add({
      title: 'Password updated',
      description: 'Sign in with your new password.',
      color: 'success',
    })
  } catch (error: any) {
    errorMessage.value =
      error?.data?.statusMessage ||
      'We could not reset your password. Please request a new link.'
    expired.value = error?.data?.statusCode === 400
  } finally {
    loading.value = false
  }
}
</script>
