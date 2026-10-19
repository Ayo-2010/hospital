import type { RoleName } from '#shared/types/auth'

/**
 * Enforces `definePageMeta({ roles: [...] })`.
 *
 * This is a convenience guard for the UI — the API enforces the same rules
 * server-side, so hiding a page is never the only line of defence.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  const allowed = (to.meta.roles as RoleName[] | undefined) ?? []
  if (!allowed.length) return

  const { session, fetchSession } = useSession()

  if (!session.value) {
    await fetchSession()
  }

  const user = session.value?.user

  if (!user) {
    return navigateTo({ path: '/auth/login', query: { redirect: to.fullPath } })
  }

  if (!allowed.some((role) => user.roles.includes(role))) {
    // Send them somewhere they *can* work rather than the marketing home page.
    return navigateTo(getHomeForRoles(user.roles))
  }
})
