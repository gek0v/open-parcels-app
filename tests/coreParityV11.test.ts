import { afterEach, describe, expect, it } from 'bun:test';
import { findCarrierBySlug } from '../src/domain/validators/detection';
import {
  DEFAULT_TTL_ACTIVE_MS,
  DEFAULT_TTL_DELIVERED_MS,
  getSmartTtlMs,
  TrackingResultCache,
} from '../src/infrastructure/engine/cache';
import { queryCarrierCapabilities } from '../src/infrastructure/engine/capabilities';
import { fetchCorreosExpressLive, fetchCorreosSpainLive } from '../src/infrastructure/engine/correosLive';
import {
  isCarrierBlockedError,
  isScraperSchemaChangedError,
  TrackingEngineError,
} from '../src/infrastructure/engine/errors';
import { fetchInPostLive } from '../src/infrastructure/engine/inpostLive';
import { LocalTrackingEngine } from '../src/infrastructure/engine/LocalTrackingEngine';
import { mergeShipments, mergeTrackingEvents } from '../src/infrastructure/engine/merger';
import { fetchGLSSpainLive, fetchSEURLive } from '../src/infrastructure/engine/spainCouriersLive';
import {
  getCarrierZone,
  normalizeEventTimeIso,
  parseLocalTimeToUtcIso,
  resolveCountryZone,
} from '../src/infrastructure/engine/timezone';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('Milestone 1 (Core v1.1.0 Parity): WAF & Schema-Break Canonical Resilience', () => {
  it('throws CARRIER_BLOCKED on Cloudflare/Akamai WAF responses across live adapters', async () => {
    globalThis.fetch = (async () =>
      new Response('<html><title>Attention Required! | Cloudflare</title></html>', {
        status: 403,
        headers: { 'cf-mitigated': 'challenge' },
      })) as unknown as typeof fetch;

    try {
      await fetchCorreosSpainLive('PQ4F6P0703418520134120K', findCarrierBySlug('correos-spain'));
      throw new Error('Expected failure');
    } catch (err) {
      expect(isCarrierBlockedError(err)).toBe(true);
      expect((err as TrackingEngineError).code).toBe('CARRIER_BLOCKED');
      expect((err as TrackingEngineError).httpStatus).toBe(403);
    }

    await expect(
      fetchSEURLive('SEUR123456', '28001', findCarrierBySlug('seur'))
    ).rejects.toMatchObject({ code: 'CARRIER_BLOCKED', httpStatus: 403 });

    await expect(
      fetchInPostLive('75616714', '47140', findCarrierBySlug('inpost'))
    ).rejects.toMatchObject({ code: 'CARRIER_BLOCKED', httpStatus: 403 });
  });

  it('throws CARRIER_RATE_LIMITED on HTTP 429', async () => {
    globalThis.fetch = (async () => new Response('Too many requests', { status: 429 })) as any;

    await expect(
      fetchGLSSpainLive('GLS123456', '28001', findCarrierBySlug('asm-gls-spain'))
    ).rejects.toMatchObject({ code: 'CARRIER_RATE_LIMITED', httpStatus: 429 });
  });

  it('throws SCRAPER_SCHEMA_CHANGED when endpoints return HTML or unexpected JSON shapes', async () => {
    globalThis.fetch = (async () =>
      new Response('<html><body>Maintenance</body></html>', { status: 200 })) as any;

    try {
      await fetchCorreosExpressLive('CEX123456', findCarrierBySlug('correosexpress'));
      throw new Error('Expected schema failure');
    } catch (err) {
      expect(isScraperSchemaChangedError(err)).toBe(true);
      expect((err as TrackingEngineError).code).toBe('SCRAPER_SCHEMA_CHANGED');
      expect((err as TrackingEngineError).httpStatus).toBe(502);
    }

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ unexpectedField: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as any;

    await expect(
      fetchCorreosSpainLive('PQ4F6P0703418520134120K', findCarrierBySlug('correos-spain'))
    ).rejects.toMatchObject({ code: 'SCRAPER_SCHEMA_CHANGED', httpStatus: 502 });

    await expect(
      fetchGLSSpainLive('GLS123456', '28001', findCarrierBySlug('asm-gls-spain'))
    ).rejects.toMatchObject({ code: 'SCRAPER_SCHEMA_CHANGED', httpStatus: 502 });

    globalThis.fetch = (async () =>
      new Response('<!doctype html><html><body>Unexpected template</body></html>', {
        status: 200,
      })) as any;

    await expect(
      fetchInPostLive('75616714', '47140', findCarrierBySlug('inpost'))
    ).rejects.toMatchObject({ code: 'SCRAPER_SCHEMA_CHANGED', httpStatus: 502 });
  });
});

describe('Milestone 1: Timezone Normalization & Multi-Carrier Event Merger', () => {
  it('resolves carrier/country timezones and converts naive local times to UTC without double-shifting', () => {
    expect(getCarrierZone('cainiao')).toBe('Asia/Shanghai');
    expect(getCarrierZone('correosexpress')).toBe('Europe/Madrid');
    expect(resolveCountryZone('ES')).toBe('Europe/Madrid');
    expect(resolveCountryZone('CN')).toBe('Asia/Shanghai');

    // China CST (UTC+8) naive -> UTC
    expect(parseLocalTimeToUtcIso('2026-11-20 14:30:00', 'Asia/Shanghai')).toBe(
      '2026-11-20T06:30:00.000Z'
    );

    // Explicit timezone preserved without double-shifting
    expect(parseLocalTimeToUtcIso('2026-11-20T14:30:00+08:00', 'Asia/Shanghai')).toBe(
      '2026-11-20T06:30:00.000Z'
    );

    // Spain CET (winter UTC+1) vs CEST (summer UTC+2)
    expect(parseLocalTimeToUtcIso('20/11/2026 14:30:00', 'Europe/Madrid')).toBe(
      '2026-11-20T13:30:00.000Z'
    );
    expect(parseLocalTimeToUtcIso('20/07/2026 14:30:00', 'Europe/Madrid')).toBe(
      '2026-07-20T12:30:00.000Z'
    );

    expect(normalizeEventTimeIso('2026-11-20T10:00:00.000Z', 'Asia/Shanghai')).toBe(
      '2026-11-20T02:00:00.000Z'
    );
  });

  it('merges cross-border and last-mile timelines with 2h sliding-window deduplication', () => {
    const merged = mergeTrackingEvents(
      [
        {
          id: 'cn-1',
          date: '2026-11-20 08:00:00',
          rawDate: '2026-11-20 08:00:00',
          status: 'in_transit',
          stage: 'transit',
          description: 'Departed from sorting center',
          location: 'Shenzhen, China',
          carrierSlug: 'cainiao',
          carrierName: 'Cainiao Global',
        },
        {
          id: 'cn-delivered',
          date: '2026-11-23 11:00:00',
          rawDate: '2026-11-23 11:00:00',
          status: 'delivered',
          stage: 'delivery',
          description: 'Delivered',
          location: 'Madrid, Spain',
          carrierSlug: 'cainiao',
          carrierName: 'Cainiao Global',
        },
      ],
      [
        {
          id: 'cex-delivered',
          date: '2026-11-23 10:30:00',
          rawDate: '2026-11-23 10:30:00',
          status: 'delivered',
          stage: 'delivery',
          description: 'Entregado al destinatario',
          location: 'Madrid, España',
          carrierSlug: 'correosexpress',
          carrierName: 'Correos Express',
        },
      ]
    );

    // The two delivered events within 30 mins in Europe/Madrid deduplicate into one
    expect(merged).toHaveLength(2);
    expect(merged[0].status).toBe('delivered');
    expect(merged[1].date).toBe('2026-11-20T00:00:00.000Z');
  });

  it('mergeShipments combines primary & last-mile shipments coherently', () => {
    const cainiao = findCarrierBySlug('cainiao');
    const cex = findCarrierBySlug('correosexpress');
    const merged = mergeShipments(
      {
        id: 'p1',
        trackingNumber: 'LP123',
        carrier: cainiao,
        status: 'in_transit',
        statusText: 'En tránsito',
        progress: 50,
        origin: { code: 'CN', name: 'China' },
        daysInTransit: 2,
        fromCache: false,
        isLiveData: true,
        events: [
          {
            id: 'e1',
            date: '2026-11-20T02:00:00.000Z',
            rawDate: '2026-11-20T02:00:00.000Z',
            status: 'in_transit',
            stage: 'transit',
            description: 'Departed China',
            carrierSlug: 'cainiao',
            carrierName: 'Cainiao Global',
          },
        ],
        updatedAt: '2026-11-20T02:00:00.000Z',
        createdAt: '2026-11-20T02:00:00.000Z',
        isArchived: false,
      },
      {
        id: 'p2',
        trackingNumber: '323999',
        carrier: cex,
        status: 'delivered',
        statusText: 'Entregado',
        progress: 100,
        destination: { code: 'ES', name: 'Madrid, España' },
        deliveredAt: '2026-11-22T11:00:00.000Z',
        daysInTransit: 2,
        fromCache: false,
        isLiveData: true,
        events: [
          {
            id: 'e2',
            date: '2026-11-22T11:00:00.000Z',
            rawDate: '2026-11-22T11:00:00.000Z',
            status: 'delivered',
            stage: 'delivery',
            description: 'Entregado',
            carrierSlug: 'correosexpress',
            carrierName: 'Correos Express',
          },
        ],
        updatedAt: '2026-11-22T11:00:00.000Z',
        createdAt: '2026-11-22T11:00:00.000Z',
        isArchived: false,
      },
      'es'
    );

    expect(merged).not.toBeNull();
    expect(merged!.status).toBe('delivered');
    expect(merged!.progress).toBe(100);
    expect(merged!.additionalCarriers?.some((c) => c.slug === 'correosexpress')).toBe(true);
    expect(merged!.destination?.code).toBe('ES');
    expect(merged!.events).toHaveLength(2);
  });
});

describe('Milestone 1: Smart Status TTL Cache & Capabilities API Parity', () => {
  it('computes SmartTTL bounds (10m active / 24h delivered) and serves cached hits until forceRefresh', async () => {
    expect(getSmartTtlMs('delivered')).toBe(DEFAULT_TTL_DELIVERED_MS);
    expect(getSmartTtlMs('expired')).toBe(DEFAULT_TTL_DELIVERED_MS);
    expect(getSmartTtlMs('in_transit')).toBe(DEFAULT_TTL_ACTIVE_MS);
    expect(getSmartTtlMs('out_for_delivery')).toBe(DEFAULT_TTL_ACTIVE_MS);

    let fetchCount = 0;
    globalThis.fetch = (async () => {
      fetchCount += 1;
      return new Response(
        JSON.stringify({
          shipment: {
            shipmentCode: 'PQ4F6P0703418520134120K',
            status: 'TRANSITO',
            statusDescription: `En tránsito #${fetchCount}`,
            events: [
              {
                eventDate: '12/11/2026 10:00:00',
                status: 'TRANSITO',
                description: 'En tránsito',
                location: 'Madrid',
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as unknown as typeof fetch;

    const engine = new LocalTrackingEngine();
    const first = await engine.track({
      trackingNumber: 'PQ4F6P0703418520134120K',
      carrierHint: 'correos-spain',
      allowSimulated: false,
    });
    expect(first.fromCache).toBe(false);
    expect(fetchCount).toBe(1);

    const second = await engine.track({
      trackingNumber: 'PQ4F6P0703418520134120K',
      carrierHint: 'correos-spain',
      allowSimulated: false,
    });
    expect(second.fromCache).toBe(true);
    expect(fetchCount).toBe(1);

    const forced = await engine.track({
      trackingNumber: 'PQ4F6P0703418520134120K',
      carrierHint: 'correos-spain',
      allowSimulated: false,
      forceRefresh: true,
    });
    expect(forced.fromCache).toBe(false);
    expect(fetchCount).toBe(2);

    const cache = new TrackingResultCache();
    cache.set('k', first, 1000);
    expect(cache.get('k', 1000 + DEFAULT_TTL_ACTIVE_MS - 1)?.fromCache).toBe(true);
    expect(cache.get('k', 1000 + DEFAULT_TTL_ACTIVE_MS)).toBeNull();
  });

  it('exposes /api/v1/capabilities-compatible metadata via getCapabilities(query?)', async () => {
    const engine = new LocalTrackingEngine();
    const allCaps = await engine.getCapabilities();
    expect(allCaps.total).toBeGreaterThanOrEqual(50);
    expect(allCaps.total).toBe(allCaps.carriers.length);

    const correos = allCaps.carriers.find((c) => c.slug === 'correos-spain');
    expect(correos).toBeDefined();
    expect(correos?.isLiveAdapter).toBe(true);
    expect(correos?.mode).toBe('live_api');
    expect(correos?.trackingUrl).toContain('{number}');

    const inpost = allCaps.carriers.find((c) => c.slug === 'inpost');
    expect(inpost).toBeDefined();
    expect(inpost?.isLiveAdapter).toBe(true);
    expect(inpost?.requiresPostalCode).toBe(true);
    expect(inpost?.mode).toBe('public_scraper');

    const ups = allCaps.carriers.find((c) => c.slug === 'ups');
    expect(ups).toBeDefined();
    expect(ups?.isLiveAdapter).toBe(false);
    expect(ups?.requiresAuth).toBe(true);
    expect(ups?.mode).toBe('catalog');

    const filtered = await engine.getCapabilities('inpost');
    expect(filtered.total).toBeGreaterThanOrEqual(2);
    expect(filtered.carriers.every((c) => c.name.toLowerCase().includes('inpost') || c.slug.includes('inpost'))).toBe(true);

    const direct = queryCarrierCapabilities([findCarrierBySlug('seur')]);
    expect(direct.carriers[0].slug).toBe('seur');
  });
});
