<template>
  <div class="space-y-6">
    <div>
      <h1 class="font-display text-3xl font-semibold text-slate-950">Staff Management</h1>
      <p class="mt-1 text-sm text-slate-600">Manage hospital staff records</p>
    </div>
    <div class="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
      <p class="text-slate-600">Staff management interface. View staff profiles, assign departments, and manage employment records.</p>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: ['auth', 'role'],
  roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'MANAGEMENT'],
  layout: 'dashboard',
})
</script>