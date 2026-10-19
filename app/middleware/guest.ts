/** Keeps a signed-in user away from the login / register / reset screens. */
export default defineNuxtRouteMiddleware(async () => {
  const { session, fetchSession } = useSession()

  if (!session.value) {
    await fetchSession()
  }

  if (session.value?.user) {
    return navigateTo('/')
  }
})
