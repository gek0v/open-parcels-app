/**
 * Timezone normalization utilities ported from open-parcels Go core (`pkg/carriers/timezone.go`).
 * Resolves IANA timezones from carrier slugs, country codes, or location hints and converts
 * naive local timestamps to exact UTC ISO-8601 instants without double-shifting explicit offsets.
 */

export const COUNTRY_TO_ZONE: Record<string, string> = {
  CN: 'Asia/Shanghai',
  ES: 'Europe/Madrid',
  IT: 'Europe/Rome',
  PT: 'Europe/Lisbon',
  FR: 'Europe/Paris',
  DE: 'Europe/Berlin',
  GB: 'Europe/London',
  UK: 'Europe/London',
  PL: 'Europe/Warsaw',
  NL: 'Europe/Amsterdam',
  BE: 'Europe/Brussels',
  US: 'America/New_York',
  JP: 'Asia/Tokyo',
  HK: 'Asia/Hong_Kong',
  TW: 'Asia/Taipei',
  KR: 'Asia/Seoul',
  SG: 'Asia/Singapore',
  AU: 'Australia/Sydney',
  BR: 'America/Sao_Paulo',
  MX: 'America/Mexico_City',
};

export const CARRIER_TO_ZONE: Record<string, string> = {
  cainiao: 'Asia/Shanghai',
  yanwen: 'Asia/Shanghai',
  yunexpress: 'Asia/Shanghai',
  sunyou: 'Asia/Shanghai',
  fourpx: 'Asia/Shanghai',
  'four-px': 'Asia/Shanghai',
  '4px': 'Asia/Shanghai',
  chinapost: 'Asia/Shanghai',
  'china-post': 'Asia/Shanghai',
  sfexpress: 'Asia/Shanghai',
  'sf-express': 'Asia/Shanghai',
  deppon: 'Asia/Shanghai',
  yto: 'Asia/Shanghai',
  cne: 'Asia/Shanghai',
  'cne-express': 'Asia/Shanghai',
  sytrack: 'Asia/Shanghai',
  correos: 'Europe/Madrid',
  correosexpress: 'Europe/Madrid',
  'correos-express': 'Europe/Madrid',
  'correos-spain': 'Europe/Madrid',
  seur: 'Europe/Madrid',
  mrw: 'Europe/Madrid',
  'mrw-spain': 'Europe/Madrid',
  nacex: 'Europe/Madrid',
  'nacex-spain': 'Europe/Madrid',
  tipsa: 'Europe/Madrid',
  zeleris: 'Europe/Madrid',
  paack: 'Europe/Madrid',
  envialia: 'Europe/Madrid',
  redur: 'Europe/Madrid',
  'redur-spain': 'Europe/Madrid',
  ontime: 'Europe/Madrid',
  celeritas: 'Europe/Madrid',
  'sending-es': 'Europe/Madrid',
  asigna: 'Europe/Madrid',
  activos24: 'Europe/Madrid',
  wepickup: 'Europe/Madrid',
  mbe_es: 'Europe/Madrid',
  asendia_es: 'Europe/Madrid',
  'asendia-es': 'Europe/Madrid',
  dhl_parcel_es: 'Europe/Madrid',
  gls_spain: 'Europe/Madrid',
  'asm-gls-spain': 'Europe/Madrid',
  'inpost-es': 'Europe/Madrid',
  inpost: 'Europe/Madrid',
  brt: 'Europe/Rome',
  'brt-bartolini': 'Europe/Rome',
  poste_italiane: 'Europe/Rome',
  'poste-italiane': 'Europe/Rome',
  gls_italy: 'Europe/Rome',
  'gls-italy': 'Europe/Rome',
  tnt_italy: 'Europe/Rome',
  sailpost: 'Europe/Rome',
  amazon_italy: 'Europe/Rome',
  'amazon-it': 'Europe/Rome',
  inpost_italy: 'Europe/Rome',
  'inpost-it': 'Europe/Rome',
  ctt: 'Europe/Lisbon',
  'ctt-express': 'Europe/Madrid',
  delnext: 'Europe/Lisbon',
  portugal_post: 'Europe/Lisbon',
  'portugal-post': 'Europe/Lisbon',
  dpd_portugal: 'Europe/Lisbon',
  royalmail: 'Europe/London',
  'royal-mail': 'Europe/London',
  'dpd-uk': 'Europe/London',
  'myhermes-uk': 'Europe/London',
  colissimo: 'Europe/Paris',
  'chronopost-france': 'Europe/Paris',
  postnl: 'Europe/Amsterdam',
  usps: 'America/New_York',
  fedex: 'America/New_York',
  ups: 'America/New_York',
  dhl: 'Europe/Berlin',
  'dhl-express': 'Europe/Berlin',
  'dhl-parcel': 'Europe/Berlin',
  'deutsche-post': 'Europe/Berlin',
};

const ABBREVIATION_TO_ZONE: Record<string, string> = {
  CST: 'Asia/Shanghai',
  CET: 'Europe/Madrid',
  CEST: 'Europe/Madrid',
  WET: 'Europe/Lisbon',
  WEST: 'Europe/Lisbon',
  JST: 'Asia/Tokyo',
  BST: 'Europe/London',
};

const FALLBACK_STANDARD_OFFSET_MINUTES: Record<string, number> = {
  UTC: 0,
  'Asia/Shanghai': 480,
  'Asia/Hong_Kong': 480,
  'Asia/Taipei': 480,
  'Asia/Singapore': 480,
  'Asia/Tokyo': 540,
  'Asia/Seoul': 540,
  'Europe/Madrid': 60,
  'Europe/Rome': 60,
  'Europe/Paris': 60,
  'Europe/Berlin': 60,
  'Europe/Warsaw': 60,
  'Europe/Amsterdam': 60,
  'Europe/Brussels': 60,
  'Europe/Lisbon': 0,
  'Europe/London': 0,
  'America/New_York': -300,
  'America/Sao_Paulo': -180,
  'America/Mexico_City': -360,
  'Australia/Sydney': 600,
};

/** Returns the IANA timezone name associated with a carrier slug. */
export function getCarrierZone(slug?: string | null): string {
  const clean = (slug || '').toLowerCase().trim();
  if (!clean) return 'UTC';
  return CARRIER_TO_ZONE[clean] || 'UTC';
}

/** Returns the IANA timezone name associated with a country ISO code or name. */
export function resolveCountryZone(country?: string | null): string {
  const raw = (country || '').trim();
  if (!raw) return 'UTC';
  const upper = raw.toUpperCase();
  if (COUNTRY_TO_ZONE[upper]) {
    return COUNTRY_TO_ZONE[upper];
  }
  switch (raw.toLowerCase()) {
    case 'china':
    case 'prc':
      return 'Asia/Shanghai';
    case 'spain':
    case 'españa':
    case 'espana':
      return 'Europe/Madrid';
    case 'italy':
    case 'italia':
      return 'Europe/Rome';
    case 'portugal':
      return 'Europe/Lisbon';
    case 'france':
    case 'francia':
      return 'Europe/Paris';
    case 'germany':
    case 'alemania':
    case 'deutschland':
      return 'Europe/Berlin';
    case 'united kingdom':
    case 'reino unido':
      return 'Europe/London';
    case 'poland':
    case 'polonia':
      return 'Europe/Warsaw';
    case 'netherlands':
    case 'holanda':
      return 'Europe/Amsterdam';
    case 'belgium':
    case 'bélgica':
    case 'belgica':
      return 'Europe/Brussels';
    case 'united states':
    case 'usa':
    case 'eeuu':
    case 'estados unidos':
      return 'America/New_York';
    case 'japan':
    case 'japón':
    case 'japon':
      return 'Asia/Tokyo';
    default:
      return 'UTC';
  }
}

/** Parses explicit fixed-offset expressions such as GMT+8, UTC-5, +08:00, -0400 into minutes. */
export function parseOffsetMinutes(input: string): number | null {
  const upper = (input || '').toUpperCase().trim();
  if (!upper) return null;
  if (upper === 'Z' || upper === 'UTC' || upper === 'GMT') return 0;

  let rest = upper.replace(/^(?:GMT|UTC)\s*/, '').trim();
  if (!rest) return null;

  let sign = 1;
  if (rest.startsWith('+')) {
    rest = rest.slice(1);
  } else if (rest.startsWith('-')) {
    sign = -1;
    rest = rest.slice(1);
  } else {
    return null;
  }

  let hours = 0;
  let mins = 0;
  if (/^\d{1,2}:\d{2}$/.test(rest)) {
    const [h, m] = rest.split(':');
    hours = parseInt(h, 10);
    mins = parseInt(m, 10);
  } else if (/^\d{4}$/.test(rest)) {
    hours = parseInt(rest.slice(0, 2), 10);
    mins = parseInt(rest.slice(2, 4), 10);
  } else if (/^\d{1,2}$/.test(rest)) {
    hours = parseInt(rest, 10);
  } else {
    return null;
  }

  if (Number.isNaN(hours) || Number.isNaN(mins) || hours > 14 || mins >= 60) {
    return null;
  }
  return sign * (hours * 60 + mins);
}

export interface ResolvedZone {
  ianaZone?: string;
  fixedOffsetMinutes?: number;
}

/** Resolves a timezone name, country, carrier slug, abbreviation, or offset string. */
export function resolveLocationZone(zoneOrCountry?: string | null): ResolvedZone {
  const clean = (zoneOrCountry || '').trim();
  if (!clean || clean.toUpperCase() === 'UTC' || clean.toUpperCase() === 'GMT') {
    return { ianaZone: 'UTC', fixedOffsetMinutes: 0 };
  }

  const candidate = ABBREVIATION_TO_ZONE[clean.toUpperCase()] || clean;

  if (candidate.includes('/')) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: candidate });
      return { ianaZone: candidate };
    } catch {
      if (candidate in FALLBACK_STANDARD_OFFSET_MINUTES) {
        return { fixedOffsetMinutes: FALLBACK_STANDARD_OFFSET_MINUTES[candidate] };
      }
    }
  }

  const fromCountry = resolveCountryZone(candidate);
  if (fromCountry !== 'UTC') {
    return { ianaZone: fromCountry };
  }

  const fromCarrier = getCarrierZone(candidate);
  if (fromCarrier !== 'UTC') {
    return { ianaZone: fromCarrier };
  }

  const offset = parseOffsetMinutes(clean);
  if (offset !== null) {
    return { fixedOffsetMinutes: offset };
  }

  return { ianaZone: 'UTC', fixedOffsetMinutes: 0 };
}

/**
 * Computes the UTC epoch millisecond offset (zoneMs - utcMs) at a given UTC guess instant
 * using Intl.DateTimeFormat when available, falling back cleanly if unavailable.
 */
function getIanaOffsetMsAtUtc(utcMs: number, ianaZone: string): number {
  if (ianaZone === 'UTC' || ianaZone === 'Etc/UTC') return 0;

  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: ianaZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const parts = dtf.formatToParts(new Date(utcMs));
    const map: Record<string, number> = {};
    for (const part of parts) {
      if (part.type !== 'literal') {
        map[part.type] = parseInt(part.value, 10);
      }
    }
    if (
      Number.isFinite(map.year) &&
      Number.isFinite(map.month) &&
      Number.isFinite(map.day) &&
      Number.isFinite(map.hour)
    ) {
      const hour = map.hour === 24 ? 0 : map.hour;
      const zonedAsUtc = Date.UTC(
        map.year,
        map.month - 1,
        map.day,
        hour,
        map.minute || 0,
        map.second || 0
      );
      return zonedAsUtc - Math.floor(utcMs / 1000) * 1000;
    }
  } catch {
    // Fall back to canonical non-DST offset below
  }

  const fallbackMins = FALLBACK_STANDARD_OFFSET_MINUTES[ianaZone];
  return typeof fallbackMins === 'number' ? fallbackMins * 60_000 : 0;
}

/**
 * Converts a local wall-clock calendar timestamp inside `zoneOrCountry` to an exact UTC ISO string.
 */
export function toUtcIsoInZone(
  year: number,
  month: number,
  day: number,
  hours = 0,
  minutes = 0,
  seconds = 0,
  zoneOrCountry?: string | null
): string {
  const naiveUtcMs = Date.UTC(year, month - 1, day, hours, minutes, seconds);
  if (Number.isNaN(naiveUtcMs)) return '';

  const resolved = resolveLocationZone(zoneOrCountry);
  if (typeof resolved.fixedOffsetMinutes === 'number') {
    return new Date(naiveUtcMs - resolved.fixedOffsetMinutes * 60_000).toISOString();
  }

  const iana = resolved.ianaZone || 'UTC';
  if (iana === 'UTC') {
    return new Date(naiveUtcMs).toISOString();
  }

  // Two-pass adjustment handles DST transitions cleanly
  const firstOffset = getIanaOffsetMsAtUtc(naiveUtcMs, iana);
  const firstApprox = naiveUtcMs - firstOffset;
  const secondOffset = getIanaOffsetMsAtUtc(firstApprox, iana);
  return new Date(naiveUtcMs - secondOffset).toISOString();
}

const EXPLICIT_TZ_REGEX = /(?:Z|[+-]\d{2}:?\d{2})$/i;

/** Returns true if a date string carries an explicit offset (`Z`, `+08:00`, `-0500`, etc.). */
export function hasExplicitTimezone(dateStr?: string | null): boolean {
  return EXPLICIT_TZ_REGEX.test((dateStr || '').trim());
}

/**
 * Parses a date string into a UTC ISO-8601 string.
 * - If the input carries an explicit offset (`Z`, `+02:00`, etc.), that offset is preserved.
 * - Otherwise, the timestamp is interpreted as local wall-clock time in `zoneOrCountry` (default `UTC`).
 */
export function parseLocalTimeToUtcIso(
  dateInput: unknown,
  zoneOrCountry?: string | null,
  timeStr?: string
): string {
  if (typeof dateInput === 'number' && Number.isFinite(dateInput) && dateInput > 0) {
    return new Date(dateInput).toISOString();
  }

  const cleanDate = typeof dateInput === 'string' ? dateInput.trim() : '';
  const cleanTime = (timeStr || '').trim();
  if (!cleanDate) return '';

  const combined =
    cleanTime && !cleanDate.includes(':') ? `${cleanDate} ${cleanTime}` : cleanDate;

  // Preserve explicit offsets without shifting
  if (hasExplicitTimezone(combined)) {
    const explicitTs = Date.parse(combined);
    if (!Number.isNaN(explicitTs)) {
      return new Date(explicitTs).toISOString();
    }
  }

  // 1. YYYY-MM-DD[T ]HH:mm[:ss]
  const ymdMatch = combined.match(
    /^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?(?:\.\d+)?)?$/
  );
  if (ymdMatch) {
    const [, year, month, day, h = '0', m = '0', s = '0'] = ymdMatch;
    return toUtcIsoInZone(
      parseInt(year, 10),
      parseInt(month, 10),
      parseInt(day, 10),
      parseInt(h, 10),
      parseInt(m, 10),
      parseInt(s, 10),
      zoneOrCountry
    );
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY [HH:mm[:ss]]
  const dmyMatch = combined.match(
    /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/
  );
  if (dmyMatch) {
    const [, day, month, year, h = '0', m = '0', s = '0'] = dmyMatch;
    return toUtcIsoInZone(
      parseInt(year, 10),
      parseInt(month, 10),
      parseInt(day, 10),
      parseInt(h, 10),
      parseInt(m, 10),
      parseInt(s, 10),
      zoneOrCountry
    );
  }

  // 3. Compact YYYYMMDD[HHmmss]
  const compactMatch = combined.match(/^(\d{4})(\d{2})(\d{2})(?:(\d{2})(\d{2})(\d{2}))?$/);
  if (compactMatch) {
    const [, year, month, day, h = '0', m = '0', s = '0'] = compactMatch;
    return toUtcIsoInZone(
      parseInt(year, 10),
      parseInt(month, 10),
      parseInt(day, 10),
      parseInt(h, 10),
      parseInt(m, 10),
      parseInt(s, 10),
      zoneOrCountry
    );
  }

  // 4. Native Date fallback
  const fallbackTs = Date.parse(combined);
  if (!Number.isNaN(fallbackTs)) {
    return new Date(fallbackTs).toISOString();
  }

  return cleanDate;
}

/**
 * Re-interprets a UTC-stamped naive Date/ISO timestamp as wall-clock time in `zoneOrCountry`
 * and converts it to its true UTC ISO instant (matches Go `NormalizeEventTime`).
 */
export function normalizeEventTimeIso(isoOrDate: string, zoneOrCountry?: string | null): string {
  const clean = (isoOrDate || '').trim();
  if (!clean) return '';

  const resolved = resolveLocationZone(zoneOrCountry);
  if (
    resolved.ianaZone === 'UTC' ||
    resolved.fixedOffsetMinutes === 0
  ) {
    const ts = Date.parse(clean);
    return Number.isNaN(ts) ? clean : new Date(ts).toISOString();
  }

  const parsed = new Date(clean);
  if (Number.isNaN(parsed.getTime())) return clean;

  return toUtcIsoInZone(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth() + 1,
    parsed.getUTCDate(),
    parsed.getUTCHours(),
    parsed.getUTCMinutes(),
    parsed.getUTCSeconds(),
    zoneOrCountry
  );
}
