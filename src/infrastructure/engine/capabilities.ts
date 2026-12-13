import {
  CapabilitiesResponse,
  Carrier,
  CarrierCapabilityItem,
  CarrierCapabilityMode,
} from '../../domain/models/carrier';

/**
 * Maps a Carrier catalog entry into the canonical `/api/v1/capabilities` representation
 * defined by open-parcels Go core (`pkg/server/handlers.go`).
 */
export function toCarrierCapabilityItem(carrier: Carrier): CarrierCapabilityItem {
  const caps = carrier.capabilities || {};
  const supportsLiveApi = Boolean(caps.supportsLiveApi);
  const supportsWebScraping = Boolean(caps.supportsWebScraping);
  const isLiveAdapter = Boolean(carrier.hasLiveTracking);

  let mode: CarrierCapabilityMode = 'catalog';
  if (supportsLiveApi) {
    mode = 'live_api';
  } else if (supportsWebScraping) {
    mode = 'public_scraper';
  } else if (isLiveAdapter) {
    mode = 'live_api';
  }

  const rawNumberPlaceholder = '{number}';
  const trackingUrl = carrier.trackingUrl
    ? carrier.trackingUrl.replace(/%s/g, rawNumberPlaceholder)
    : undefined;

  return {
    slug: carrier.slug,
    name: carrier.name,
    ...(carrier.country ? { country: carrier.country } : {}),
    ...(carrier.countryName ? { countryName: carrier.countryName } : {}),
    ...(carrier.type ? { type: carrier.type } : {}),
    ...(carrier.website ? { website: carrier.website } : {}),
    ...(trackingUrl ? { trackingUrl } : {}),
    mode,
    status: mode,
    isLiveAdapter,
    requiresPostalCode: Boolean(carrier.requiresPostalCode ?? caps.requiresPostalCode),
    requiresAuth: Boolean(carrier.requiresAuth ?? caps.requiresAuth),
    supportsProofOfDelivery: Boolean(caps.supportsProofOfDelivery),
    supportsLiveApi,
    supportsWebScraping,
  };
}

/**
 * Returns deduplicated, query-filtered, alphabetically sorted carrier capabilities
 * mirroring `GET /api/v1/capabilities?query=...`.
 */
export function queryCarrierCapabilities(
  carriers: Carrier[],
  query?: string
): CapabilitiesResponse {
  const q = (query || '').trim().toLowerCase();
  const seen = new Set<string>();
  const items: CarrierCapabilityItem[] = [];

  for (const c of carriers) {
    if (!c?.slug || seen.has(c.slug)) continue;
    seen.add(c.slug);

    if (q) {
      const match =
        c.slug.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        (c.country || '').toLowerCase().includes(q) ||
        (c.countryName || '').toLowerCase().includes(q) ||
        (c.type || '').toLowerCase().includes(q);
      if (!match) continue;
    }

    items.push(toCarrierCapabilityItem(c));
  }

  items.sort((a, b) => a.name.localeCompare(b.name));

  return {
    total: items.length,
    carriers: items,
  };
}
