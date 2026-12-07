/* The device's current GPS / network position, for geofenced check-in and for setting an office's coordinates. */

export type GeofenceMode = 'off' | 'warn' | 'enforce'

export interface Position {
  latitude: number
  longitude: number
  /** Radius of uncertainty in metres, as reported by the device. */
  accuracy: number
}

/** A position error with a message the user can act on. */
export class PositionError extends Error {}

const MESSAGES: Record<number, string> = {
  1: 'Location access is blocked. Allow location for this site in your browser settings, then try again.',
  2: 'Your location could not be found. Turn on location (GPS) on your device and try again.',
  3: 'Finding your location took too long. Move closer to a window or turn on GPS, then try again.',
}

export function getPosition(timeoutMs = 15_000): Promise<Position> {
  return new Promise((resolve, reject) => {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      reject(new PositionError('Location only works over a secure (https) connection.'))
      return
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new PositionError('This browser cannot share your location.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: round6(p.coords.latitude), longitude: round6(p.coords.longitude), accuracy: Math.round(p.coords.accuracy) }),
      (e) => reject(new PositionError(MESSAGES[e.code] ?? 'Your location could not be found.')),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30_000 },
    )
  })
}

export function round6(n: number): number {
  return Math.round(n * 1e6) / 1e6
}

/**
 * The body for a check-in / check-out call. With the rule off no location is asked for. With "warn" the
 * location is sent when the device gives it, and the check-in still goes ahead when it doesn't. With
 * "enforce" a missing location stops the check-in with a clear message.
 */
export async function attendanceBody(note: string | undefined, mode: GeofenceMode | undefined) {
  const body: { note: string; latitude?: number; longitude?: number; accuracy?: number } = { note: note ?? '' }
  if (!mode || mode === 'off') return body
  try {
    Object.assign(body, await getPosition())
  } catch (err) {
    if (mode === 'enforce') throw err
  }
  return body
}

/** Parse "12.971599, 77.594566" as pasted from a map app. */
export function parseLatLng(text: string): { latitude: number; longitude: number } | null {
  const m = text.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)$/)
  if (!m) return null
  const latitude = Number(m[1])
  const longitude = Number(m[2])
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null
  return { latitude: round6(latitude), longitude: round6(longitude) }
}
