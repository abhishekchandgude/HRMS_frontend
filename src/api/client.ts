import axios, {
  AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios'

import {
  configureCrypto,
  decryptEnvelope,
  encryptBytes,
  type Envelope,
  getSession,
  isCryptoSupported,
  resetSession,
  serializeBody,
} from '@/lib/crypto'
import { useAuthStore } from '@/stores/auth'

export const API_BASE = import.meta.env.VITE_API_URL ?? '/api/v1'
configureCrypto(API_BASE)

/* --------------------------------------------------------------------------
 * End-to-end encryption interceptors (applied to every axios instance below).
 * Request bodies are encrypted into {iv, data}; responses are decrypted back
 * into JSON / text / Blob according to X-Original-Content-Type.
 * ------------------------------------------------------------------------ */
const ENCRYPTION_ENABLED = isCryptoSupported() && import.meta.env.VITE_API_ENCRYPTION !== 'off'

type Cfg = InternalAxiosRequestConfig & { _plainResponseType?: string }

async function encryptRequest(config: Cfg) {
  if (!ENCRYPTION_ENABLED || config.url?.includes('/crypto/public-key/')) return config
  const { clientKeyB64 } = await getSession()
  config.headers['X-Client-Key'] = clientKeyB64
  config.headers['X-Encrypted'] = '1'
  const body = await serializeBody(config.data, config.headers['Content-Type'] as string | undefined)
  if (body && !['get', 'head'].includes((config.method ?? 'get').toLowerCase())) {
    const env = await encryptBytes(body.bytes)
    config.headers['X-Original-Content-Type'] = body.contentType
    config.headers['Content-Type'] = 'application/json'
    config.data = JSON.stringify(env)
  }
  // We need the raw envelope regardless of what the caller asked for.
  config._plainResponseType = config.responseType ?? 'json'
  config.responseType = 'text'
  config.transformResponse = [(d) => d]
  return config
}

async function decryptResponse(response: AxiosResponse) {
  const cfg = response.config as Cfg
  const encrypted = String(response.headers['x-encrypted'] ?? '') === '1'
  const want = cfg._plainResponseType ?? 'json'
  let text: string | undefined
  if (typeof response.data === 'string') text = response.data
  else if (response.data instanceof Blob) text = await response.data.text()

  if (!encrypted) {
    if (want === 'json' && typeof text === 'string') {
      try {
        response.data = text ? JSON.parse(text) : null
      } catch {
        response.data = text
      }
    }
    return response
  }
  const env = JSON.parse(text ?? '{}') as Envelope
  const bytes = await decryptEnvelope(env)
  const ct = String(response.headers['x-original-content-type'] ?? 'application/json')
  response.headers['content-type'] = ct
  if (want === 'blob') response.data = new Blob([bytes], { type: ct })
  else if (want === 'arraybuffer') response.data = bytes.buffer
  else {
    const plain = new TextDecoder().decode(bytes)
    if (ct.includes('json')) {
      try {
        response.data = plain ? JSON.parse(plain) : null
      } catch {
        response.data = plain
      }
    } else response.data = plain
  }
  return response
}

function installCrypto(instance: AxiosInstance) {
  instance.interceptors.request.use(encryptRequest)
  instance.interceptors.response.use(decryptResponse, async (error: AxiosError) => {
    if (error.response) {
      try {
        await decryptResponse(error.response)
      } catch {
        /* leave as is */
      }
      const code = (error.response.data as ApiError | undefined)?.code
      if (code === 'bad_client_key') resetSession()
    }
    return Promise.reject(error)
  })
}

/* --------------------------------------------------------------------------
 * Instances
 * ------------------------------------------------------------------------ */
/** Plain instance (encryption only) used for token refresh to avoid interceptor loops. */
const rawApi = axios.create({ baseURL: API_BASE, timeout: 30_000 })
installCrypto(rawApi)

export const api = axios.create({ baseURL: API_BASE, timeout: 30_000 })
installCrypto(api)

api.interceptors.request.use((config) => {
  const { access, tenant } = useAuthStore.getState()
  if (access) config.headers.Authorization = `Bearer ${access}`
  if (tenant) config.headers['X-Tenant-ID'] = tenant.tenant_id
  return config
})

// ---- refresh handling: queue concurrent 401s behind a single refresh call ----
let refreshing: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  const { refresh, setTokens, logout } = useAuthStore.getState()
  if (!refresh) return null
  try {
    const { data } = await rawApi.post<{ access: string; refresh: string }>('/auth/refresh/', { refresh })
    setTokens(data.access, data.refresh)
    return data.access
  } catch {
    logout()
    return null
  }
}

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError<ApiError>) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
    const status = error.response?.status
    const code = error.response?.data?.code
    const isAuthRoute = original?.url?.includes('/auth/login') || original?.url?.includes('/auth/refresh')
    if (status === 401 && original && !original._retry && !isAuthRoute && code !== 'tenant_revoked') {
      original._retry = true
      refreshing ??= refreshAccessToken().finally(() => (refreshing = null))
      const token = await refreshing
      if (token) {
        original.headers.Authorization = `Bearer ${token}`
        // the request interceptor will re-encrypt; restore the caller's response type
        const cfg = original as Cfg
        original.responseType = (cfg._plainResponseType as AxiosRequestConfig['responseType']) ?? 'json'
        original.transformResponse = undefined
        return api(original)
      }
    }
    if (status === 401 && code === 'tenant_revoked') useAuthStore.getState().logout()
    return Promise.reject(error)
  },
)

/* --------------------------------------------------------------------------
 * Helpers
 * ------------------------------------------------------------------------ */
export interface ApiError {
  detail?: string
  code?: string
  errors?: Record<string, string[]>
}

export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export function errorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError<ApiError>(err)) {
    const d = err.response?.data
    if (!d || typeof d !== 'object') return err.message || fallback
    if (d.errors) {
      const first = Object.entries(d.errors)[0]
      if (first) return `${first[0] === 'non_field_errors' || first[0] === 'detail' ? '' : first[0] + ': '}${first[1][0]}`
    }
    if (typeof d.detail === 'string') return d.detail
  }
  return err instanceof Error ? err.message : fallback
}

export function fieldErrors(err: unknown): Record<string, string> {
  if (axios.isAxiosError<ApiError>(err) && err.response?.data?.errors) {
    return Object.fromEntries(Object.entries(err.response.data.errors).map(([k, v]) => [k, v[0]]))
  }
  return {}
}

export async function get<T>(url: string, config?: AxiosRequestConfig) {
  const { data } = await api.get<T>(url, config)
  return data
}
export async function post<T>(url: string, body?: unknown, config?: AxiosRequestConfig) {
  const { data } = await api.post<T>(url, body, config)
  return data
}
export async function patch<T>(url: string, body?: unknown, config?: AxiosRequestConfig) {
  const { data } = await api.patch<T>(url, body, config)
  return data
}
export async function del(url: string) {
  await api.delete(url)
}

/** Download a file (e.g. xlsx report) with auth headers. */
export async function download(url: string, filename: string, params?: Record<string, unknown>) {
  const res = await api.get(url, { params, responseType: 'blob' })
  const href = URL.createObjectURL(res.data as Blob)
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  a.click()
  URL.revokeObjectURL(href)
}
