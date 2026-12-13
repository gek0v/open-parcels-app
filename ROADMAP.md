# Open Parcels Mobile (`open-parcels-app`) — Flagship Roadmap

> **Baseline Audited:** `open-parcels-app` (`v1.5.7`, `e7b80df`, `versionCode: 17`) vs. `open-parcels` Go Core (`main` @ `d0504a6`, post-`v1.0.2` through PR `#71`)
> **Status:** **Milestone 1 completed & verified** (`tsc`, `lint`, `190/190` tests green). Milestone 2 in progress.

---

## 🔍 Core Parity Audit Summary (`v1.5.7` vs. `open-parcels` `main`)

### ✅ Already Achieved in `v1.5.7`
- **All 11 Public No-API-Key Live Adapters (12 Slugs) Ported:**
  - `correos-spain`, `correosexpress` ([correosLive.ts](src/infrastructure/engine/correosLive.ts))
  - `inpost` / `inpost-es`, `inpost-it` ([inpostLive.ts](src/infrastructure/engine/inpostLive.ts))
  - `asm-gls-spain`, `seur` ([spainCouriersLive.ts](src/infrastructure/engine/spainCouriersLive.ts))
  - `ctt-express`, `mrw-spain`, `nacex-spain` ([spainCouriersExtendedLive.ts](src/infrastructure/engine/spainCouriersExtendedLive.ts))
  - `cainiao`, `yunexpress` ([crossBorderLive.ts](src/infrastructure/engine/crossBorderLive.ts))
- **InPost `#70` (`2faeace`) Parity:**
  - `enrichInPostParcelWithShipX` in [inpostLive.ts](src/infrastructure/engine/inpostLive.ts) already implements 10-minute time-proximity hub enrichment and regional/stage fallback (`origin`/`destination`).
  - `LocalTrackingEngine.track()` already retries fallback candidate carriers on `POSTAL_CODE_REQUIRED` or `SHIPMENT_NOT_FOUND`.
- **54-Carrier Detection Catalog & Checksums:** UPU S10 (Mod 11), UPS 1Z (Mod 10), IATA AWB (Mod 7), ISO 6346, dynamic postal-code gating, and E2E-verified UI flows.

### ⚠️ Remaining Gaps Identified Against `open-parcels` PRs `#62–#71`
1. **WAF & Schema-Break Canonical Resilience (Core `#62` / `#69`):**
   - `TrackingErrorCode` in [errors.ts](src/infrastructure/engine/errors.ts) lacks `CARRIER_BLOCKED` and `SCRAPER_SCHEMA_CHANGED`.
   - `correosLive.ts` and `spainCouriersLive.ts` (GLS Spain, SEUR, Correos España, Correos Express), plus `inpostLive.ts`, use direct `fetch()` / `res.json()` calls rather than unified WAF detection (`isWafOrAntiBot`) + JSON schema validation (`hasAnyJSONKey` checks) + explicit `429` (`CARRIER_RATE_LIMITED`) handling.
2. **Timezone Normalization & Multi-Carrier Event Merger (Core `#67` / `#69`):**
   - Core Go (`pkg/carriers/timezone.go` and `pkg/engine/merger.go`) resolves IANA timezones per location/carrier/country (e.g., `Asia/Shanghai` for Cainiao/YunExpress, `Europe/Madrid` for Spanish couriers) without double-shifting and fuses multi-leg timelines with 2-hour sliding-window deduplication.
   - `open-parcels-app` currently parses dates via `parseSpanishDateToIso` / `parseFlexibleDateToIso` without carrier/location timezone offset normalization or a shared `mergeTrackingEvents()` utility.
3. **Smart Status TTL Cache (`forceRefresh`) (Core `#63` / `#69`):**
   - Core Go (`pkg/engine/cache.go`) caches active parcels for `10m` (`DefaultTTLActive`) and terminal parcels (`delivered`/`expired`) for `24h` (`DefaultTTLDelivered`), honoring `force_refresh`.
   - `TrackRequestParams.forceRefresh` and `Parcel.fromCache` exist in `open-parcels-app`, but `LocalTrackingEngine` always hits network with `fromCache: false`.
4. **Structured Capabilities Contract (`GET /api/v1/capabilities`, Core `#71`):**
   - Core Go exposes `/api/v1/capabilities?query=...` returning `CarrierCapabilityItem[]` (`mode`: `'live_api' | 'public_scraper' | 'catalog'`, `is_live_adapter`, `requires_postal_code`, `requires_auth`, `supports_proof_of_delivery`, `supports_live_api`, `supports_web_scraping`).
   - `open-parcels-app` models `CarrierCapabilities` in [carrier.ts](src/domain/models/carrier.ts), but `ITrackingEngine` / `LocalTrackingEngine` lacks a `getCapabilities(query?)` method and `CarrierCapabilityItem` contract (and `CarrierSelectorModal` does not filter or badge by `live_api` / `public_scraper` / `enterprise_auth` / `catalog`).
5. **Enterprise & Catalog-Only Carriers:**
   - `ups`, `dhl-express`, `dhl-parcel`, and `fedex` require B2B OAuth2/API credentials (`UPS_CLIENT_ID`/`SECRET`, `DHL_API_KEY`, `FEDEX_CLIENT_ID`/`SECRET`).
   - Remaining catalog entries (`tipsa`, `zeleris`, `ontime`, `paack`, `usps`, `royalmail`, `colissimo`, `postnl`, etc.) remain heuristic/catalog-only upstream as well.
6. **Showcase & Documentation Drift (`README.md`):**
   - `README.md` is still Spanish-only, references legacy `v1.0.2`, `AsyncStorage (v1)`, deleted `RestTrackingEngine.ts`, and `App.tsx`, and lacks visual dark/light screenshots and a direct APK release download badge/CTA.

---

## ✅ Milestone 1 — Core `v1.1.0` Parity (`v1.6.0`) [COMPLETED]

**Outcome Achieved:** Full behavioral and contract parity between `LocalTrackingEngine` and `open-parcels` core for all public adapters, WAF/schema error taxonomy, timezone normalization, 2h deduplicating merger, smart TTL cache, and `/api/v1/capabilities`.

1. **Scraper Resilience & Canonical Error Parity (`#62`):** ✅ Implemented `CARRIER_BLOCKED` & `SCRAPER_SCHEMA_CHANGED` in [errors.ts](src/infrastructure/engine/errors.ts) and unified WAF/schema validation across [liveShared.ts](src/infrastructure/engine/liveShared.ts), [correosLive.ts](src/infrastructure/engine/correosLive.ts), [spainCouriersLive.ts](src/infrastructure/engine/spainCouriersLive.ts), [inpostLive.ts](src/infrastructure/engine/inpostLive.ts), [crossBorderLive.ts](src/infrastructure/engine/crossBorderLive.ts), and [spainCouriersExtendedLive.ts](src/infrastructure/engine/spainCouriersExtendedLive.ts).
2. **Timezone Normalization & Multi-Carrier Event Merger (`#67`):** ✅ Ported [timezone.ts](src/infrastructure/engine/timezone.ts) and [merger.ts](src/infrastructure/engine/merger.ts) with 2-hour sliding-window deduplication and wired them into [crossBorderLive.ts](src/infrastructure/engine/crossBorderLive.ts).
3. **Smart Status TTL Cache (`#63`):** ✅ Implemented [cache.ts](src/infrastructure/engine/cache.ts) (`10m` active, `24h` delivered/expired) integrated into [LocalTrackingEngine.ts](src/infrastructure/engine/LocalTrackingEngine.ts) honoring `forceRefresh` and setting `fromCache`.
4. **Capabilities API Contract Parity (`#71`):** ✅ Implemented [capabilities.ts](src/infrastructure/engine/capabilities.ts) + `getCapabilities(query?)` on [ITrackingEngine.ts](src/infrastructure/engine/ITrackingEngine.ts), [LocalTrackingEngine.ts](src/infrastructure/engine/LocalTrackingEngine.ts), and [NativeGoTrackingEngine.ts](src/infrastructure/engine/NativeGoTrackingEngine.ts), and surfaced capability badges in [CarrierSelectorModal.tsx](src/presentation/components/common/CarrierSelectorModal.tsx).
5. **Quality Gate:** ✅ Added [tests/coreParityV11.test.ts](tests/coreParityV11.test.ts); passed `tsc --noEmit` (0), `expo lint` (0), and `bun test` (**190/190 pass, 1090 assertions**).

---

## 🎯 Milestone 2 — English Showcase & Visual Demos (`README.md`) `[COMPLETED]`

**Outcome Achieved:** Microck-inspired flagship GitHub presentation anchored in English (`README.md`) + synchronized Spanish mirror (`README.es.md`) with verified dark/light mobile screenshots and one-tap APK installability.

1. **English-First `README.md` + `README.es.md`:**
   - ✅ Rewrote [README.md](README.md) in clean, concise English covering badges, direct **Download Latest APK** CTA (`releases/latest`), Local-First architecture, 11 live public adapters (12 slugs) + 54-carrier catalog, multi-carrier fusion, SQLite persistence, and updated project tree (`src/app/`, `timezone.ts`, `merger.ts`, `cache.ts`, `capabilities.ts`).
   - ✅ Preserved synchronized Spanish documentation in [README.es.md](README.es.md) with language switcher links at the top of both files.
   - ✅ Refreshed [ARCHITECTURE.md](ARCHITECTURE.md) and [PRODUCT.md](PRODUCT.md) version/stack metadata (`Expo SDK 58`, `expo-sqlite`, Phases 2–5 completed).
2. **Visual Demos (`docs/assets/`):**
   - ✅ Captured real Expo Web mobile (`412×892`) screenshots in both **Light (`acidCyber`)** and **Dark (`tokyoCyberpunk`)** themes (`dashboard-light.png`, `dashboard-dark.png`, `detail-light.png`, `detail-dark.png`, `detector-light.png`, `catalog-dark.png`) and embedded side-by-side comparison tables in `README.md` and `README.es.md`.

---

## 🎯 Milestone 3 — Continuous Release Pipeline & UX Expansion

**Target Outcome:** Reproducible APK builds, cleaner repo hygiene, and progressive carrier/UX expansion.

1. **Release Automation & Repo Hygiene:**
   - Add an automated GitHub Actions release workflow (or documented script) so APK artifacts are attached reproducibly on version tags instead of accumulating untracked/historical `.apk` files in the working tree root.
   - Review Expo EAS / Gradle signing and changelog generation conventions.
2. **Optional Enterprise Auth Settings & Next Carriers:**
   - Optional local-only encrypted credential screen (`expo-secure-store`) so power users can bring their own **UPS**, **DHL**, and **FedEx** OAuth2/API keys locally.
   - Explore public web/API endpoints for remaining high-demand regional carriers (`paack`, `zeleris`, `ontime`, `tipsa`, `postnl`, `royalmail`) as community/core adapters mature.
