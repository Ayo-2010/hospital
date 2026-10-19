import type { SessionUser } from '#shared/types/auth'

export type { SessionUser } from '#shared/types/auth'

export interface Session {
  user: SessionUser
}

/**
 * The single source of truth for "who is signed in" on the client.
 *
 * The session itself lives in an encrypted HttpOnly cookie, so this only ever
 * holds a copy for rendering; `/api/v1/auth/me` is asked to refill it.
 */
export const useSession = () => {
  const session = useState<Session | null>('session', () => null)
  const loading = useState<boolean>('session-loading', () => true)
  const requestFetch = useRequestFetch()

  const fetchSession = async () => {
    try {
      const response = await requestFetch<{ success: boolean; data: Session | null }>(
        '/api/v1/auth/me',
      )
      session.value = response.success ? response.data : null
    } catch {
      session.value = null
    } finally {
      loading.value = false
    }
  }

  const setSession = (user: SessionUser) => {
    session.value = { user }
    loading.value = false
  }

  const clearSession = () => {
    session.value = null
    loading.value = false
  }

  const user = computed(() => session.value?.user ?? null)
  const isAuthenticated = computed(() => Boolean(session.value?.user))

  return {
    session,
    user,
    isAuthenticated,
    loading,
    fetchSession,
    setSession,
    clearSession,
  }
}
