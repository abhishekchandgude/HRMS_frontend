/** The browser half of the API encryption, checked against a simulated server that follows apps/core/crypto.py. */
import { afterEach, describe, expect, it, vi } from 'vitest'

import { b64decode, b64encode, decryptEnvelope, encryptBytes, getSession, resetSession, serializeBody } from './crypto'

const SALT = new TextEncoder().encode('hrms-api-v1')

async function makeServer() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
  /** The AES key the server derives for a given client public key. */
  async function keyFor(clientB64: string) {
    const clientRaw = b64decode(clientB64)
    const clientKey = await crypto.subtle.importKey('raw', clientRaw, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
    const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: clientKey }, pair.privateKey, 256)
    const hkdf = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey'])
    const info = new Uint8Array(clientRaw.length + raw.length)
    info.set(clientRaw, 0)
    info.set(raw, clientRaw.length)
    return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: SALT, info }, hkdf, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  }
  return { publicB64: b64encode(raw), keyFor }
}

function mockKeyEndpoint(publicB64: string) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ key: publicB64, alg: 'ECDH-P256+HKDF-SHA256+AES-256-GCM', required: true, enabled: true })))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  resetSession()
  vi.unstubAllGlobals()
})

describe('API encryption', () => {
  it('round-trips base64', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 255])
    expect(Array.from(b64decode(b64encode(bytes)))).toEqual([0, 1, 2, 250, 255])
  })

  it('encrypts so the server can decrypt, and decrypts what the server sends', async () => {
    const server = await makeServer()
    const fetchMock = mockKeyEndpoint(server.publicB64)
    const session = await getSession()
    expect(session.required).toBe(true)
    const serverKey = await server.keyFor(session.clientKeyB64)

    const env = await encryptBytes(new TextEncoder().encode('{"hello":"world"}') as Uint8Array<ArrayBuffer>)
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64decode(env.iv) }, serverKey, b64decode(env.data))
    expect(new TextDecoder().decode(plain)).toBe('{"hello":"world"}')

    const iv = crypto.getRandomValues(new Uint8Array(12))
    const reply = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, serverKey, new TextEncoder().encode('ok'))
    const back = await decryptEnvelope({ iv: b64encode(iv), data: b64encode(reply) })
    expect(new TextDecoder().decode(back)).toBe('ok')

    await getSession() // memoised: no second handshake
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('uses a fresh IV for every message', async () => {
    mockKeyEndpoint((await makeServer()).publicB64)
    const a = await encryptBytes(new Uint8Array([1]) as Uint8Array<ArrayBuffer>)
    const b = await encryptBytes(new Uint8Array([1]) as Uint8Array<ArrayBuffer>)
    expect(a.iv).not.toBe(b.iv)
  })

  it('refuses a tampered message', async () => {
    mockKeyEndpoint((await makeServer()).publicB64)
    const env = await encryptBytes(new TextEncoder().encode('secret') as Uint8Array<ArrayBuffer>)
    const data = b64decode(env.data)
    data[0] ^= 0xff
    await expect(decryptEnvelope({ iv: env.iv, data: b64encode(data) })).rejects.toThrow()
  })

  it('serialises request bodies with the right content type', async () => {
    expect(await serializeBody(undefined)).toBeNull()
    const json = await serializeBody({ a: 1 })
    expect(json?.contentType).toBe('application/json')
    expect(new TextDecoder().decode(json!.bytes)).toBe('{"a":1}')
    expect((await serializeBody(new URLSearchParams({ q: 'x y' })))?.contentType).toBe('application/x-www-form-urlencoded')
    expect((await serializeBody('hi'))?.contentType).toBe('text/plain')
  })
})
