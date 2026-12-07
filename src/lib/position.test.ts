import { afterEach, describe, expect, it, vi } from 'vitest'

import { attendanceBody, parseLatLng, PositionError } from './position'

function mockGeolocation(result: { coords?: { latitude: number; longitude: number; accuracy: number }; errorCode?: number }) {
  const getCurrentPosition = vi.fn((ok: PositionCallback, fail: PositionErrorCallback) => {
    if (result.coords) ok({ coords: result.coords } as GeolocationPosition)
    else fail({ code: result.errorCode ?? 1 } as GeolocationPositionError)
  })
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } })
  vi.stubGlobal('isSecureContext', true)
  return getCurrentPosition
}

afterEach(() => vi.unstubAllGlobals())

describe('parseLatLng', () => {
  it('reads "lat, lng" as copied from a map app', () => {
    expect(parseLatLng('12.971599, 77.594566')).toEqual({ latitude: 12.971599, longitude: 77.594566 })
    expect(parseLatLng(' -33.8568 151.2153 ')).toEqual({ latitude: -33.8568, longitude: 151.2153 })
  })
  it('rejects text and out-of-range numbers', () => {
    expect(parseLatLng('Bengaluru')).toBeNull()
    expect(parseLatLng('12.97')).toBeNull()
    expect(parseLatLng('95, 10')).toBeNull()
  })
})

describe('attendanceBody', () => {
  it('does not ask for the location when the rule is off', async () => {
    const geo = mockGeolocation({ coords: { latitude: 1, longitude: 2, accuracy: 5 } })
    expect(await attendanceBody('hi', 'off')).toEqual({ note: 'hi' })
    expect(geo).not.toHaveBeenCalled()
  })
  it('sends the location when the rule is on', async () => {
    mockGeolocation({ coords: { latitude: 12.9716, longitude: 77.5946, accuracy: 18.4 } })
    expect(await attendanceBody(undefined, 'enforce')).toEqual({ note: '', latitude: 12.9716, longitude: 77.5946, accuracy: 18 })
  })
  it('still checks in without a location under "warn"', async () => {
    mockGeolocation({ errorCode: 1 })
    expect(await attendanceBody('', 'warn')).toEqual({ note: '' })
  })
  it('stops with a clear message under "enforce" when location is blocked', async () => {
    mockGeolocation({ errorCode: 1 })
    const err = await attendanceBody('', 'enforce').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(PositionError)
    expect((err as Error).message).toMatch(/Location access is blocked/)
  })
})
