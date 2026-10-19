/**
 * Typed client for our own `/api/v1` tree.
 *
 * Nitro declares the global `$fetch` with its own generic parameter list, which
 * makes `$fetch<Response>(url, { body })` fail type-checking even though the
 * request is valid at runtime. Nitro also bundles an older copy of `ofetch`
 * whose option type predates `query`, so query strings are assembled with
 * `withQuery` and sent as part of the URL.
 */

export interface ApiMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface ApiResponse<T> {
  success: boolean
  data: T
  meta?: ApiMeta
}

export interface ApiErrorBody {
  statusCode?: number
  statusMessage?: string
  message?: string
  data?: {
    issues?: Array<{ field: string; message: string }>
  }
}

export type QueryValue = string | number | boolean | undefined

function toQueryString(query: Record<string, QueryValue>) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) search.set(key, String(value))
  }
  const serialised = search.toString()
  return serialised ? `?${serialised}` : ''
}

/** The message to show a user for a failed request. */
export function apiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
) {
  const body = (error as { data?: ApiErrorBody } | null)?.data
  return body?.statusMessage || body?.data?.issues?.[0]?.message || fallback
}

export function useApi() {
  return {
    get: <T>(url: string, query?: Record<string, QueryValue>) => {
      const target = query ? `${url}${toQueryString(query)}` : url
      return $fetch(target) as Promise<ApiResponse<T>>
    },

    post: <T>(url: string, body?: Record<string, unknown>) =>
      $fetch(url, { method: 'POST', body }) as Promise<ApiResponse<T>>,

    patch: <T>(url: string, body?: Record<string, unknown>) =>
      $fetch(url, { method: 'PATCH', body }) as Promise<ApiResponse<T>>,

    delete: <T>(url: string) =>
      $fetch(url, { method: 'DELETE' }) as Promise<ApiResponse<T>>,
  }
}
