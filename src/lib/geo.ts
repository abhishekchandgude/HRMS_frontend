/* Full country and time zone lists for pickers, built from the browser's Intl data. */

const FALLBACK_TIMEZONES = ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Australia/Sydney']

const ISO_COUNTRIES =
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ')

export interface Country { code: string; name: string }
export interface TimeZoneOption { id: string; offset: string }

let countries: Country[] | null = null
let timezones: TimeZoneOption[] | null = null

/** Every ISO 3166 country, named in English and sorted by name. */
export function countryList(): Country[] {
  if (!countries) {
    let names: Intl.DisplayNames | null = null
    try { names = new Intl.DisplayNames(['en'], { type: 'region' }) } catch { /* very old browser: codes only */ }
    countries = ISO_COUNTRIES.map((code) => ({ code, name: names?.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name))
  }
  return countries
}

function offsetOf(tz: string): string {
  try {
    const part = new Intl.DateTimeFormat('en', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')
    return part?.value === 'GMT' ? 'UTC+0' : (part?.value.replace('GMT', 'UTC') ?? '')
  } catch {
    return ''
  }
}

/** Every IANA time zone the browser knows, plus UTC, each with its current UTC offset. */
export function timeZoneList(): TimeZoneOption[] {
  if (!timezones) {
    let ids: string[]
    try { ids = Intl.supportedValuesOf('timeZone') } catch { ids = FALLBACK_TIMEZONES }
    timezones = [...new Set(['UTC', ...ids])].map((id) => ({ id, offset: offsetOf(id) }))
  }
  return timezones
}

export function isKnownTimeZone(tz: string): boolean {
  return timeZoneList().some((t) => t.id === tz)
}

/** Best guesses for a new company: the browser's own time zone and its locale's country. */
export function browserDefaults(): { timezone: string; country: string } {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  let region = ''
  try { region = new Intl.Locale(navigator.language).maximize().region ?? '' } catch { /* ignore */ }
  return {
    timezone: tz && isKnownTimeZone(tz) ? tz : 'UTC',
    country: ISO_COUNTRIES.includes(region) ? region : 'IN',
  }
}
