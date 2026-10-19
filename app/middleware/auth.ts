export default defineNuxtRouteMiddleware(async (to) => {
  const { session, fetchSession } = useSession()

  if (!session.value) {
    await fetchSession()
  }

  if (!session.value?.user) {
    return navigateTo({ path: '/auth/login', query: { redirect: to.fullPath } })
  }
})
