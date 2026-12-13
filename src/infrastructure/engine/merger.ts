import { Carrier } from '../../domain/models/carrier';
import { EventStage, TrackingEvent } from '../../domain/models/event';
import { Parcel } from '../../domain/models/parcel';
import { CanonicalStatus } from '../../domain/models/status';
import { computeProgressAndDays, sortEventsNewestFirst } from './liveShared';
import { getLocalizedStatusText } from './mapper';
import {
  getCarrierZone,
  hasExplicitTimezone,
  normalizeEventTimeIso,
  parseLocalTimeToUtcIso,
  resolveCountryZone,
} from './timezone';

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

/** Resolves the most appropriate IANA timezone for a tracking event. */
export function resolveEventZone(ev: TrackingEvent, fallbackZone = ''): string {
  const locLower = (ev.location || '').toLowerCase();
  if (
    locLower.includes('china') ||
    locLower.includes('shanghai') ||
    locLower.includes('shenzhen') ||
    locLower.includes('hangzhou') ||
    locLower.includes('guangzhou') ||
    locLower.includes('beijing')
  ) {
    return 'Asia/Shanghai';
  }
  if (
    locLower.includes('spain') ||
    locLower.includes('españa') ||
    locLower.includes('espana') ||
    locLower.includes('madrid') ||
    locLower.includes('barcelona') ||
    locLower.includes('valencia') ||
    locLower.includes('sevilla') ||
    locLower.includes('coslada')
  ) {
    return 'Europe/Madrid';
  }
  if (
    locLower.includes('italy') ||
    locLower.includes('italia') ||
    locLower.includes('roma') ||
    locLower.includes('milano')
  ) {
    return 'Europe/Rome';
  }
  if (
    locLower.includes('portugal') ||
    locLower.includes('lisboa') ||
    locLower.includes('porto')
  ) {
    return 'Europe/Lisbon';
  }
  if (locLower.includes('france') || locLower.includes('paris')) {
    return 'Europe/Paris';
  }
  if (
    locLower.includes('germany') ||
    locLower.includes('berlin') ||
    locLower.includes('frankfurt')
  ) {
    return 'Europe/Berlin';
  }
  if (locLower.includes('united kingdom') || locLower.includes('london')) {
    return 'Europe/London';
  }

  if (ev.carrierSlug) {
    const z = getCarrierZone(ev.carrierSlug);
    if (z && z !== 'UTC') {
      return z;
    }
  }

  if (fallbackZone) {
    return fallbackZone;
  }

  return 'UTC';
}

export function isDeliveredDescription(desc?: string): boolean {
  const lower = (desc || '').toLowerCase();
  if (
    lower.includes('no entregado') ||
    lower.includes('undelivered') ||
    lower.includes('not delivered') ||
    lower.includes('devuelto') ||
    lower.includes('returned')
  ) {
    return false;
  }
  return (
    lower.includes('entregado') ||
    lower.includes('delivered') ||
    lower.includes('package delivered') ||
    lower.includes('firmado')
  );
}

function inferStatusAndStage(desc?: string): { status: CanonicalStatus; stage: EventStage } {
  const lower = (desc || '').toLowerCase();
  if (isDeliveredDescription(lower)) {
    return { status: 'delivered', stage: 'delivery' };
  }
  if (lower.includes('reparto') || lower.includes('out for delivery')) {
    return { status: 'out_for_delivery', stage: 'last_mile' };
  }
  if (lower.includes('fallido') || lower.includes('failed') || lower.includes('ausente')) {
    return { status: 'failed_attempt', stage: 'exception' };
  }
  if (lower.includes('exception') || lower.includes('incidencia') || lower.includes('retenido')) {
    return { status: 'exception', stage: 'exception' };
  }
  if (lower.includes('aduan') || lower.includes('customs')) {
    return { status: 'in_transit', stage: 'customs' };
  }
  if (lower.includes('pre-registrado') || lower.includes('electronic') || lower.includes('info received')) {
    return { status: 'info_received', stage: 'created' };
  }
  return { status: 'in_transit', stage: 'transit' };
}

/**
 * Normalizes a tracking event's `date` into exact UTC based on location, carrier slug, `rawDate`,
 * or `fallbackZone`, without double-shifting values that already include explicit UTC/zone offsets.
 */
export function normalizeTrackingEvent(
  ev: TrackingEvent,
  fallbackZone = ''
): TrackingEvent {
  const copy: TrackingEvent = { ...ev };
  const zone = resolveEventZone(copy, fallbackZone);

  if (copy.rawDate) {
    if (/^\d{10,13}$/.test(copy.rawDate.trim())) {
      const rawNum = Number(copy.rawDate.trim());
      const ms = copy.rawDate.trim().length === 10 ? rawNum * 1000 : rawNum;
      copy.date = new Date(ms).toISOString();
      return copy;
    }
    if (hasExplicitTimezone(copy.rawDate)) {
      const iso = parseLocalTimeToUtcIso(copy.rawDate, zone);
      if (iso) copy.date = iso;
      return copy;
    }

    const naiveUtcIso = parseLocalTimeToUtcIso(copy.rawDate, 'UTC');
    const currentTs = copy.date ? Date.parse(copy.date) : NaN;
    const naiveTs = naiveUtcIso ? Date.parse(naiveUtcIso) : NaN;

    // Only apply zone shift if date is empty or matches the unshifted naive UTC clock interpretation
    if (!copy.date || Number.isNaN(currentTs) || (!Number.isNaN(naiveTs) && currentTs === naiveTs)) {
      const zonedIso = parseLocalTimeToUtcIso(copy.rawDate, zone);
      if (zonedIso) copy.date = zonedIso;
    }
    return copy;
  }

  if (copy.date) {
    if (!hasExplicitTimezone(copy.date) || copy.date.endsWith('Z')) {
      copy.date = normalizeEventTimeIso(copy.date, zone);
    } else {
      const ts = Date.parse(copy.date);
      if (!Number.isNaN(ts)) copy.date = new Date(ts).toISOString();
    }
  }

  return copy;
}

/**
 * Combines primary and secondary carrier events into a single deduplicated,
 * chronologically descending UTC timeline (within a 2-hour sliding deduplication window).
 */
export function mergeTrackingEvents(
  primaryEvents: TrackingEvent[],
  secondaryEvents: TrackingEvent[],
  options?: { primaryFallbackZone?: string; secondaryFallbackZone?: string }
): TrackingEvent[] {
  const all: TrackingEvent[] = [];

  for (const rawEv of primaryEvents) {
    const ev = normalizeTrackingEvent(rawEv, options?.primaryFallbackZone || '');
    if (!ev.status || !ev.stage) {
      const inferred = inferStatusAndStage(ev.description);
      ev.status = ev.status || inferred.status;
      ev.stage = ev.stage || inferred.stage;
    } else if (ev.status !== 'delivered' && isDeliveredDescription(ev.description)) {
      ev.status = 'delivered';
      ev.stage = 'delivery';
    }
    if (ev.carrierIndex === undefined) {
      ev.carrierIndex = 0;
    }
    all.push(ev);
  }

  for (const rawEv of secondaryEvents) {
    const ev = normalizeTrackingEvent(rawEv, options?.secondaryFallbackZone || '');
    if (ev.carrierIndex === undefined || ev.carrierIndex === 0) {
      ev.carrierIndex = 1;
    }
    if (!ev.status || !ev.stage) {
      const inferred = inferStatusAndStage(ev.description);
      ev.status = ev.status || inferred.status;
      ev.stage = ev.stage || inferred.stage;
    } else if (ev.status !== 'delivered' && isDeliveredDescription(ev.description)) {
      ev.status = 'delivered';
      ev.stage = 'delivery';
    }
    all.push(ev);
  }

  const sorted = sortEventsNewestFirst(all);
  const deduplicated: TrackingEvent[] = [];

  for (const ev of sorted) {
    if (deduplicated.length === 0) {
      deduplicated.push(ev);
      continue;
    }

    const prev = deduplicated[deduplicated.length - 1];
    const prevTs = prev.date ? Date.parse(prev.date) : NaN;
    const evTs = ev.date ? Date.parse(ev.date) : NaN;
    const timeDiff =
      !Number.isNaN(prevTs) && !Number.isNaN(evTs) ? Math.abs(prevTs - evTs) : Infinity;

    const isSameStatus = ev.status === prev.status && ev.stage === prev.stage;
    const isIdenticalText =
      (ev.description || '').trim().toLowerCase() ===
      (prev.description || '').trim().toLowerCase();
    const isBothDelivered = ev.status === 'delivered' && prev.status === 'delivered';

    if ((isIdenticalText || isSameStatus || isBothDelivered) && timeDiff < TWO_HOURS_MS) {
      continue;
    }

    deduplicated.push(ev);
  }

  return deduplicated;
}

export function deriveOverallStatus(events: TrackingEvent[]): CanonicalStatus {
  if (!events || events.length === 0) return 'pending';

  for (const ev of events) {
    if (ev.status === 'delivered' || isDeliveredDescription(ev.description)) {
      return 'delivered';
    }
  }

  const latest = events[0];
  if (
    latest.status === 'out_for_delivery' ||
    latest.status === 'failed_attempt' ||
    latest.status === 'exception'
  ) {
    return latest.status;
  }

  return latest.status || 'in_transit';
}

function resolveShipmentZone(parcel: Parcel, fallbackRef?: string): string {
  const byCarrierCountry = resolveCountryZone(parcel.carrier?.country);
  if (byCarrierCountry !== 'UTC') return byCarrierCountry;
  const byRef = resolveCountryZone(fallbackRef);
  if (byRef !== 'UTC') return byRef;
  return getCarrierZone(parcel.carrier?.slug);
}

/**
 * Merges a primary (international) and secondary (last-mile) parcel response into a unified
 * multi-carrier shipment (ported from Go `MergeShipments`).
 */
export function mergeShipments(
  primary: Parcel | null | undefined,
  secondary: Parcel | null | undefined,
  lang = 'es'
): Parcel | null {
  if (!primary && !secondary) return null;

  if (!primary && secondary) {
    const zone = resolveShipmentZone(secondary, secondary.destination?.code);
    const events = mergeTrackingEvents([], secondary.events || [], {
      secondaryFallbackZone: zone,
    });
    const status = deriveOverallStatus(events);
    return {
      ...secondary,
      events,
      status,
      statusText: secondary.statusText || getLocalizedStatusText(status, lang),
    };
  }

  if (primary && !secondary) {
    const zone = resolveShipmentZone(primary, primary.origin?.code);
    const events = mergeTrackingEvents(primary.events || [], [], {
      primaryFallbackZone: zone,
    });
    let status = deriveOverallStatus(events);
    if (primary.status === 'delivered') status = 'delivered';
    const deliveredEv = events.find((e) => e.status === 'delivered');
    const deliveredAt = primary.deliveredAt || deliveredEv?.date || null;
    const { progress, daysInTransit } = computeProgressAndDays(status, events, deliveredAt);
    return {
      ...primary,
      events,
      status,
      deliveredAt,
      progress: status === 'delivered' ? 100 : progress,
      daysInTransit,
      updatedAt: new Date().toISOString(),
    };
  }

  const prim = primary!;
  const sec = secondary!;

  const primaryZone = resolveShipmentZone(prim, prim.origin?.code);
  const secondaryZone = resolveShipmentZone(sec, sec.destination?.code);

  const mergedEvents = mergeTrackingEvents(prim.events || [], sec.events || [], {
    primaryFallbackZone: primaryZone,
    secondaryFallbackZone: secondaryZone,
  });

  const additionalCarriers: Carrier[] = [...(prim.additionalCarriers || [])];
  const pushUniqueCarrier = (c?: Carrier) => {
    if (!c?.slug) return;
    if (c.slug.toLowerCase() === prim.carrier.slug.toLowerCase()) return;
    if (!additionalCarriers.some((ac) => ac.slug.toLowerCase() === c.slug.toLowerCase())) {
      additionalCarriers.push(c);
    }
  };
  pushUniqueCarrier(sec.carrier);
  for (const ac of sec.additionalCarriers || []) {
    pushUniqueCarrier(ac);
  }

  const origin = prim.origin?.name ? prim.origin : sec.origin || prim.origin;
  const destination = prim.destination?.name
    ? prim.destination.code
      ? prim.destination
      : { ...prim.destination, code: sec.destination?.code || '' }
    : sec.destination || prim.destination;

  let status = deriveOverallStatus(mergedEvents);
  if (prim.status === 'delivered' || sec.status === 'delivered') {
    status = 'delivered';
  }

  const deliveredEv = mergedEvents.find((e) => e.status === 'delivered');
  const deliveredAt =
    deliveredEv?.date ||
    (status === 'delivered' ? sec.deliveredAt || prim.deliveredAt || null : null);

  const { progress, daysInTransit } = computeProgressAndDays(status, mergedEvents, deliveredAt);

  return {
    ...prim,
    ...(additionalCarriers.length > 0 ? { additionalCarriers } : {}),
    lastMileCarrier: prim.lastMileCarrier || sec.carrier,
    lastMileTrackingNumber: prim.lastMileTrackingNumber || sec.trackingNumber,
    origin,
    destination,
    events: mergedEvents,
    status,
    statusText:
      status === 'delivered'
        ? getLocalizedStatusText('delivered', lang)
        : sec.statusText || prim.statusText || getLocalizedStatusText(status, lang),
    deliveredAt,
    progress: status === 'delivered' ? 100 : progress,
    daysInTransit,
    updatedAt: new Date().toISOString(),
  };
}
