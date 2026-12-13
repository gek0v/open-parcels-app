<div align="center">

<img src="assets/icon.png" alt="Open Parcels Logo" width="96" height="96" />

# Open Parcels Mobile

**Local-First, Neo-Brutalist Parcel Tracker for Android & iOS — powered by an embedded Open Parcels Core (`v1.1.0` parity)**

[Download Latest APK](https://github.com/gek0v/open-parcels-app/releases/latest) · [Core Engine (`open-parcels`)](https://github.com/gek0v/open-parcels) · [Technical Architecture](ARCHITECTURE.md) · [Roadmap](ROADMAP.md)

**English** | [Español](README.es.md)

![Platform](https://img.shields.io/badge/Platform-Android%20%7C%20iOS%20%7C%20Web-0F172A?style=flat-square)
![Expo SDK](https://img.shields.io/badge/Expo%20SDK-58%20(RN%200.88)-0284C7?style=flat-square)
![Architecture](https://img.shields.io/badge/Tracking-100%25%20Local--First-10B981?style=flat-square)
![Core Parity](https://img.shields.io/badge/Core%20Parity-Open%20Parcels%20v1.1.0-F59E0B?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-8B5CF6?style=flat-square)

</div>

---

## Why Open Parcels?

Most parcel tracking apps lock your shipment history behind third-party accounts, telemetry, paywalls, and ad trackers. **Open Parcels Mobile** runs **100% on your device**:

- **Zero Backend Required:** Direct on-device tracking through `LocalTrackingEngine` (and optional `NativeGoTrackingEngine` bridge) — no central server storing your addresses or tracking numbers.
- **54-Carrier Catalog & Smart Auto-Detection:** Regex, prefix, length, and checksum validation (including UPS `1Z`, Correos, InPost, Cainiao, DHL, FedEx, and 45+ more) with real-time match scoring.
- **11 Live Carriers Out of the Box (No API Key Required):** Direct adapters for Spanish & cross-border logistics with multi-carrier last-mile chaining (`Cainiao` / `YunExpress` → local Spanish couriers).
- **Resilient Core (`v1.1.0` Parity):** Typed error taxonomy (`CARRIER_BLOCKED`, `SCRAPER_SCHEMA_CHANGED`, `CARRIER_RATE_LIMITED`), UTC timezone normalization (`timezone.ts`), 2-hour sliding-window cross-carrier deduplication (`merger.ts`), smart TTL caching (`10m` active / `24h` delivered), and live capability introspection (`getCapabilities`).
- **Tactile Neo-Brutalist UI:** Crisp 2px borders, hard offset shadows, Bento analytics KPIs, 3 switchable card styles (**Bento**, **Industrial**, **Retro OS**), and **4 Light & Dark themes** (`Acid Cyber`, `Nordic Clean`, `Tokyo Cyberpunk`, `Warm Parchment`).

---

## Visual Showcase

### Dashboard & Multi-Carrier Shipment Detail (Light vs. Dark)

| Dashboard — Light (`Acid Cyber`) | Dashboard — Dark (`Tokyo Cyberpunk`) |
| :---: | :---: |
| <img src="docs/assets/dashboard-light.png" alt="Open Parcels Dashboard Light Mode" width="320" /> | <img src="docs/assets/dashboard-dark.png" alt="Open Parcels Dashboard Dark Mode" width="320" /> |
| **Multi-Carrier Detail — Light** | **Multi-Carrier Detail — Dark** |
| <img src="docs/assets/detail-light.png" alt="Open Parcels Multi-Carrier Detail Light Mode" width="320" /> | <img src="docs/assets/detail-dark.png" alt="Open Parcels Multi-Carrier Detail Dark Mode" width="320" /> |

### Instant Carrier Auto-Detection & 54-Courier Capability Catalog

| Smart Code Detector (`96% Match + Live`) | Capability Badges (`LIVE API` / `SCRAPER` / `API KEY`) |
| :---: | :---: |
| <img src="docs/assets/detector-light.png" alt="Smart Carrier Auto-Detection Light Mode" width="320" /> | <img src="docs/assets/catalog-dark.png" alt="Courier Catalog With Capability Badges" width="320" /> |

---

## Live Carrier Coverage (`11 Operators / 12 Slugs`)

Every courier in `CarrierSelectorModal` surfaces its real runtime capability via `ITrackingEngine.getCapabilities(query?)`:

| Carrier | Slug | Capability Mode | Notes |
| :--- | :--- | :--- | :--- |
| **Correos España** | `correos-spain` | `LIVE API` | Direct public JSON tracking API |
| **Correos Express** | `correosexpress` | `LIVE API` | Direct JSON tracking + last-mile handoff |
| **InPost / Mondial Relay** | `inpost`, `inpost-es` | `WEB SCRAPER` | Requires destination postal code (`C.P.`) |
| **InPost Italia** | `inpost-it` | `LIVE API` | Direct Italian parcel JSON endpoint |
| **GLS Spain / ASM** | `asm-gls-spain` | `WEB SCRAPER` | Requires destination postal code (`C.P.`) |
| **SEUR** | `seur` | `WEB SCRAPER` | Requires destination postal code (`C.P.`) |
| **Cainiao Global** | `cainiao` | `LIVE API` + `SCRAPER` | Auto-chains international leg with Spanish last-mile carrier |
| **YunExpress** | `yunexpress` | `LIVE API` + `SCRAPER` | JSON + HTML fallback + last-mile resolution |
| **CTT Express** | `ctt-express` | `LIVE API` + `SCRAPER` | JSON endpoint + HTML fallback |
| **MRW Spain** | `mrw-spain` | `LIVE API` + `SCRAPER` | Public tracking lookup + HTML fallback |
| **Nacex** | `nacex-spain` | `LIVE API` + `SCRAPER` | Public detail endpoint + HTML fallback |
| **UPS, DHL, FedEx** | `ups`, `dhl-*`, `fedex` | `API KEY` | Detection & browser link out-of-the-box; OAuth credentials required for live API |
| **35+ Additional Carriers** | `tipsa`, `zeleris`, `royal-mail`, etc. | `CATALOG ONLY` | Regex/prefix detection + direct official carrier tracking link |

---

## Architecture & Tech Stack

```text
open-parcels-app/
├── src/
│   ├── app/                        # Expo Router screens (_layout, index, new-parcel, parcel/[id], +error, +not-found)
│   ├── domain/
│   │   ├── entities/               # Parcel entity factories & canonical event ordering (getLatestEvent)
│   │   ├── models/                 # Parcel, TrackingEvent, CanonicalStatus, Carrier & Capabilities contracts
│   │   └── validators/             # 54-carrier catalog, checksums, postal code rules & confidence scoring
│   ├── infrastructure/
│   │   ├── engine/
│   │   │   ├── ITrackingEngine.ts  # Engine interface (track, detect, getCapabilities, clearCache)
│   │   │   ├── LocalTrackingEngine.ts
│   │   │   ├── NativeGoTrackingEngine.ts
│   │   │   ├── errors.ts           # Typed errors: CARRIER_BLOCKED (403), SCRAPER_SCHEMA_CHANGED, RATE_LIMITED
│   │   │   ├── timezone.ts         # ISO country/carrier timezone normalization -> canonical UTC ISO-8601
│   │   │   ├── merger.ts           # 2h sliding-window deduplication & multi-carrier shipment merging
│   │   │   ├── cache.ts            # Smart TTL cache (10m active / 24h delivered) + forceRefresh support
│   │   │   ├── capabilities.ts     # Runtime capability classification & filtering
│   │   │   ├── liveShared.ts       # 10s AbortController timeout, WAF/anti-bot detection, HTML/JSON helpers
│   │   │   ├── correosLive.ts      # Correos España & Correos Express live adapters
│   │   │   ├── inpostLive.ts       # InPost ES / Mondial Relay / InPost IT live adapters
│   │   │   ├── spainCouriersLive.ts         # GLS Spain & SEUR live adapters
│   │   │   ├── crossBorderLive.ts           # Cainiao Global & YunExpress live adapters
│   │   │   └── spainCouriersExtendedLive.ts # CTT Express, MRW & Nacex live adapters
│   │   ├── i18n/                   # English & Spanish localization
│   │   ├── notifications/          # Local push notifications on status transitions
│   │   ├── services/               # Background sync, JSON backup/restore & GitHub APK self-updater
│   │   └── storage/sqlite/         # expo-sqlite persistence (with AsyncStorage web fallback)
│   └── presentation/
│       ├── components/             # BentoStatsWidget, ParcelCard styles, CarrierSelectorModal, JourneyFlow
│       ├── screens/                # DashboardScreen, NewParcelScreen, ParcelDetailScreen
│       └── theme/                  # 4 Neo-Brutalist palettes (Light & Dark) + spacing/radius tokens
└── tests/                          # 17 unit & integration test suites executed via bun test
```

---

## Install & Run

### Option 1 — Install Android APK (Recommended)

Download the signed release directly from [**GitHub Releases (Latest)**](https://github.com/gek0v/open-parcels-app/releases/latest). Open Parcels also includes an **in-app self-updater** (`UPDATE` button in the header) that checks GitHub Releases for newer builds.

### Option 2 — Local Development

**Requirements:** [Bun](https://bun.sh) (recommended) or Node 20+, and Android SDK / Xcode for native builds.

```bash
# 1. Install dependencies
bun install

# 2. Run typecheck, linter, and full test suite
bun run typecheck
bun run lint
bun test

# 3. Start Expo dev server (Android / iOS / Web preview)
bunx expo start

# 4. Build Android APK locally (requires Android SDK & JDK)
bunx expo prebuild --platform android --no-install
cd android && ./gradlew assembleRelease
```

---

## Further Reading

- [PRODUCT.md](PRODUCT.md) — Product vision, audience, non-goals, and capabilities overview.
- [ARCHITECTURE.md](ARCHITECTURE.md) — Deep dive into domain boundaries, offline persistence, and tracking engine parity.
- [DESIGN.md](DESIGN.md) — Neo-Brutalist token system, elevation shadows, and color psychology.
- [ROADMAP.md](ROADMAP.md) — Active milestones aligned with the `open-parcels` core engine.
