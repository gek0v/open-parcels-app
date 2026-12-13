<div align="center">

<img src="assets/icon.png" alt="Logo de Open Parcels" width="96" height="96" />

# Open Parcels Mobile

**Rastreador de paquetes Local-First y Neo-Brutalista para Android e iOS — impulsado por Open Parcels Core integrado (paridad `v1.1.0`)**

[Descargar Último APK](https://github.com/gek0v/open-parcels-app/releases/latest) · [Motor Core (`open-parcels`)](https://github.com/gek0v/open-parcels) · [Arquitectura Técnica](ARCHITECTURE.md) · [Roadmap](ROADMAP.md)

[English](README.md) | **Español**

![Plataforma](https://img.shields.io/badge/Plataforma-Android%20%7C%20iOS%20%7C%20Web-0F172A?style=flat-square)
![Expo SDK](https://img.shields.io/badge/Expo%20SDK-58%20(RN%200.88)-0284C7?style=flat-square)
![Arquitectura](https://img.shields.io/badge/Seguimiento-100%25%20Local--First-10B981?style=flat-square)
![Paridad Core](https://img.shields.io/badge/Paridad%20Core-Open%20Parcels%20v1.1.0-F59E0B?style=flat-square)
![Licencia](https://img.shields.io/badge/Licencia-MIT-8B5CF6?style=flat-square)

</div>

---

## ¿Por qué Open Parcels?

La mayoría de apps de seguimiento encierran tu historial de envíos tras cuentas en la nube, telemetría, muros de pago o rastreadores publicitarios. **Open Parcels Mobile** funciona **100 % en tu dispositivo**:

- **Sin servidor intermedio:** Seguimiento directo desde el móvil mediante `LocalTrackingEngine` (y puente opcional `NativeGoTrackingEngine`), sin servidores externos que almacenen tus códigos ni tus direcciones.
- **Catálogo de 54 transportistas y autodetección:** Validación por regex, prefijos, longitud y dígito de control (incluyendo UPS `1Z`, Correos, InPost, Cainiao, DHL, FedEx y más de 45 operadores) con puntuación en tiempo real.
- **11 operadores en vivo sin API Key:** Adaptadores directos para mensajería española e internacional con encadenamiento de última milla (`Cainiao` / `YunExpress` → transportistas locales en España).
- **Motor resiliente (paridad `v1.1.0`):** Errores tipados (`CARRIER_BLOCKED`, `SCRAPER_SCHEMA_CHANGED`, `CARRIER_RATE_LIMITED`), normalización de zonas horarias a UTC (`timezone.ts`), deduplicación en ventana móvil de 2 h (`merger.ts`), caché inteligente por estado (`10 min` activos / `24 h` entregados) y consulta dinámica de capacidades (`getCapabilities`).
- **Interfaz Neo-Brutalista:** Bordes nítidos de 2px, sombras duras, analítica Bento, 3 estilos de tarjeta (**Bento**, **Industrial**, **Retro OS**) y **4 paletas claro/oscuro** (`Acid Cyber`, `Nordic Clean`, `Tokyo Cyberpunk`, `Warm Parchment`).

---

## Demos Visuales

### Panel Principal y Detalle Multi-Transportista (Claro vs. Oscuro)

| Dashboard — Claro (`Acid Cyber`) | Dashboard — Oscuro (`Tokyo Cyberpunk`) |
| :---: | :---: |
| <img src="docs/assets/dashboard-light.png" alt="Panel Principal Modo Claro" width="320" /> | <img src="docs/assets/dashboard-dark.png" alt="Panel Principal Modo Oscuro" width="320" /> |
| **Detalle Multi-Transportista — Claro** | **Detalle Multi-Transportista — Oscuro** |
| <img src="docs/assets/detail-light.png" alt="Detalle Multi-Transportista Modo Claro" width="320" /> | <img src="docs/assets/detail-dark.png" alt="Detalle Multi-Transportista Modo Oscuro" width="320" /> |

### Autodetección Instantánea y Catálogo de 54 Transportistas

| Detector Inteligente (`96% Match + Live`) | Insignias de Capacidad (`LIVE API` / `SCRAPER` / `API KEY`) |
| :---: | :---: |
| <img src="docs/assets/detector-light.png" alt="Autodetección de Transportista Modo Claro" width="320" /> | <img src="docs/assets/catalog-dark.png" alt="Catálogo de Transportistas con Insignias" width="320" /> |

---

## Cobertura de Transportistas en Vivo (`11 Operadores / 12 Slugs`)

Cada operador en `CarrierSelectorModal` muestra su modo de ejecución real obtenido mediante `ITrackingEngine.getCapabilities(query?)`:

| Transportista | Slug | Modo de Capacidad | Notas |
| :--- | :--- | :--- | :--- |
| **Correos España** | `correos-spain` | `LIVE API` | Consulta directa a API pública JSON |
| **Correos Express** | `correosexpress` | `LIVE API` | API JSON directa + enlace última milla |
| **InPost / Mondial Relay** | `inpost`, `inpost-es` | `WEB SCRAPER` | Requiere código postal de destino (`C.P.`) |
| **InPost Italia** | `inpost-it` | `LIVE API` | Endpoint JSON directo para Italia |
| **GLS Spain / ASM** | `asm-gls-spain` | `WEB SCRAPER` | Requiere código postal de destino (`C.P.`) |
| **SEUR** | `seur` | `WEB SCRAPER` | Requiere código postal de destino (`C.P.`) |
| **Cainiao Global** | `cainiao` | `LIVE API` + `SCRAPER` | Encadena automáticamente tramo internacional y última milla en España |
| **YunExpress** | `yunexpress` | `LIVE API` + `SCRAPER` | API JSON + fallback HTML + resolución última milla |
| **CTT Express** | `ctt-express` | `LIVE API` + `SCRAPER` | Endpoint JSON + fallback HTML |
| **MRW España** | `mrw-spain` | `LIVE API` + `SCRAPER` | Consulta pública + fallback HTML |
| **Nacex** | `nacex-spain` | `LIVE API` + `SCRAPER` | Consulta pública + fallback HTML |
| **UPS, DHL, FedEx** | `ups`, `dhl-*`, `fedex` | `API KEY` | Detección y enlace web listos; API en vivo requiere credenciales OAuth propias |
| **35+ Transportistas Adicionales** | `tipsa`, `zeleris`, `royal-mail`, etc. | `CATALOG ONLY` | Detección por patrón/prefijo + enlace directo a la web oficial |

---

## Arquitectura y Stack Técnico

```text
open-parcels-app/
├── src/
│   ├── app/                        # Pantallas Expo Router (_layout, index, new-parcel, parcel/[id], +error, +not-found)
│   ├── domain/
│   │   ├── entities/               # Factorías de entidad Parcel y ordenación canónica (getLatestEvent)
│   │   ├── models/                 # Contratos Parcel, TrackingEvent, CanonicalStatus, Carrier y Capabilities
│   │   └── validators/             # Catálogo de 54 transportistas, checksums, códigos postales y scoring
│   ├── infrastructure/
│   │   ├── engine/
│   │   │   ├── ITrackingEngine.ts  # Interfaz de motor (track, detect, getCapabilities, clearCache)
│   │   │   ├── LocalTrackingEngine.ts
│   │   │   ├── NativeGoTrackingEngine.ts
│   │   │   ├── errors.ts           # Errores tipados: CARRIER_BLOCKED (403), SCRAPER_SCHEMA_CHANGED, RATE_LIMITED
│   │   │   ├── timezone.ts         # Normalización horaria por país/transportista -> UTC ISO-8601
│   │   │   ├── merger.ts           # Deduplicación 2h y fusión cronológica multi-transportista
│   │   │   ├── cache.ts            # Caché TTL inteligente (10 min activos / 24 h entregados) + forceRefresh
│   │   │   ├── capabilities.ts     # Clasificación y consulta de capacidades por operador
│   │   │   ├── liveShared.ts       # Timeout 10s (AbortController), detección WAF/anti-bot y helpers JSON/HTML
│   │   │   ├── correosLive.ts      # Adaptadores Correos España y Correos Express
│   │   │   ├── inpostLive.ts       # Adaptadores InPost ES / Mondial Relay / InPost IT
│   │   │   ├── spainCouriersLive.ts         # Adaptadores GLS Spain y SEUR
│   │   │   ├── crossBorderLive.ts           # Adaptadores Cainiao Global y YunExpress
│   │   │   └── spainCouriersExtendedLive.ts # Adaptadores CTT Express, MRW y Nacex
│   │   ├── i18n/                   # Localización Español / Inglés
│   │   ├── notifications/          # Notificaciones locales ante cambios de estado
│   │   ├── services/               # Sincronización en segundo plano, backup JSON y actualizador GitHub APK
│   │   └── storage/sqlite/         # Persistencia expo-sqlite (con fallback automático AsyncStorage en Web)
│   └── presentation/
│       ├── components/             # BentoStatsWidget, estilos de ParcelCard, CarrierSelectorModal, JourneyFlow
│       ├── screens/                # DashboardScreen, NewParcelScreen, ParcelDetailScreen
│       └── theme/                  # 4 paletas Neo-Brutalistas (claro/oscuro) + tokens de diseño
└── tests/                          # 17 suites unitarias y de integración ejecutadas con bun test
```

---

## Instalación y Desarrollo

### Opción 1 — Instalar APK Android (Recomendado)

Descarga el APK firmado directamente desde [**GitHub Releases (Última versión)**](https://github.com/gek0v/open-parcels-app/releases/latest). La aplicación también incluye un **actualizador integrado** (`UPDATE` en la cabecera) para comprobar y descargar nuevas versiones desde GitHub.

### Opción 2 — Entorno de Desarrollo Local

**Requisitos:** [Bun](https://bun.sh) (recomendado) o Node 20+, y Android SDK / Xcode para compilaciones nativas.

```bash
# 1. Instalar dependencias
bun install

# 2. Ejecutar verificación de tipos, linter y batería completa de pruebas
bun run typecheck
bun run lint
bun test

# 3. Arrancar servidor de desarrollo Expo (Android / iOS / Web)
bunx expo start

# 4. Compilar APK Android localmente (requiere Android SDK y JDK)
bunx expo prebuild --platform android --no-install
cd android && ./gradlew assembleRelease
```

---

## Documentación Relacionada

- [PRODUCT.md](PRODUCT.md) — Visión de producto, público objetivo y alcance.
- [ARCHITECTURE.md](ARCHITECTURE.md) — Detalles de arquitectura por capas, persistencia SQLite y motor de seguimiento.
- [DESIGN.md](DESIGN.md) — Sistema de tokens Neo-Brutalist, sombras y psicología del color.
- [ROADMAP.md](ROADMAP.md) — Hitos de evolución alineados con el core `open-parcels`.
