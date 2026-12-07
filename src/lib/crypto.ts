/**
 * Browser side of the end-to-end API encryption (see backend apps/core/crypto.py).
 *
 * ECDH P-256 (ephemeral client key, static server key) -> HKDF-SHA256 -> AES-256-GCM.
 * A fresh client key pair is generated per page load; the derived key never leaves memory.
 */

const HKDF_SALT = new TextEncoder().encode('hrms-api-v1')
const PUBLIC_KEY_PATH = '/crypto/public-key/'

export interface Envelope {
  iv: string
  data: string
}

interface Session {
  aesKey: CryptoKey
  clientKeyB64: string
  required: boolean
}

let session: Session | null = null
let pending: Promise<Session> | null = null
let apiBase = '/api/v1'

export function configureCrypto(base: string) {
  apiBase = base
}

export function isCryptoSupported() {
  return typeof crypto !== 'undefined' && !!crypto.subtle
}

export function b64encode(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let s = ''
  for (let i = 0; i < arr.length; i += 0x8000) s += String.fromCharCode(...arr.subarray(i, i + 0x8000))
  return btoa(s)
}

export type Bytes = Uint8Array<ArrayBuffer>

export function b64decode(text: string): Bytes {
  const bin = atob(text)
  const out = new Uint8Array(new ArrayBuffer(bin.length))
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function handshake(): Promise<Session> {
  const res = await fetch(`${apiBase}${PUBLIC_KEY_PATH}`, { credentials: 'same-origin' })
  if (!res.ok) throw new Error(`Could not fetch server key (${res.status})`)
  const info = (await res.json()) as { key: string; alg: string; required: boolean; enabled: boolean }
  const serverRaw = b64decode(info.key)
  const serverKey = await crypto.subtle.importKey('raw', serverRaw, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits'])
  const clientRaw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)) as Bytes
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: serverKey }, pair.privateKey, 256)
  const hkdfKey = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey'])
  const info_ = new Uint8Array(new ArrayBuffer(clientRaw.length + serverRaw.length))
  info_.set(clientRaw, 0)
  info_.set(serverRaw, clientRaw.length)
  const aesKey = await crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: HKDF_SALT, info: info_ },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
  return { aesKey, clientKeyB64: b64encode(clientRaw), required: info.required }
}

/** Resolve (and memoise) the session key. Safe to call concurrently. */
export function getSession(): Promise<Session> {
  if (session) return Promise.resolve(session)
  pending ??= handshake()
    .then((s) => (session = s))
    .finally(() => (pending = null))
  return pending
}

/** Drop the current key (e.g. after a bad_client_key error) so the next call re-handshakes. */
export function resetSession() {
  session = null
}

export async function encryptBytes(plain: Bytes): Promise<Envelope> {
  const { aesKey } = await getSession()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, plain)
  return { iv: b64encode(iv), data: b64encode(data) }
}

export async function decryptEnvelope(env: Envelope): Promise<Bytes> {
  const { aesKey } = await getSession()
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64decode(env.iv) }, aesKey, b64decode(env.data))
  return new Uint8Array(plain)
}

/** Serialise any request body to bytes + content type (JSON, FormData, URLSearchParams, string, binary). */
export async function serializeBody(data: unknown, declaredType?: string): Promise<{ bytes: Bytes; contentType: string } | null> {
  if (data === undefined || data === null) return null
  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    const r = new Response(data)
    return { bytes: new Uint8Array(await r.arrayBuffer()), contentType: r.headers.get('content-type') ?? 'multipart/form-data' }
  }
  if (typeof URLSearchParams !== 'undefined' && data instanceof URLSearchParams) {
    return { bytes: new TextEncoder().encode(data.toString()), contentType: 'application/x-www-form-urlencoded' }
  }
  if (data instanceof ArrayBuffer) return { bytes: new Uint8Array(data), contentType: declaredType ?? 'application/octet-stream' }
  if (data instanceof Uint8Array) return { bytes: new Uint8Array(data) as Bytes, contentType: declaredType ?? 'application/octet-stream' }
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    return { bytes: new Uint8Array(await data.arrayBuffer()), contentType: data.type || declaredType || 'application/octet-stream' }
  }
  if (typeof data === 'string') return { bytes: new TextEncoder().encode(data), contentType: declaredType ?? 'text/plain' }
  return { bytes: new TextEncoder().encode(JSON.stringify(data)), contentType: 'application/json' }
}
