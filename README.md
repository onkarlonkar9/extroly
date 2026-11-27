# EXTROLY

> **Create your own circle.**  
> Real-world social activity discovery, plans, and local friendship circles — launching first in **Pune, India**.  
> **EXTROLY is NOT a dating application.**

---

## Authoritative Documentation

| Document | Scope & Purpose |
| :--- | :--- |
| **[Product Requirements Document (PRD)](docs/product/PRD.md)** | Product vision, Pune MVP vs Phase 2/3 roadmap, anti-dating architecture, DPDP Act safety rules |
| **[Technical Requirements Document (TRD)](docs/technical/TRD.md)** | System architecture, NestJS modular monolith, Expo Dev Build, PostgreSQL/PostGIS, Redis, Socket.IO, Mapbox, R2 |
| **[App Flow & User Journeys](docs/product/APP_FLOW.md)** | 5-tab navigation (`Home \| Explore \| Create \| Inbox \| Profile`), 47 canonical MVP screens, flow diagrams |
| **[UI/UX Design Brief](docs/design/UI_UX_BRIEF.md)** | Verified Stitch design tokens, Sora/Instrument Sans/Space Mono typography, component specs, accessibility |
| **[Stitch Design Index](docs/design/README.md)** | Inventory & phase alignment for all 315 Stitch HTML reference screens |
| **[Backend Schema & API Spec](docs/technical/BACKEND_SCHEMA_API.md)** | 27 normalized PostgreSQL/PostGIS tables, Redis keys, 79 REST `/api/v1/*` routes, Socket.IO `/realtime` events |
| **[Phased Implementation Plan](docs/planning/IMPLEMENTATION_PLAN.md)** | 16 phases, 46 incremental vertical tasks (`TASK-001..046`), migration sequence, QA gates |
| **[AI Coding Prompt Index](prompts/development/README.md)** | Sequential task prompts (`07_`–`52_`) and execution index |
| **[Progress Log](docs/planning/PROGRESS_LOG.md)** | Live engineering task completion & verified test log |

---

## Monorepo Architecture (`TRD ADR-009`)

```text
extroly/
├── apps/
│   ├── mobile/          # React Native + Expo Router + Mapbox (initiated in TASK-003)
│   └── api/             # NestJS Modular Monolith (initiated in TASK-006)
├── packages/
│   └── contracts/       # Shared API envelopes, error codes, enums & Zod schemas (TASK-002)
├── docs/                # Approved product, design, technical & planning documentation
└── prompts/             # Sequential AI development prompts (07_–52_)
```

## Confirmed Technology Stack

- **Mobile:** React Native, Expo (`expo-dev-client`), TypeScript, Expo Router, Zustand, TanStack Query, Mapbox (`@rnmapbox/maps`)
- **Backend:** NestJS, TypeScript, REST API (`/api/v1`), Socket.IO (`/realtime`)
- **Data & Cache:** PostgreSQL + PostGIS (`GEOGRAPHY(Point, 4326)`), Redis
- **Media:** Cloudflare R2 (direct presigned uploads + EXIF GPS removal)

## Prerequisites & Local Setup Notes

1. **Node.js & npm:** Use current Node LTS (`>= 20`) with npm workspaces.  
   *(Windows PowerShell Note: If script execution policies block `npm`, invoke commands via `npm.cmd` and `npx.cmd`.)*
2. **PostgreSQL + PostGIS & Redis:** Required locally starting in Phase 2 (`TASK-007`).
3. **Expo Development Build Requirement (`@rnmapbox/maps`):** Mapbox embeds native binaries via Expo Config Plugins, so standard **Expo Go is unsupported** once native mobile dependencies install (`TASK-003`). Build and run using `expo-dev-client`.
4. **Environment Configuration:**
   - Backend (`TASK-006+`): Copy `apps/api/.env.example` -> `apps/api/.env`.
   - Mobile (`TASK-003+`): Copy `apps/mobile/.env.example` -> `apps/mobile/.env`. Never prefix secret keys (such as `MAPBOX_DOWNLOADS_TOKEN`) with `EXPO_PUBLIC_`.

## Workspace Commands

```bash
# Install workspace dependencies
npm install

# Run strict TypeScript typechecking across workspaces
npm run typecheck

# Run ESLint & formatting checks
npm run lint
npm run format:check

# Run automated tests across workspaces
npm test
```
