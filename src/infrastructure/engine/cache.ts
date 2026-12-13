import { Parcel, TrackRequestParams } from '../../domain/models/parcel';
import { CanonicalStatus } from '../../domain/models/status';

/** Cache lifetime for delivered or terminal parcels (24h). */
export const DEFAULT_TTL_DELIVERED_MS = 24 * 60 * 60 * 1000;

/** Cache lifetime for active in-transit parcels (10m). */
export const DEFAULT_TTL_ACTIVE_MS = 10 * 60 * 1000;

/**
 * Derives the smart TTL in milliseconds based on canonical shipment status
 * (matches open-parcels Go `engine.SmartTTL`).
 */
export function getSmartTtlMs(status: CanonicalStatus): number {
  if (status === 'delivered' || status === 'expired') {
    return DEFAULT_TTL_DELIVERED_MS;
  }
  return DEFAULT_TTL_ACTIVE_MS;
}

export function buildTrackCacheKey(
  trackingNumber: string,
  carrierSlug: string,
  params?: Pick<TrackRequestParams, 'postalCode' | 'destinationCountry' | 'lang'>
): string {
  const num = (trackingNumber || '').trim().toUpperCase();
  const slug = (carrierSlug || '').trim().toLowerCase();
  const cp = (params?.postalCode || '').trim().toUpperCase();
  const country = (params?.destinationCountry || '').trim().toUpperCase();
  const lang = (params?.lang || 'es').trim().toLowerCase();
  return `${num}|${slug}|${cp}|${country}|${lang}`;
}

interface CacheEntry {
  parcel: Parcel;
  cachedAt: number;
  ttlMs: number;
}

export class TrackingResultCache {
  private readonly entries = new Map<string, CacheEntry>();

  get(key: string, now = Date.now()): Parcel | null {
    const entry = this.entries.get(key);
    if (!entry) return null;

    if (now - entry.cachedAt >= entry.ttlMs) {
      this.entries.delete(key);
      return null;
    }

    return {
      ...entry.parcel,
      fromCache: true,
    };
  }

  set(key: string, parcel: Parcel, now = Date.now()): void {
    if (!parcel.isLiveData) return;
    this.entries.set(key, {
      parcel: { ...parcel, fromCache: false },
      cachedAt: now,
      ttlMs: getSmartTtlMs(parcel.status),
    });
  }

  clear(): void {
    this.entries.clear();
  }

  get size(): number {
    return this.entries.size;
  }
}
