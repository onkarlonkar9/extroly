# EXTROLY — Phased Implementation Plan

> **Tagline:** *Create your own circle.*  
> **Document Path:** `docs/planning/IMPLEMENTATION_PLAN.md`  
> **Status:** Draft v1.0 — Ready for Founder & Technical Review  
> **Authoritative Baselines:** [PRD.md](../product/PRD.md), [TRD.md](../technical/TRD.md), [APP_FLOW.md](../product/APP_FLOW.md), [UI_UX_BRIEF.md](../design/UI_UX_BRIEF.md), [BACKEND_SCHEMA_API.md](../technical/BACKEND_SCHEMA_API.md)  
> **Development Prompts Index:** [prompts/development/README.md](../../prompts/development/README.md) (`46` sequential prompt files: `07_`–`52_`)  
> **Initial Launch Market:** Pune, India  
> **Prepared On:** November 26, 2026

---

## Table of Contents

1. [Document Overview](#1-document-overview)
2. [Documentation Consistency Audit](#2-documentation-consistency-audit)
3. [Development Principles](#3-development-principles)
4. [Technology Stack](#4-technology-stack)
5. [Development Phases](#5-development-phases)
6. [Detailed Task Breakdown](#6-detailed-task-breakdown)
7. [Task Dependencies](#7-task-dependencies)
8. [Critical Path](#8-critical-path)
9. [Frontend and Backend Coordination](#9-frontend-and-backend-coordination)
10. [Database Migration Sequence](#10-database-migration-sequence)
11. [Testing Strategy](#11-testing-strategy)
12. [Progress Tracking](#12-progress-tracking)
13. [MVP Priorities](#13-mvp-priorities)
14. [Risks and Mitigations](#14-risks-and-mitigations)
15. [Open Decisions](#15-open-decisions)
16. [Definition of Project Completion](#16-definition-of-project-completion)

---

## 1. Document Overview

### 1.1 Purpose & Scope
This Implementation Plan translates EXTROLY's approved specifications (`PRD.md`, `TRD.md`, `APP_FLOW.md`, `UI_UX_BRIEF.md`, `BACKEND_SCHEMA_API.md`) into a strictly ordered, small-batch execution roadmap engineered for a **solo developer working systematically with AI coding agents**.

It decomposes the **complete MVP**—`47` canonical mobile screens (`+ 8` shared overlays), `15` NestJS monolith modules, `27` PostgreSQL + PostGIS tables, `79` REST endpoints (`/api/v1/*`), and Socket.IO messaging (`/realtime`)—into **`16` Phases (`Phase 0` through `Phase 15`)** and **`46` atomic implementation tasks (`TASK-001` through `TASK-046`)**, each backed by a dedicated reusable prompt under [`prompts/development/`](../../prompts/development/README.md).

### 1.2 Explicit Scope Boundaries
- **Application Development & Local Verification Only:** Covers Expo mobile app, NestJS API, PostgreSQL + PostGIS migrations/seeds, Redis ephemeral state, unit/integration/Supertest/Socket.IO/RNTL/Maestro tests, and accessibility/performance QA.
- **Strictly Excluded:** Docker/Dockerfiles, Kubernetes, Terraform, GitHub Actions/CI-CD pipelines, cloud hosting/provisioning, domain/DNS setup, production monitoring infrastructure, or premature Phase 2/3 feature builds.

---

## 2. Documentation Consistency Audit

All five core design and architecture documents were audited side by side before sequencing development tasks:

| Audit Check Area | Observed Status Across Documents | Impact & Required Resolution Before Coding |
| :--- | :--- | :--- |
| **1. Missing Root `README.md`** | Prompts 02–06 list root `README.md`, which is absent in this greenfield repo (`docs/design/README.md` exists). | **Non-blocking:** `TASK-001` (`07_PROJECT_FOUNDATION.md`) creates the canonical root `README.md` alongside workspace setup. |
| **2. Scope Mismatch: Prompt 06 Phases vs Approved PRD Scope** | Prompt 06 candidate phase headings list `Phase 9: People discovery`, `Phase 10: Read receipts & Typing indicators`, `Phase 11: Community creation, Community discussions & Community events`, and `Phase 13: Location-sharing controls`. Approved `PRD.md`, `APP_FLOW.md`, and `BACKEND_SCHEMA_API.md` **defer** standalone global People Search (`[Phase 2]`), peer per-message `Seen` read receipts (`[Excluded/Phase 2]`), self-serve Community Creation & Discussion Feeds (`[Phase 2]`), and personal Live Location Sharing / Ghost Mode (`[Phase 3]`). | **Do not expand scope silently.** Phases 9–13 in this roadmap implement **approved MVP behavior** (Co-participant Connections, Activity Group + 1:1 Text Chat with self-unread `unread_count` clearing, Curated Seed Pune Communities + Linked Plans, and Neighborhood/GPS-off Privacy Controls). Deferred items are explicitly tagged in [Section 13](#13-mvp-priorities) and [Section 15](#15-open-decisions). |
| **3. Design Token & Stitch Prototype Drift** | Raw Stitch HTML prototypes contain four naming/UX inconsistencies (`surface` `#F6FAFE` vs `#FFFFFF`, `Groups` vs `Inbox` in Tab 4, `0/6` host spot count in Preview, `4.9★` ratings, `#EXT-4821` QR codes, Aadhaar `user_verification`, and external `lh3.googleusercontent.com` image URLs), plus `6` missing MVP UI screens (Host Request Queue, Host Edit/Cancel, Host Mark Complete, Community Detail Landing, Under-18 Notice, Blocked-in-Group Banner). | Coding prompts explicitly mandate **`UI_UX_BRIEF.md` as authoritative over raw HTML prototypes** (`TASK-004` replaces temporary asset URLs with local bundled illustrations; Tasks `022`, `025`, `034`, `036`, `012` build the `6` missing designs). |
| **4. Schema Naming Alignment (`TRD` vs `BACKEND_SCHEMA_API`)** | `TRD.md §6.2` casually referenced `auth_sessions`, `password_resets`, `host_reliability_logs`, and `location_privacy_settings`, whereas `BACKEND_SCHEMA_API.md` normalized these cleanly into `27` finalized tables (`user_sessions`, Redis OTP `otp:verify:reset:*`, counters on `user_profiles` + `moderation_actions`). | **Resolved:** All backend & migration prompts align strictly to the **27 normalized tables** in `BACKEND_SCHEMA_API.md §4`. |
| **5. Unresolved Architectural & Founder Decisions** | `TRD ADR-004` (Drizzle vs Prisma), `ADR-009` (Monorepo `packages/contracts` vs split DTOs), `ADR-008` (Cloudflare R2 confirm), `PRD #9` (Mapbox credentials/budget), plus Founder Scope items `PRD #1, #3, #5, #6, #7, #8` remain marked Pending Sign-Off. | **Flagged clearly:** Blocked tasks note explicit sign-off prerequisites cleanly in [Section 7](#7-task-dependencies) and [Section 15](#15-open-decisions). |

---

## 3. Development Principles

1. **Incremental Vertical Delivery:** After minimal project/theme/backend skeletons (`Phases 0–2`), deliver thin end-to-end usable capabilities (Auth -> Profile -> Home/Explore -> Detail/Join -> Create -> Map -> Connections -> Messaging -> Seed Communities -> Notifications -> Safety -> Saved/Settings).
2. **One Prompt = One Manageable Slice:** Keep every task scoped to a tight set of coherent files (`3–8` core modules/screens max) so an AI coding agent inspects context cleanly without hallucinating across unrelated layers.
3. **Contract-First Synchronization:** Define DTOs and Zod validation bounds in shared contracts (`TASK-002`) before writing NestJS controllers and React Native TanStack Query hooks.
4. **Tests Ship With Code:** Every backend task requires Jest unit + real PostgreSQL/PostGIS `Supertest` (or `socket.io-client`) tests; every mobile task requires Zod/RNTL component tests; major milestones gate behind Maestro E2E flows.
5. **Reusability & Token Discipline:** Never duplicate UI components or raw hex colors inside feature folders—compose exclusively from `src/shared/components/` and `src/shared/theme/` per `UI_UX_BRIEF.md`.
6. **Inspect Before Modifying:** Every development prompt mandates reading existing workspace files before editing so agents adapt cleanly to evolving repository paths.

---

## 4. Technology Stack

> Exact package versions must be resolved via stable LTS compatibility at `TASK-001` / `TASK-003` initialization (`npx expo install` compatibility checks and NestJS LTS release matrix) without inventing version strings here.

| Layer | Confirmed Stack | Non-Negotiable Operational Notes |
| :--- | :--- | :--- |
| **Mobile** | React Native, Expo (`expo-dev-client`), TypeScript, Expo Router, Zustand (UI/auth metadata only), TanStack Query (server cache), React Hook Form + Zod | `@rnmapbox/maps` requires native **Expo Development Builds**—standard Expo Go cannot run the map binary. Secrets live strictly in `expo-secure-store`. |
| **Backend** | NestJS Modular Monolith (`15` domain modules), TypeScript, REST (`/api/v1/*`), Socket.IO (`/realtime`), `@nestjs/schedule`, `@nestjs/event-emitter` | Cross-module calls strictly via exported NestJS module services or domain events; zero raw repository cross-imports. |
| **Database & Cache** | PostgreSQL + PostGIS (`GEOGRAPHY(Point, 4326)` + `GIST`), Redis (`ioredis`) | SQL-first/controlled migrations excluding PostGIS system catalogs; Redis holds **strictly ephemeral TTL state**. |
| **Maps & Media** | Mapbox (`@rnmapbox/maps` + Mapbox Geocoding), Cloudflare R2 (presigned S3 SDK) | No background GPS; client strips EXIF before upload + server confirms clean bytes before `ACTIVE`. |

---

## 5. Development Phases

### Sequence Rationale (Dependency Adjustment vs Prompt Outline)
- **Phase 1 -> Phase 2 -> Paired Feature Phases (`3–14`):** Establishing the Expo Dev Build + Theme (`Phase 1`) and NestJS + PostgreSQL/PostGIS + Synthetic Pune Seed Data (`Phase 2`) upfront enables every domain from `Phase 3` onward (`Auth` through `Saved & Settings`) to run against real local endpoints and seeded Pune records rather than temporary stubs.
- **Detail & Participation (`Phase 6`) Before Creation (`Phase 7`):** Seeded Pune activities from `TASK-008` enable building and testing the complex 9-state `SCR-ACT-01` Detail + atomic Join concurrency (`Phase 6`) immediately after Home/Explore discovery (`Phase 5`), before adding Host Creation/Edit/Cancel (`Phase 7`).

| Phase | Goal | Tasks | Prompt Range | MVP Gate Classification |
| :--- | :--- | :---: | :---: | :--- |
| **Phase 0** | Project Preparation & Shared Contracts | `2` (`TASK-001..002`) | `07_`–`08_` | MVP Blocker |
| **Phase 1** | Mobile Foundation, Tokens & Component Library | `3` (`TASK-003..005`) | `09_`–`11_` | MVP Blocker |
| **Phase 2** | Backend Foundation, DB/PostGIS Migrations, Seeds & R2 Media | `4` (`TASK-006..009`) | `12_`–`15_` | MVP Blocker |
| **Phase 3** | Authentication, Email OTP & Protected Session Flow | `3` (`TASK-010..012`) | `16_`–`18_` | MVP Blocker |
| **Phase 4** | User Profiles, Interests & 4-Step Onboarding | `3` (`TASK-013..015`) | `19_`–`21_` | MVP Blocker |
| **Phase 5** | Home Feed, Activity Cards, Explore Search & Filters | `3` (`TASK-016..018`) | `22_`–`24_` | MVP Blocker |
| **Phase 6** | Activity Detail, Atomic Join, Approvals & Lifecycle | `4` (`TASK-019..022`) | `25_`–`28_` | MVP Blocker |
| **Phase 7** | Activity Creation Wizard, Editing & Cancellation | `3` (`TASK-023..025`) | `29_`–`31_` | MVP Blocker |
| **Phase 8** | EXTROLY Map Discovery & PostGIS Viewport Queries | `3` (`TASK-026..028`) | `32_`–`34_` | MVP Required (Core Diff.) |
| **Phase 9** | Co-Participant People Profiles & Mutual Connections | `2` (`TASK-029..030`) | `35_`–`36_` | MVP Required |
| **Phase 10** | Inbox, Activity Group Chats, 1:1 DMs & Socket.IO | `4` (`TASK-031..034`) | `37_`–`40_` | MVP Blocker |
| **Phase 11** | Curated Seed Communities Discovery & Membership | `2` (`TASK-035..036`) | `41_`–`42_` | MVP Required |
| **Phase 12** | Notifications, Reminders, Preferences & Deep Links | `2` (`TASK-037..038`) | `43_`–`44_` | MVP Required |
| **Phase 13** | Safety Centre, Reporting, Blocking & DPDP Deletion | `3` (`TASK-039..041`) | `45_`–`47_` | MVP Blocker (Trust/DPDP) |
| **Phase 14** | Saved Bookmarks & Account Settings | `2` (`TASK-042..043`) | `48_`–`49_` | MVP Required |
| **Phase 15** | Integration QA, Maestro E2E & Accessibility Audit | `3` (`TASK-044..046`) | `50_`–`52_` | MVP Release Gate |

---

## 6. Detailed Task Breakdown

### Phase 0 — Project Preparation

#### `TASK-001`: Workspace Structure, Root Docs & Tooling Conventions
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-001` — [`07_PROJECT_FOUNDATION.md`](../../prompts/development/07_PROJECT_FOUNDATION.md) |
| **Objective** | Initialize repository workspace structure (`apps/mobile`, `apps/api`, `packages/contracts`), strict TypeScript configs, linting/formatting, root `README.md`, and `.env.example` templates. |
| **Dependencies** | None (**Requires Sign-Off:** `TRD ADR-009` Monorepo vs split packages). |
| **Scope** | Package workspace setup (`npm`/`pnpm` workspaces), shared `tsconfig.base.json` (`strict: true`, `noUncheckedIndexedAccess: true`), ESLint + Prettier rules, root `README.md`, `.gitignore`, `.env.example` templates (backend + `EXPO_PUBLIC_` mobile vars), and `docs/planning/PROGRESS_LOG.md`. |
| **Exclusions** | No Expo runtime setup (`TASK-003`), no NestJS runtime setup (`TASK-006`), no Docker/CI-CD/cloud deployment files. |
| **Mobile / Backend Files** | `package.json`, `tsconfig.base.json`, `README.md`, `docs/planning/PROGRESS_LOG.md`, `apps/mobile/.env.example`, `apps/api/.env.example`. |
| **DB / API Changes** | None. |
| **UI References** | None. |
| **Acceptance Criteria** | Clean workspace install succeeds; TypeScript typecheck and lint scripts run cleanly across workspaces; `.env.example` documents `DATABASE_URL`, `REDIS_URL`, `MAPBOX_DOWNLOADS_TOKEN`, `EXPO_PUBLIC_MAPBOX_TOKEN`, `R2_*` cleanly without committing real secrets. |
| **Tests** | Workspace lint & `tsc --noEmit` validation script passes. |
| **Manual Verification** | Inspect directory tree matching `TRD §18`, read generated `README.md` setup commands. |
| **Definition of Done** | `PROGRESS_LOG.md` updated to `COMPLETED`, lint & typecheck pass with 0 errors. |
| **Risks** | Choosing incompatible package manager hoisting settings with Expo Metro bundler (mitigated via Expo monorepo Metro resolution config). |

#### `TASK-002`: Shared API Contracts, Error Codes & Validation Bounds
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-002` — [`08_SHARED_CONTRACTS_FOUNDATION.md`](../../prompts/development/08_SHARED_CONTRACTS_FOUNDATION.md) |
| **Objective** | Implement `packages/contracts` holding canonical enums, REST envelope TypeScript types, error code constants, and Zod validation helpers shared cleanly by mobile and backend. |
| **Dependencies** | `TASK-001`. |
| **Scope** | Response envelopes (`ApiSuccess`, `ApiError`, cursor pagination metadata), domain enums (`ActivityStatus`, `JoinRule`, `CostType`, `SkillLevel`, `ReportReason`, `ComfortTag`, `AvailabilitySlot`), residential venue regex validator, `18+` IST age calculator helper, and unit tests. |
| **Exclusions** | No NestJS controllers or React components yet. |
| **Mobile / Backend Files** | `packages/contracts/src/envelopes.ts`, `errors.ts`, `enums.ts`, `validators/*.ts`, `index.ts`. |
| **DB / API Changes** | Enforces exact enums and bounds from `BACKEND_SCHEMA_API §10, §14`. |
| **UI References** | Supports form validation limits across `UI_UX_BRIEF §12`. |
| **Acceptance Criteria** | All enum strings (`PUBLISHED`, `APPROVAL_REQUIRED`, `AGE_UNDER_18`, `RESIDENTIAL_VENUE_DETECTED`, etc.) compile cleanly into both workspaces; residential keyword helper flags `"flat no"`, `"2BHK"`, `"my apartment"`, `"PG room"`. |
| **Tests** | Jest unit tests covering `18+` leap-year/IST boundary checks, residential regex positives/negatives, and capacity/string limits. |
| **Manual Verification** | Run package build & Jest unit test suite. |
| **Definition of Done** | Zero TS errors, `100%` pass on contract validator unit suite. |
| **Risks** | Zod runtime mismatch between NestJS DTO transform and React Hook Form resolver (keep schemas pure Zod v3/stable). |

---

### Phase 1 — Mobile Application Foundation

#### `TASK-003`: Expo App Shell, Navigation Tabs, Safe Areas & Mapbox Dev-Build Config
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-003` — [`09_MOBILE_APP_FOUNDATION.md`](../../prompts/development/09_MOBILE_APP_FOUNDATION.md) |
| **Objective** | Initialize React Native + Expo TypeScript app (`apps/mobile`) using Expo Router, Dev Build Config Plugin for Mapbox, SafeAreaProvider, Zustand, and TanStack Query root shell. |
| **Dependencies** | `TASK-001` (**Requires Sign-Off:** `PRD #9` Mapbox download token for Dev Build native prebuild). |
| **Scope** | Scaffold `apps/mobile` via Expo Router, install confirmed libraries (`expo-dev-client`, `@rnmapbox/maps`, `zustand`, `@tanstack/react-query`, `expo-secure-store`, `expo-image`, `@react-native-community/netinfo`, `react-native-safe-area-context`, `react-native-keyboard-controller` or KAV wrapper), define `(auth)`, `(onboarding)`, and `(tabs)` (`index`, `explore`, `create-trigger`, `inbox`, `profile`) shell + root redirect guard stub. |
| **Exclusions** | No full visual theme/tokens (`TASK-004`), no API hooks (`TASK-011`), no Mapbox screen (`TASK-027`). |
| **Mobile / Backend Files** | `apps/mobile/app.config.ts`, `package.json`, `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, stub tab routes + modal route shells. |
| **DB / API Changes** | None. |
| **UI References** | `APP_FLOW §2` (`5` canonical tabs), `UI_UX_BRIEF §9.2 & §17` (Safe Areas, `Tab 3 +` modal trigger). |
| **Acceptance Criteria** | Metro bundles without error; `5` canonical tabs render (`Home`, `Explore`, `Create`, `Inbox`, `Profile`); pressing `Create` opens Create modal shell without switching tabs; pushed detail routes hide bottom bar automatically. |
| **Tests** | Jest navigation smoke test checking route structure and tab configuration. |
| **Manual Verification** | Boot Android/iOS Dev Build or Web/Jest preview; test tab switches and Android back behavior. |
| **Definition of Done** | Clean `expo prebuild --clean` (Android/iOS config valid) + strict TypeScript pass. |
| **Risks** | Expo Go incompatibility if `@rnmapbox/maps` invoked without Dev Build; handle native Dev Client instructions cleanly in `README`. |

#### `TASK-004`: Design Tokens, Fonts, Brand SVG, Motion & Placeholder Artwork
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-004` — [`10_DESIGN_SYSTEM_AND_TOKENS.md`](../../prompts/development/10_DESIGN_SYSTEM_AND_TOKENS.md) |
| **Objective** | Implement verified design tokens, SIL OFL Google Fonts (`Sora`, `Instrument Sans`, `Space Mono`), `Material Symbols` icon wrapper, brand SVG emblem, motion curves, and local bundled placeholder illustrations replacing Stitch temporary URLs. |
| **Dependencies** | `TASK-003`. |
| **Scope** | `src/shared/theme/tokens.ts` (verified Light + Phase-2 Dark tokens correcting `surface`/`surfaceVariant`, plus `success`/`warning` semantic pairs), `typography.ts` (`13` exact tokens, `tabular-nums`, Android `includeFontPadding: false`), `spacing.ts`, `shapes.ts`, `motion.ts` (`100ms`/`220ms`/`150ms` + reduced-motion hook), `<AppIcon />` (`Material Symbols Outlined`), `<ExtrolyBrandMark />` SVG, and clean local bundled placeholder WebP/SVG assets (`assets/illustrations/`). |
| **Exclusions** | No interactive UI button/card components (`TASK-005`). |
| **Mobile / Backend Files** | `apps/mobile/src/shared/theme/*`, `assets/fonts/*`, `assets/illustrations/*`, `src/shared/components/AppIcon.tsx`, `ExtrolyBrandMark.tsx`, `useReducedMotion.ts`. |
| **DB / API Changes** | None. |
| **UI References** | `UI_UX_BRIEF §6, §7, §8, §9, §10, §15, §16, §18.1`. |
| **Acceptance Criteria** | Fonts load via `expo-font`; all `13` typographic presets match exact pixel/line-height/spacing specs; `BrandMark` matches Section 6.1 SVG coordinates; zero temporary Google image URLs referenced anywhere. |
| **Tests** | Unit tests verifying WCAG AA contrast pairs & token completeness + font/hook sanity test. |
| **Manual Verification** | Visual token preview / TypeScript compile on Android & iOS. |
| **Definition of Done** | Theme system exported cleanly, unit tests pass, zero ad-hoc hex constants. |
| **Risks** | `Space Mono` `₹` glyph rendering variance on Android (implement inline currency symbol helper test). |

#### `TASK-005`: Reusable Design-System Component Library
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-005` — [`11_MOBILE_CORE_UI_COMPONENTS.md`](../../prompts/development/11_MOBILE_CORE_UI_COMPONENTS.md) |
| **Objective** | Build and unit-test all reusable shared primitives in `src/shared/components/` per `UI_UX_BRIEF §11`. |
| **Dependencies** | `TASK-004`. |
| **Scope** | `BottomTabBar` (`Tab 3 +` protruding FAB), `TopAppHeader` (`IllustratedHero` / `StickyBar` / `WizardStepBar`), `SegmentedTabPills`, `Button` (`Primary`, `LeadingIconAnchor`, `Secondary`, `Tertiary`, `Destructive`, `IconButton` with `48dp` `hitSlop`), `TextInputField`, `SearchBar`, `PickerField`, `Avatar` + `AvatarStack`, `FilterChip`, `PillBadge`, `SectionHeader`, `EmptyState`, `SkeletonLoader`, `BottomSheet`, `ConfirmDialog`, `ToastBanner`, `OfflineStatusBanner`, `StateWrapper`. |
| **Exclusions** | No domain-specific `ActivityCard` variants (`TASK-017`) or API wiring yet. |
| **Mobile / Backend Files** | `apps/mobile/src/shared/components/*.tsx` + `__tests__/*.test.tsx`. |
| **DB / API Changes** | None. |
| **UI References** | `UI_UX_BRIEF §11.1–11.5, §18.2`, Stitch inline `data-component-id` styles. |
| **Acceptance Criteria** | Every `36dp`/`32dp` circular button applies `hitSlop` reaching `>= 48dp`; `TextInputField` handles focus, error (`#BA1A1A`), and warning (`#9A5000`); `BottomSheet` respects `insets.bottom` & backdrop dismiss; `SkeletonLoader` halts pulse under reduced motion. |
| **Tests** | React Native Testing Library tests verifying button states (`loading/disabled`), accessibility roles/labels, input error announcements, and dialog confirmation. |
| **Manual Verification** | Render component gallery / verify TalkBack/VoiceOver labels on simulator. |
| **Definition of Done** | All RNTL component suites green, zero TypeScript warnings. |
| **Risks** | Keyboard overlap or BottomSheet gesture conflicts on Android (verify `KeyboardAvoidingView` + safe gesture insets). |

---

### Phase 2 — Backend Foundation

#### `TASK-006`: NestJS Modular Monolith Core, Logging, Validation & Envelopes
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-006` — [`12_BACKEND_NESTJS_FOUNDATION.md`](../../prompts/development/12_BACKEND_NESTJS_FOUNDATION.md) |
| **Objective** | Scaffold `apps/api` NestJS modular monolith with validated configuration, Pino log redaction, standard REST envelopes, global sanitization/validation pipes, correlation IDs, and `/api/v1/health`. |
| **Dependencies** | `TASK-002`. |
| **Scope** | NestJS initialization, `ConfigModule` (fail-fast `.env` validation), `LoggerModule` (Pino redacting `password`, `token`, `otp`, `email`, `dob`, `lat`, `lng`), global `RequestIdMiddleware`, `TransformInterceptor` (`success: true`, `data`, `meta.requestId`), `HttpExceptionFilter` (`error.code/message/details`), `ValidationPipe` + HTML/control-char sanitizer transform, and empty feature module directories matching `TRD §6.2`. |
| **Exclusions** | No database connection/migrations (`TASK-007`), no auth endpoints (`TASK-010`). |
| **Mobile / Backend Files** | `apps/api/src/main.ts`, `app.module.ts`, `common/*` (filters, interceptors, middleware, pipes, decorators), `config/env.schema.ts`, `modules/health/*`. |
| **DB / API Changes** | Implements envelope & error formats from `BACKEND_SCHEMA_API §10`; adds `GET /api/v1/health`. |
| **UI References** | None. |
| **Acceptance Criteria** | Unknown JSON fields fail `400` (`forbidNonWhitelisted`); every response contains `requestId`; Pino logs redact sensitive PII fields cleanly; server refuses to boot if required env vars missing. |
| **Tests** | Unit + Supertest tests validating error envelopes, unknown-field rejection, HTML stripping, and env validation failure. |
| **Manual Verification** | Boot `apps/api` locally and hit `GET /api/v1/health`. |
| **Definition of Done** | Tests pass cleanly, strict TS build succeeds. |
| **Risks** | Ensure `@nestjs/platform-socket.io` + Express/Fastify adapter decision doesn't clash with Socket.IO WS middleware (`TASK-032`). Prefer standard `@nestjs/platform-express` for highest Socket.IO compatibility. |

#### `TASK-007`: PostgreSQL + PostGIS, Redis Client, Auth Guards & Core Migrations (`Batch 01–02`)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-007` — [`13_BACKEND_DB_POSTGIS_REDIS.md`](../../prompts/development/13_BACKEND_DB_POSTGIS_REDIS.md) |
| **Objective** | Connect PostgreSQL + PostGIS and Redis (`ioredis`), establish migration tooling excluding PostGIS system catalogs, run `Batch 01–02` tables (`neighborhoods`, `activity_categories`, `interests`, `users`, `user_sessions`, `media_assets`, `user_profiles`, `user_interests`), and implement base `JwtAuthGuard`, `RolesGuard`, and Redis `RateLimitGuard`. |
| **Dependencies** | `TASK-006` (**Requires Sign-Off:** `TRD ADR-004` ORM Choice — Drizzle recommended vs Prisma). |
| **Scope** | `DatabaseModule` + SQL migration runner, `RedisModule` + rate-limiter sliding window utility, Batch 01–02 versioned SQL migrations (`8` tables + `pgcrypto`/`postgis`), `JwtAuthGuard` (checking `auth:revoked:jti:*` in Redis), `@Public()`, `@CurrentUser()`, `@Roles()`, and `@RateLimit()`. |
| **Exclusions** | Domain services for Auth (`TASK-010`) & Profiles (`TASK-013`), Batch 03–05 tables (`TASK-008`). |
| **Mobile / Backend Files** | `apps/api/src/infrastructure/database/*`, `redis/*`, `apps/api/src/common/guards/*`, `apps/api/migrations/0001_*.sql`, `0002_*.sql`. |
| **DB / API Changes** | Creates `8` PostgreSQL tables (`Tables 1–8` in `BACKEND_SCHEMA_API §4`) + `GIST` index on `neighborhoods.centroid`. |
| **UI References** | None. |
| **Acceptance Criteria** | Clean migration up runs cleanly on fresh PostgreSQL+PostGIS DB; PostGIS `ST_DWithin` test query runs; Redis rate-limit guard returns `429` with `Retry-After` on overflow; revoked `jti` blocks JWT cleanly. |
| **Tests** | Integration test against real Postgres+PostGIS & Redis verifying migrations, unique `LOWER(email)` constraint, and rate-limiter sliding counters. |
| **Manual Verification** | Verify tables and `postgis` extension in local psql instance. |
| **Definition of Done** | Real DB/Redis integration tests pass cleanly. |
| **Risks** | ORM auto-migration touching `spatial_ref_sys` (`ADR-004` strict SQL-controlled migrations avoids this completely). |

#### `TASK-008`: Remaining Domain Migrations (`Batch 03–05`) & Synthetic Pune Seed Script
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-008` — [`14_BACKEND_CORE_MIGRATIONS_AND_SEEDS.md`](../../prompts/development/14_BACKEND_CORE_MIGRATIONS_AND_SEEDS.md) |
| **Objective** | Author and test SQL migrations for remaining `19` tables (`Batch 03–05`) plus an idempotent synthetic Pune seed CLI (`12` localities, `8` categories, `12` interests, `10` fictional users, `5` communities, `12+` activities, sample connections/chats/reports). |
| **Dependencies** | `TASK-007`. |
| **Scope** | Migrations `0003` (`communities`, `community_members`, `activities`, `activity_participants`, `activity_join_requests`, `activity_feedback`, `saved_activities`), `0004` (`connection_requests`, `user_connections`, `conversations`, `conversation_members`, `messages`), `0005` (`notifications`, `notification_preferences`, `push_tokens`, `user_blocks`, `reports`, `moderation_actions`, `admin_audit_logs`), functional `GIST` index `(venue_location::geometry)`, partial unique indexes, and deterministic seed runner (`Upsert`). |
| **Exclusions** | No feature services/controllers yet. |
| **Mobile / Backend Files** | `apps/api/migrations/0003_*.sql`–`0005_*.sql`, `apps/api/src/infrastructure/database/seeds/*`. |
| **DB / API Changes** | Completes all `27` normalized MVP tables from `BACKEND_SCHEMA_API §4 & §18`. |
| **UI References** | Seed data matches exact Pune sample copy from `UI_UX_BRIEF` (`Osho Teerth Park`, `Vaishali Café`, `KP Morning Runners`). |
| **Acceptance Criteria** | Running migrations + seeds twice sequentially succeeds idempotently with zero duplicate rows; DB constraints reject `joined_count > max_participants`, `end_time <= start_time`, invalid `user_a_id >= user_b_id`, or duplicate pending join requests. |
| **Tests** | Integration suite testing check/unique constraints on all critical invariants (`constraints.spec.ts`). |
| **Manual Verification** | Reset local DB, run migrate + seed, inspect seeded counts (`12` neighborhoods, `5` communities, `12+` activities). |
| **Definition of Done** | All `27` tables + indexes verified in PostGIS and constraint tests green. |
| **Risks** | Foreign key creation cycles (`conversations.last_message_id` nullable unlinked or deferred properly — verified safe cleanly). |

#### `TASK-009`: Media Upload Pipeline (Cloudflare R2 Presign + EXIF Verification)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-009` — [`15_BACKEND_MEDIA_UPLOAD_PIPELINE.md`](../../prompts/development/15_BACKEND_MEDIA_UPLOAD_PIPELINE.md) |
| **Objective** | Implement `MediaModule` (`POST /media/presign`, `POST /media/confirm`, `PENDING` cleanup cron) backed by S3-compatible R2 client & privacy-mandatory EXIF GPS check. |
| **Dependencies** | `TASK-007` (**Requires Sign-Off:** `TRD ADR-008` Cloudflare R2 vs S3 credentials). |
| **Scope** | `MediaController`, `MediaService`, `R2StorageAdapter` (mockable adapter interface for tests), presigned `120s` PUT generator (`jpeg/png/webp`, `<= 5 MB`), confirm flow performing magic-byte header + EXIF verification/strip (`sharp` or metadata check) -> marking `ACTIVE`, and `24h` unconfirmed cleanup job. |
| **Exclusions** | No mobile image cropper UI (`TASK-020`). |
| **Mobile / Backend Files** | `apps/api/src/modules/media/*`. |
| **DB / API Changes** | Uses `media_assets` table; exposes `POST /api/v1/media/presign` & `/confirm`. |
| **UI References** | Supports `SCR-ONB-01`, `SCR-PRO-03`, `SCR-CRT-01` uploads. |
| **Acceptance Criteria** | Non-image MIME or `> 5 MB` fails `400`; non-owner confirming another user's `assetId` fails `403`; EXIF-tagged JPEG upload is stripped cleanly or rejected before `ACTIVE`. |
| **Tests** | Unit + Supertest integration tests mocking R2 S3 adapter validating size/MIME checks, IDOR ownership, and EXIF stripping. |
| **Manual Verification** | Test presign -> PUT upload -> confirm round-trip against R2 dev bucket. |
| **Definition of Done** | All media API & EXIF privacy tests pass cleanly. |
| **Risks** | Binary dependencies for server image stripping on Windows/Linux (prefer pure JS/WASM `sharp` or EXIF byte scrubber tested cross-platform). |

---

### Phase 3 — Authentication

#### `TASK-010`: Backend Authentication, 18+ Gate, Email OTP & Rotating Sessions
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-010` — [`16_BACKEND_AUTH_AND_OTP.md`](../../prompts/development/16_BACKEND_AUTH_AND_OTP.md) |
| **Objective** | Implement `AuthModule` & `UsersModule` core registration, `18+` DPDP age gate, Redis Email OTP verification, Argon2id login, rotating refresh tokens with reuse revocation, recovery, and `/auth/me`. |
| **Dependencies** | `TASK-007`. |
| **Scope** | `AuthController`, `AuthService`, `OtpService`, `TokenService`, `EmailAdapter` (console/dev logger in local, SMTP/Resend adapter ready), `POST /auth/register`, `verify-otp`, `resend-otp`, `login`, `refresh`, `logout`, `forgot-password`, `reset-password`, `change-password`, `GET /auth/me`. |
| **Exclusions** | Account deletion erasure job (`TASK-040`), OAuth/SMS OTP (`[Phase 2]`). |
| **Mobile / Backend Files** | `apps/api/src/modules/auth/*`, `apps/api/src/modules/users/users.module.ts`. |
| **DB / API Changes** | Uses `users`, `user_sessions`, `user_profiles`, `notification_preferences`, Redis `otp:*` & `auth:revoked:jti:*`; exposes `10` Auth endpoints (`BACKEND_SCHEMA_API §11.1`). |
| **UI References** | Drives `SCR-AUTH-01..07`. |
| **Acceptance Criteria** | Age `< 18` at signup returns `422 AGE_UNDER_18` saving **zero** DB rows; `5` wrong OTP entries lock code; `60s` resend cooldown enforced; presenting a previously rotated refresh token revokes the entire `token_family_id` (`401 TOKEN_REUSE_DETECTED`); `forgot-password` returns identical `200` regardless of email existence. |
| **Tests** | Comprehensive `Supertest` suite against real Postgres & Redis covering registration, `<18` block, OTP expiry/lockout, token reuse revocation, suspension block, and session reset on password recovery. |
| **Manual Verification** | Register seed test user via cURL/Postman, read OTP from local dev log adapter, verify, login, rotate refresh token. |
| **Definition of Done** | All positive + negative auth tests pass with `0` PII leaked in logs. |
| **Risks** | Redis unavailability bypassing OTP (verified fail-closed `503`). |

#### `TASK-011`: Mobile API Client, Single-Flight 401 Refresh & Auth Gate
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-011` — [`17_MOBILE_API_CLIENT_AND_AUTH_STORE.md`](../../prompts/development/17_MOBILE_API_CLIENT_AND_AUTH_STORE.md) |
| **Objective** | Build typed mobile REST client, Zustand auth/offline stores, `expo-secure-store` token persistence, single-flight 401 refresh interceptor, TanStack Query persistence, and Expo Router auth/onboarding gate. |
| **Dependencies** | `TASK-003`, `TASK-005`, `TASK-010`. |
| **Scope** | `src/shared/api/client.ts` (correlation `X-Request-Id`, normalized error parser, concurrent 401 single-flight refresh lock), `src/features/auth/store/authStore.ts` (access JWT in RAM only; refresh token strictly in `expo-secure-store`), TanStack Query offline hydration setup, NetInfo offline listener, and `app/_layout.tsx` routing guard (`Unauth -> Auth`, `Unverified -> OTP`, `Incomplete Onboarding -> Step 1`, `Ready -> Tabs` + deep-link target stash). |
| **Exclusions** | Individual Auth visual screens (`TASK-012`). |
| **Mobile / Backend Files** | `apps/mobile/src/shared/api/*`, `src/features/auth/store/*`, `src/shared/store/uiStore.ts`, `app/_layout.tsx`, Jest MSW test mocks. |
| **DB / API Changes** | Consumes `/auth/refresh` & `/auth/me`. |
| **UI References** | `APP_FLOW §2.2 & §3`, `TRD §5.3–5.5`. |
| **Acceptance Criteria** | `5` parallel API requests receiving `401` trigger **only 1** `/auth/refresh` call and replay cleanly; refresh failure wipes `expo-secure-store`, clears Query cache, and routes cleanly to Sign In with `"Session expired"` flag; offline status triggers global banner cleanly. |
| **Tests** | Jest + **MSW** tests proving single-flight refresh queueing, failed-refresh logout wipe, and unauthenticated route redirect preservation. |
| **Manual Verification** | Force short JWT expiry locally and verify seamless silent background refresh across tab switches. |
| **Definition of Done** | MSW integration tests green; zero tokens written to AsyncStorage or Zustand persistence. |
| **Risks** | Race between Expo Router initial mount and async `SecureStore.getItemAsync` (`SplashScreen.preventAutoHideAsync` handles cleanly). |

#### `TASK-012`: Mobile Auth Screens (`SCR-AUTH-01..07`)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-012` — [`18_MOBILE_AUTH_SCREENS.md`](../../prompts/development/18_MOBILE_AUTH_SCREENS.md) |
| **Objective** | Implement all `7` Authentication & Launch screens faithfully matching `UI_UX_BRIEF §12.1` including the new DPDP `18+` restriction screen (`SCR-AUTH-07`). |
| **Dependencies** | `TASK-005`, `TASK-010`, `TASK-011`. |
| **Scope** | `SCR-AUTH-01` (Splash), `SCR-AUTH-02` (Welcome 3-slide carousel), `SCR-AUTH-03` (Sign Up: Name, Email, DOB `18+` picker, Neighborhood dropdown, Password, Terms checkbox — **no Google/Phone UI**), `SCR-AUTH-04` (6-box Space Mono OTP + 60s countdown + attempt errors), `SCR-AUTH-05` (Sign In + session expiry/suspension banner), `SCR-AUTH-06` (Forgot & Reset Password), `SCR-AUTH-07` (`18+ Only` calm DPDP notice), Terms/Privacy viewer modal. |
| **Exclusions** | Profile Setup Steps `1–4` (`TASK-020`). |
| **Mobile / Backend Files** | `apps/mobile/app/(auth)/*`, `apps/mobile/src/features/auth/api/*`, `schemas/*`, `components/*`. |
| **DB / API Changes** | Calls `/auth/register`, `/verify-otp`, `/resend-otp`, `/login`, `/forgot-password`, `/reset-password`, `/locations/neighborhoods`. |
| **UI References** | `UI_UX_BRIEF §12.1` (`SCR-AUTH-01..07`), Stitch `splash`, `welcome`, `sign_up`, `otp_verification`, `sign_in`, `forgot/reset_password`. |
| **Acceptance Criteria** | Sign Up form preserves inputs on network errors; `<18` DOB routes straight to `SCR-AUTH-07` discarding form PII; 6-digit OTP supports clipboard paste & OS autofill; loading/error/disabled states verified across all screens; horizontal padding standardized to `16dp`. |
| **Tests** | RNTL component/integration tests mocking auth API covering valid signup -> OTP, `<18` rejection screen, invalid login `401`, OTP lockout, and `Resend` timer. |
| **Manual Verification** | Complete end-to-end Sign Up + OTP + Password Reset flow on Dev Build emulator against running local NestJS server. |
| **Definition of Done** | All `7` auth screens interactive end-to-end, accessible (`>= 48dp` targets), RNTL tests passing. |
| **Risks** | DatePicker UX differences across iOS spinner vs Android Material calendar (abstract inside `PickerField` cleanly). |

---

### Phase 4 — User Profiles

#### `TASK-013`: Backend Profiles, Interests & Neighborhood Resolution APIs
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-013` — [`19_BACKEND_PROFILES_INTERESTS_LOCATIONS.md`](../../prompts/development/19_BACKEND_PROFILES_INTERESTS_LOCATIONS.md) |
| **Objective** | Implement `LocationModule`, `InterestsModule`, and `ProfilesModule` covering neighborhoods, Redis-cached interests, own profile completion & edits, and privacy/block-enforced public profiles. |
| **Dependencies** | `TASK-008`, `TASK-009`, `TASK-010`. |
| **Scope** | `GET /locations/neighborhoods` (Redis cached), `POST /locations/resolve-neighborhood` (PostGIS nearest centroid lookup **without storing or logging lat/lng**), `GET /interests` (Redis cached), `GET /profiles/me` (computes `profileCompletionPct` `40–100%`), `PATCH /profiles/me`, `PATCH /profiles/me/preferences`, `PUT /profiles/me/interests` (min 3), `POST /profiles/me/complete`, `GET /profiles/:userId` (strips email/DOB/GPS, enforces `user_blocks` returning `404` & `SHARED_CONTEXT_ONLY` limited view). |
| **Exclusions** | Co-participant mutual activity query accuracy improves cleanly when `ActivitiesModule` lands (`TASK-019` exposes clean interface/service count). |
| **Mobile / Backend Files** | `apps/api/src/modules/locations/*`, `interests/*`, `profiles/*`. |
| **DB / API Changes** | Serves `neighborhoods`, `interests`, `user_profiles`, `user_interests`; exposes `9` REST endpoints (`BACKEND_SCHEMA_API §11.2`). |
| **UI References** | `SCR-ONB-01..04`, `SCR-PRO-01`, `SCR-PRO-03`, `SCR-PPL-01`, `SCR-EXP-03`. |
| **Acceptance Criteria** | Attempting `/profiles/me/complete` with `<3` interests fails `422`; attaching another user's `avatarAssetId` fails `403`; blocked peer calling `GET /profiles/:userId` receives uniform `404 PROFILE_UNAVAILABLE`; public DTO contains zero email, DOB, or GPS keys. |
| **Tests** | Supertest + Postgres/PostGIS integration tests for `<3` interests, IDOR avatar rejection, `CITY_MEMBERS` vs `SHARED_CONTEXT_ONLY` masking, block `404`, and `resolve-neighborhood` Pune bounds. |
| **Manual Verification** | Verify Redis cache warm/invalidation for `/interests` & `/neighborhoods`; check logs confirm zero `lat/lng` logged. |
| **Definition of Done** | All Profile/Interest/Location endpoints pass integration & DTO-whitelist leak checks. |
| **Risks** | Circular dependency between `ProfilesModule` and `ActivitiesModule` (avoid via `forwardRef` or querying `activity_participants` via exported `ParticipationReadService` cleanly in `TASK-019`). |

#### `TASK-014`: Mobile 4-Step Onboarding Wizard & Neighborhood Picker
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-014` — [`20_MOBILE_ONBOARDING_FLOW.md`](../../prompts/development/20_MOBILE_ONBOARDING_FLOW.md) |
| **Objective** | Implement the compressed 4-step Onboarding flow (`SCR-ONB-01..04`), local photo cropper/EXIF stripper + R2 upload, `PrePermissionModal` location prompt, and reusable `SCR-EXP-03` Neighborhood Picker. |
| **Dependencies** | `TASK-005`, `TASK-009`, `TASK-012`, `TASK-013`. |
| **Scope** | `ImagePickerCropModal` (`1024×1024` WebP/JPEG compression + EXIF removal via `expo-image-manipulator`), `SCR-ONB-01` (Name, Photo/Initials skip, Bio + Pune starter chips), `SCR-ONB-02` (`>= 3` interest grid), `SCR-ONB-03` (Pune neighborhoods + radius `2/5/10/20 km` + optional `Use current neighborhood` pre-prompt with calm permission-denied fallback), `SCR-ONB-04` (Public card preview + optional expandable group/availability prefs -> `/complete`), and reusable `SCR-EXP-03` Locality Picker sheet. |
| **Exclusions** | Push permission prompt (fires lazily after first Activity Join/Create per `APP_FLOW §15`). |
| **Mobile / Backend Files** | `apps/mobile/app/(onboarding)/*`, `src/features/profile/components/*`, `hooks/*`, `src/shared/components/ImagePickerCropModal.tsx`. |
| **DB / API Changes** | Calls `/media/presign`, `/media/confirm`, `/interests`, `/locations/*`, `/profiles/me/*`. |
| **UI References** | `UI_UX_BRIEF §12.1` (`SCR-ONB-01..04`) & `§12.2` (`SCR-EXP-03`), Stitch `setup_*` (`Step X of 4`, omitting steps 5–9). |
| **Acceptance Criteria** | Photo skip renders `#E0E1F4` initials cleanly; `<3` interests disables `Continue`; denying OS location permission displays calm fallback toast (`"Using selected area: Baner"`) without modal nag loops; Step 4 completion unlocks Tab 1 Home cleanly. |
| **Tests** | RNTL tests covering 3-interest minimum guard, Step 4 preview masking, and GPS permission-denied state. |
| **Manual Verification** | Run Steps `1–4` end-to-end on emulator including photo gallery upload -> R2 confirm & location denial fallback. |
| **Definition of Done** | Verified newcomer finishes onboarding in `< 2 minutes` and lands on Home. |
| **Risks** | `expo-image-manipulator` EXIF behavior across Android/iOS (re-encoding JPEG/WebP via manipulator strips GPS EXIF headers; add automated EXIF metadata test on uploaded binary). |

#### `TASK-015`: Mobile Own Profile Hub & Edit Profile Screens (`SCR-PRO-01`, `SCR-PRO-03`)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-015` — [`21_MOBILE_PROFILE_AND_EDIT_SCREENS.md`](../../prompts/development/21_MOBILE_PROFILE_AND_EDIT_SCREENS.md) |
| **Objective** | Implement Tab 5 `My Profile Hub` (`SCR-PRO-01`) and `Edit Profile & Preferences` (`SCR-PRO-03`) with live self-preview toggle and completion prompt bar. |
| **Dependencies** | `TASK-014`. |
| **Scope** | `SCR-PRO-01` (Illustrated teal sky banner, Brand pill + Settings gear, `80dp` overlapping avatar + camera badge, `3`-col `Activities | Communities | Connections` stat tiles, `Profile Completion` progress card if `<100%`, quick links to `Saved Plans` & `Safety Centre`, embedded `Upcoming / Created / Past` stub linked to `TASK-022`), `SCR-PRO-03` (Edit photo, name, bio, `>= 3` interests, locality, social/availability prefs, dirty-check discard dialog, `"Preview"` public card mode). |
| **Exclusions** | Full `My Activities` tabs (`TASK-022`), Settings sub-screens (`TASK-043`). |
| **Mobile / Backend Files** | `apps/mobile/app/(tabs)/profile.tsx`, `app/profile/edit.tsx`, `src/features/profile/*`. |
| **DB / API Changes** | Consumes `GET /profiles/me`, `PATCH /profiles/me`, `PATCH /profiles/me/preferences`, `PUT /profiles/me/interests`. |
| **UI References** | `UI_UX_BRIEF §12.6` (`SCR-PRO-01`, `SCR-PRO-03`), Stitch `profile/code.html` (fixed Tab 4 = `Inbox`, added Saved & Safety shortcuts). |
| **Acceptance Criteria** | Tab 4 remains `Inbox` (never `Groups`); Profile Completion progress bar updates live when optional preferences are added; `Save` disabled when `< 3` interests or unchanged inputs; works read-only from cached Query offline. |
| **Tests** | RNTL tests covering completion percentage card hiding at `100%`, dirty form back warning, and edit validation. |
| **Manual Verification** | Edit bio/photo/preferences and verify changes persist across app restart. |
| **Definition of Done** | Profile Tab & Edit flows complete, offline cache verified. |
| **Risks** | Avatar cache staleness after re-upload (use unique UUID asset keys from R2 so `expo-image` updates immediately without cache-busting hacks). |

---

### Phase 5 — Home and Discovery

#### `TASK-016`: Backend Home Feed Scoring & Explore Search/Filter Engine
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-016` — [`22_BACKEND_DISCOVERY_HOME_AND_EXPLORE.md`](../../prompts/development/22_BACKEND_DISCOVERY_HOME_AND_EXPLORE.md) |
| **Objective** | Implement `DiscoveryModule` (`HomeFeedService` + `ExploreService`) executing deterministic scoring (`PRD §14.4`), keyword search, multi-filter + sort options, block isolation, rounded distance (`0.5 km`), and masked meetup gates. |
| **Dependencies** | `TASK-008`, `TASK-013`. |
| **Scope** | `GET /api/v1/discovery/home` (Today/Tonight, Deterministic Score `(3 * interestMatches) + proximity + urgency + availability + hostTrust` + cold-start fallback, Nearby, Trending, Seed Communities preview strip, `unreadNotificationsCount`) and `GET /api/v1/discovery/explore` (`q`, `categorySlug`, `dateWindow`, `fromDate/toDate`, `neighborhoodId`, `radiusKm`, `costType`, `vibe`, `matchInterests`, `joinRule`, `sort`, cursor pagination `limit <= 50`). |
| **Exclusions** | Map viewport PostGIS endpoints (`TASK-026`), Saved bookmarks (`TASK-042`). |
| **Mobile / Backend Files** | `apps/api/src/modules/discovery/*` (`discovery.controller.ts`, `home-feed.service.ts`, `explore.service.ts`, `dto/*`). |
| **DB / API Changes** | Uses `activities`, `neighborhoods`, `activity_categories`, `user_interests`, `communities`, `user_blocks`, `saved_activities`. |
| **UI References** | Powers `SCR-HOME-01` & `SCR-EXP-01`. |
| **Acceptance Criteria** | `meeting_point_instructions` NEVER appears in Home or Explore responses; blocked hosts & `moderation_paused = TRUE` activities never appear; `start_time <= NOW() - 30m` hidden; distance rounded cleanly to `0.5 km` increments; cold-start fallback works with zero matched interests. |
| **Tests** | Real Postgres+PostGIS integration tests verifying deterministic recommendation ranking order, dateWindow IST boundaries (`today/tonight/weekend`), block filtering, and cursor stability without duplicates. |
| **Manual Verification** | Call `/discovery/home` & `/discovery/explore` across seeded Pune localities (`Baner`, `Koregaon Park`). |
| **Definition of Done** | `P95` local query latency `< 100ms` verified via `EXPLAIN ANALYZE`; integration suite passes. |
| **Risks** | `Today/Tonight` timezone off-by-one UTC bugs around midnight (explicitly anchor window filtering cleanly to `Asia/Kolkata` `IST` midnight!). |

#### `TASK-017`: Mobile Activity Card System (5 Variants) & Home Feed (`SCR-HOME-01`)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-017` — [`23_MOBILE_ACTIVITY_CARDS_AND_HOME.md`](../../prompts/development/23_MOBILE_ACTIVITY_CARDS_AND_HOME.md) |
| **Objective** | Build all `5` `<ActivityCard />` design-system variants and implement the `Home Feed` (`SCR-HOME-01`) matching the illustrated Pune hero & overlapping white sheet layout. |
| **Dependencies** | `TASK-005`, `TASK-014`, `TASK-016`. |
| **Scope** | `ActivityCard` component (`HomeFeedRow`, `ExploreResultCard`, `MapPreviewCard`, `SavedBookmarkCard`, `OrganizerDashboardCard` adhering to `<= 4` points, zero `4.9★` ratings, `14dp` thumbnails, `44dp` Spot Ring), `CommunityCard`, and `SCR-HOME-01` (`IllustratedHero`, `EXTROLY` pill, `Pune · Locality` selector -> `SCR-EXP-03`, Bell icon, SearchBar trigger, `4`-col Category strip, Today/Recommended/Nearby/Trending/Communities sections, Pull-to-Refresh, Skeletons, Empty Radius recovery, Offline cache banner). |
| **Exclusions** | Bookmark persistence API (`TASK-042` wires final toggle; UI prop ready cleanly). |
| **Mobile / Backend Files** | `apps/mobile/src/shared/components/ActivityCard.tsx`, `CommunityCard.tsx`, `apps/mobile/app/(tabs)/index.tsx`, `src/features/home/*`. |
| **DB / API Changes** | Consumes `GET /api/v1/discovery/home`. |
| **UI References** | `UI_UX_BRIEF §12.2` (`SCR-HOME-01`) & `§13` (`Activity Card System`), Stitch `home/code.html` (excluding `Suggested People` Phase 2). |
| **Acceptance Criteria** | Cards display max 4 clean fields & `<= 2` tags; `Home` tab re-tap scrolls cleanly to top; empty neighborhood radius displays `"Expand to 15 km"` & `"Create a plan"`; offline displays cached Home feed cleanly under `OfflineStatusBanner`. |
| **Tests** | RNTL tests verifying all `5` card variants, combined `accessibilityLabel` formatting, empty state recovery CTAs, and pull-to-refresh invalidation. |
| **Manual Verification** | Browse seeded Pune feed on emulator, switch neighborhood via `SCR-EXP-03` and watch feed re-score. |
| **Definition of Done** | `Home` screen & reusable cards pass RNTL & visual parity audit. |
| **Risks** | Hero image over-brightening white headline text (enforce `scrimHero` overlay `#2C3134` at `70%` opacity). |

#### `TASK-018`: Mobile Explore List, Search, Filter & Sort Sheets (`SCR-EXP-01`)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-018` — [`24_MOBILE_EXPLORE_LIST_AND_FILTERS.md`](../../prompts/development/24_MOBILE_EXPLORE_LIST_AND_FILTERS.md) |
| **Objective** | Implement `Explore — List & Search` (`SCR-EXP-01`), shared Zustand filter state, `FilterBottomSheet`, and `SortBottomSheet` with infinite cursor pagination. |
| **Dependencies** | `TASK-017`. |
| **Scope** | `useExploreFilterStore` (Zustand UI state shared with upcoming Map view), `SCR-EXP-01` (sticky SearchBar `300ms` debounce, `List | Map` toggle shell ready for Map tab integration, horizontal active filter chip strip, Communities directory entry banner, infinite `FlatList` cursor pagination, preserved scroll position on back navigation), `FilterBottomSheet` (`Category`, `Date`, `Distance`, `My Interests`, `Cost Type`, `Vibe` + live count button), `SortBottomSheet` (`Recommended`, `Soonest`, `Nearest`, `Spots Filling Fast`), `"Start this plan yourself"` empty recovery pre-filling Create Wizard. |
| **Exclusions** | Mapbox canvas rendering (`TASK-027`). |
| **Mobile / Backend Files** | `apps/mobile/app/(tabs)/explore.tsx`, `src/features/explore/*`, `src/shared/components/FilterBottomSheet.tsx`, `SortBottomSheet.tsx`. |
| **DB / API Changes** | Consumes `GET /api/v1/discovery/explore`. |
| **UI References** | `UI_UX_BRIEF §12.2` (`SCR-EXP-01`), Stitch `explore`, `filter_bottom_sheet`, `sort_results`, `activity_search_empty_state`. |
| **Acceptance Criteria** | Search preserves text on error; clearing single filter chip refreshes smoothly; `0` results triggers `"Start this plan yourself"` passing searched query/category into `Create` store; bottom tabs clear by `96dp`. |
| **Tests** | Jest/RNTL tests verifying debounce behavior, filter chip reset, empty-to-create pre-fill navigation, and cursor pagination appending. |
| **Manual Verification** | Test multi-filter combinations (`Cafes + This Weekend + Free + Within 5 km`) on emulator against seeded backend. |
| **Definition of Done** | Zero filter state loss across `SCR-EXP-01 -> SCR-ACT-01 -> Back`; RNTL suite passes. |
| **Risks** | Rapid typing + filter commits causing stale UI flash (TanStack Query key includes full serialized filter DTO cleanly). |

---

### Phase 6 — Activity Details and Participation

#### `TASK-019`: Backend Activity Detail, Atomic Join, Request Withdraw & Leave APIs
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-019` — [`25_BACKEND_ACTIVITY_DETAIL_AND_PARTICIPATION.md`](../../prompts/development/25_BACKEND_ACTIVITY_DETAIL_AND_PARTICIPATION.md) |
| **Objective** | Implement `ActivitiesModule` detail endpoint (`9`-state conditional response + gate masking), `My Activities` list, Participant list, and ACID pessimistic-locked `Join`, `Request`, `Withdraw`, and `Leave` endpoints. |
| **Dependencies** | `TASK-008`, `TASK-013`. |
| **Scope** | `GET /activities/me` (`upcoming | created | past`), `GET /activities/:id` (evaluates viewer participation, pending status, Host flag, block `404`, and **returns `meetingPointInstructions` strictly if Host or `CONFIRMED`**), `GET /activities/:id/participants` (Host also receives `pendingRequests`), `POST /activities/:id/join` (`SELECT ... FOR UPDATE` Open spot lock + `409 ACTIVITY_FULL` OR `activity_join_requests` `PENDING` insert + `<7d` acct 3-join cap + Group Chat enrollment + `SYSTEM` message), `DELETE /activities/:id/requests/me`, `DELETE /activities/:id/leave` (`<2h` `is_late_cancel`, `FULL -> PUBLISHED` reopen, chat removal). |
| **Exclusions** | Host Approve/Reject/Complete (`TASK-020`), Create/Edit/Cancel (`TASK-023`). |
| **Mobile / Backend Files** | `apps/api/src/modules/activities/activities.controller.ts`, `activities.service.ts`, `participation.service.ts`, `dto/*`. |
| **DB / API Changes** | Reads/mutates `activities`, `activity_participants`, `activity_join_requests`, `conversations`, `conversation_members`, `messages`. |
| **UI References** | `APP_FLOW §7, §9`, `BACKEND_SCHEMA_API §7 & §11.3`. |
| **Acceptance Criteria** | **Concurrency guarantee:** `5` parallel `POST /join` calls on the final spot result in **strictly `1` `201 JOINED` and `4` `409 ACTIVITY_FULL`**; leaving re-opens a `FULL` activity atomically to `PUBLISHED` and removes caller from `conversation_members`; `meetingPointInstructions` stays `null` on unjoined/pending `GET`. |
| **Tests** | Real Postgres `Promise.all` concurrency test, rejoin-after-leave upsert test, `<7d` join-cap test, and Host-removed re-join block (`403`). |
| **Manual Verification** | Join seeded `Open` & `Approval` Pune plans via Postman/cURL and inspect DB spot counts & Group Chat row creation. |
| **Definition of Done** | Race-condition integration suite passes consistently (`10/10` runs). |
| **Risks** | Transaction deadlocks if acquiring locks on `activities` and `conversations` in inconsistent order (always lock `activities` row **first**!). |

#### `TASK-020`: Backend Host Approval Queue, Removal, Completion & Lifecycle Scheduler
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-020` — [`26_BACKEND_ORGANIZER_APPROVAL_AND_LIFECYCLE.md`](../../prompts/development/26_BACKEND_ORGANIZER_APPROVAL_AND_LIFECYCLE.md) |
| **Objective** | Complete `ActivitiesModule` Host management (`Approve`, `Reject`, `Remove Participant`, `Mark Complete` + silent attendance), private `Feedback` submission, and automated lifecycle state scheduler (`IN_PROGRESS`, `EXPIRED`, `COMPLETED`, chat archiving). |
| **Dependencies** | `TASK-019`. |
| **Scope** | `HostOwnershipGuard`, `POST /activities/:id/requests/:reqId/approve` (pessimistic lock, increments spots, adds to Group Chat, auto-expires excess pending requests if `FULL`), `.../reject`, `DELETE /activities/:id/participants/:userId` (`removalReason` mandatory, revokes chat access), `POST /activities/:id/complete` (`now >= startTime`, optional silent `Attended/No-show` marks updating trust stats), `POST /activities/:id/feedback`, and `ActivityLifecycleService` `@Cron` jobs transitioning states & emitting domain events (`T+2h` feedback trigger ready for Phase 12). |
| **Exclusions** | Notification push dispatch implementation (`TASK-037` consumes emitted domain events!). |
| **Mobile / Backend Files** | `apps/api/src/modules/activities/guards/host-ownership.guard.ts`, `activity-lifecycle.service.ts`, `feedback.service.ts`, `activities.controller.ts`. |
| **DB / API Changes** | Mutates `activity_join_requests`, `activity_participants`, `activity_feedback`, `activities.status/archived_at`. |
| **UI References** | `APP_FLOW §10`, `BACKEND_SCHEMA_API §7.2 & §11.3`. |
| **Acceptance Criteria** | Approving last spot auto-marks other `PENDING` requests `'EXPIRED_FULL'`; Host cannot remove self (`400`); scheduler transitions solo unpaid/unjoined plan to `EXPIRED` cleanly after `start + 30m` and multi-person plan from `IN_PROGRESS -> COMPLETED` at `end_time`; feedback submission enforces `UNIQUE (activity_id, user_id)`. |
| **Tests** | Integration suite testing concurrent Host Approve vs User Leave, auto-expiration on `FULL`, duplicate feedback `409`, and lifecycle scheduler tick transitions. |
| **Manual Verification** | Approve seeded pending request and verify attendee gains `meetingPointInstructions` + chat membership. |
| **Definition of Done** | All Host & Lifecycle integration tests pass cleanly. |
| **Risks** | Cron job running overlapping ticks on slow DB (guard updates cleanly via bounded batches + `WHERE status IN (...)` idempotency). |

#### `TASK-021`: Mobile Activity Detail (`SCR-ACT-01`), Directions (`SCR-ACT-03`) & Pre-Join Safety
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-021` — [`27_MOBILE_ACTIVITY_DETAIL_AND_JOIN_UX.md`](../../prompts/development/27_MOBILE_ACTIVITY_DETAIL_AND_JOIN_UX.md) |
| **Objective** | Implement `SCR-ACT-01` (all `9` conditional CTA/state renders), `SafetyChecklistSheet` (shown on first `3` lifetime joins), `Request to Join` intro modal, and gated `SCR-ACT-03` (`Directions & Meeting Point`). |
| **Dependencies** | `TASK-017`, `TASK-019`. |
| **Scope** | `app/activities/[id]/index.tsx` (`SCR-ACT-01`: Hero + `AvatarStack` + Schedule/Venue Card + Conditional Locked vs Unlocked Gate Card + Host Verified track record **without star ratings** + `9`-state Sticky Footer + Overflow `Report / Meet Safely / Emergency Info` + Blocked `Unavailable` view), `SafetyChecklistSheet` (`lifetime_joins < 3`), `RequestJoinSheet` (`<= 140` chars), `409 ACTIVITY_FULL` sheet (`Save / Browse similar`), `Leave` `ConfirmDialog` (`<2h` warning), and `app/activities/[id]/directions.tsx` (`SCR-ACT-03`: Mini Mapbox gate pin + copy address + native Google/Apple Maps URI). |
| **Exclusions** | Participant Roster/Host Request Queue (`TASK-022`), Edit/Cancel screens (`TASK-025`). |
| **Mobile / Backend Files** | `apps/mobile/app/activities/[id]/index.tsx`, `directions.tsx`, `src/features/activities/api/*`, `hooks/*`, `components/*`. |
| **DB / API Changes** | Consumes `GET /activities/:id`, `POST /join`, `DELETE /requests/me`, `DELETE /leave`. |
| **UI References** | `UI_UX_BRIEF §12.3` (`SCR-ACT-01`, `SCR-ACT-03`) & `APP_FLOW §7.2` matrix, Stitch `activity_detail` (strip `4.9★` & Waitlists). |
| **Acceptance Criteria** | Unjoined users never see `meetingPointInstructions` or `Directions`; tapping `Join plan` when `lifetimeJoinsCount < 3` intercepts via `SafetyChecklistSheet`; confirmed join unlocks exact gate + `"Open Activity Chat"` immediately; blocked user sees generic `"Plan unavailable"`. |
| **Tests** | RNTL tests covering all `9` sticky-footer conditional states, first-3 safety gate intercept, and `409` race modal. |
| **Manual Verification** | Walk through Open Join, Approval Request -> Pending -> Withdraw, and Leave Plan on emulator. |
| **Definition of Done** | `SCR-ACT-01` & `SCR-ACT-03` interactive across all `9` states, RNTL suite green. |
| **Risks** | Deep-linking into `directions` without confirmation (`403` guard smoothly redirects back to `SCR-ACT-01`). |

#### `TASK-022`: Mobile Participants, Host Approval Queue, Completion Recap & My Activities
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-022` — [`28_MOBILE_PARTICIPANTS_AND_HOST_QUEUE.md`](../../prompts/development/28_MOBILE_PARTICIPANTS_AND_HOST_QUEUE.md) |
| **Objective** | Implement **Missing-in-Stitch Host Pending Requests Queue** inside `SCR-ACT-02`, Host Mark Complete + Private Feedback (`SCR-ACT-04`), and full 3-tab `My Activities` (`SCR-PRO-02`). |
| **Dependencies** | `TASK-015`, `TASK-020`, `TASK-021`. |
| **Scope** | `app/activities/[id]/participants.tsx` (`SCR-ACT-02`: Confirmed list + Host-only `Pending Requests` cards with Shared Interests, Intro Note, `Approve / Decline`, and `Remove Participant` reason modal), `app/activities/[id]/recap.tsx` (`SCR-ACT-04`: Host silent `Attended / No-show` toggles + Participant 3-pill private feedback + 1-tap `Connect` list — zero star ratings), and `app/profile/my-activities.tsx` (`SCR-PRO-02`: `Upcoming | Created | Past` using `OrganizerDashboardCard` pending badges). |
| **Exclusions** | Connection & Chat screen implementations wired gracefully via route placeholders (`TASK-030` / `TASK-034`). |
| **Mobile / Backend Files** | `apps/mobile/app/activities/[id]/participants.tsx`, `recap.tsx`, `apps/mobile/app/profile/my-activities.tsx`, `src/features/activities/components/PendingRequestCard.tsx`, `FeedbackForm.tsx`. |
| **DB / API Changes** | Consumes `GET /participants`, `GET /activities/me`, `POST /approve`, `POST /reject`, `DELETE /participants/:userId`, `POST /complete`, `POST /feedback`. |
| **UI References** | `UI_UX_BRIEF §12.3` (`SCR-ACT-02`, `SCR-ACT-04`) & `§12.6` (`SCR-PRO-02`) & `§21` Missing Design #1 & #3. |
| **Acceptance Criteria** | Non-host never sees `Pending Requests` tab or `Remove` options; approving last spot automatically closes remaining pending cards cleanly; Hosts see clear privacy caption `"Private trust metric only"` on attendance switches. |
| **Tests** | RNTL tests covering Host Queue Approve/Decline UI state, Remove dialog reason requirement, and My Activities tab empty states. |
| **Manual Verification** | Test Host account approving a second test account's request and marking a started activity `Complete`. |
| **Definition of Done** | `SCR-ACT-02`, `SCR-ACT-04`, and `SCR-PRO-02` fully functional and verified. |
| **Risks** | None significant; optimistic approve rollback if `409 FULL` occurs concurrently. |

---

### Phase 7 — Activity Creation and Management

#### `TASK-023`: Backend Activity Create, Publish, Edit, Cancel & Public-Venue Guardrails
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-023` — [`29_BACKEND_ACTIVITY_CREATE_EDIT_CANCEL.md`](../../prompts/development/29_BACKEND_ACTIVITY_CREATE_EDIT_CANCEL.md) |
| **Objective** | Implement `POST /activities` (`DRAFT`/`PUBLISHED` + `Idempotency-Key` + atomic Host spot & Group Chat), `PATCH /activities/:id` (capacity floor & impact alert confirmation), `POST /activities/:id/cancel` (reason + reliability flag), and `DELETE /activities/:id` (draft discard). |
| **Dependencies** | `TASK-009`, `TASK-019`. |
| **Scope** | `ActivitiesService.create` (`Idempotency-Key` 5m Redis cache, `isPublicVenueConfirmed === true`, residential regex blocklist -> `422 RESIDENTIAL_VENUE_DETECTED`, Pune bounding-box check, schedule `>= +30m` & `<= +60d`, new-account `<7d` max 1 active plan, `late_cancel` restriction check, atomic `activities + HOST row + conversations + conversation_members` commit), `.update` (reject reducing `maxParticipants < joinedCount`, require `confirmNotifyParticipants: true` when editing time/venue with `joined > 1`, emit schedule update event & `SYSTEM` chat message), `.cancel` (`<4h` penalty tracking, archive chat `24h`, expire pending requests), `.deleteDraft`. |
| **Exclusions** | Notification push dispatching (`TASK-037`), Map viewport discovery (`TASK-026`). |
| **Mobile / Backend Files** | `apps/api/src/modules/activities/activities.service.ts`, `activities.controller.ts`, `dto/create-activity.dto.ts`, `update-activity.dto.ts`, `cancel-activity.dto.ts`. |
| **DB / API Changes** | Mutates `activities`, `activity_participants`, `activity_join_requests`, `conversations`, `conversation_members`, `messages`, and `user_profiles.late_cancel_count_30d`; adds the rolling `activity_host_cancellations` ledger in migration `0007` and `4` write endpoints. |
| **UI References** | Drives `SCR-CRT-01..05`. |
| **Acceptance Criteria** | Publishing returns `joinedCount: 1` + valid `conversationId`; residential keyword (`"my flat in Wakad"`, `"3BHK"`) returns `422`; duplicate `Idempotency-Key` within 5m returns existing `200`/`201` without double creation; cancelling `<4h` with `>= 2` guests increments `late_cancel_count_30d`; third penalty in 30d sets `hosting_restricted_until`. |
| **Tests** | Supertest + Postgres integration suite testing idempotency key deduplication, residential filter rejection, `joinedCount` capacity floor, `confirmNotifyParticipants` gate, and 3-strike late-cancel throttling. |
| **Manual Verification** | Publish activity via Postman -> check PostgreSQL shows `1` Host participant & active `ACTIVITY_GROUP` conversation. |
| **Definition of Done** | All create/edit/cancel contracts & safety guardrails test green. |
| **Risks** | Overly aggressive residential regex blocking valid Pune place names like `"Flat White Cafe"` (test carefully: match `\bflat\s*(no|number|#|\d)\b` rather than bare `"flat"`!). |

#### `TASK-024`: Mobile 3-Step Create Activity Wizard & Preview (`SCR-CRT-01..04`)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-024` — [`30_MOBILE_CREATE_ACTIVITY_WIZARD.md`](../../prompts/development/30_MOBILE_CREATE_ACTIVITY_WIZARD.md) |
| **Objective** | Implement Zustand single-draft persistence + all 3 guided creation steps and Preview (`SCR-CRT-01..04`) allowing `<90s` Pune plan creation. |
| **Dependencies** | `TASK-005`, `TASK-014`, `TASK-021`, `TASK-023`. |
| **Scope** | `useCreateActivityDraftStore` (Zustand persisted local draft), `app/activities/create/step-1.tsx` (`SCR-CRT-01`: Title, Category, Auto Default Cover illustration + custom EXIF-stripped upload, Description, Join Rule cards, Vibe chips), `step-2.tsx` (`SCR-CRT-02`: Date/Time pickers `>= +30m`, Public-Venue `#FEF3C7` safety banner + inline residential detector warning, Neighborhood + Venue Name/Address + mini Mapbox interactive pin drag + private Meetup Gate note), `step-3.tsx` (`SCR-CRT-03`: Capacity stepper `2–30` `"Host counts as 1"`, Skill Level, Informational Cost `Free | Shared` + no-checkout disclaimer, optional Guidelines & Seed Community picker), `preview.tsx` (`SCR-CRT-04`: full detail preview showing **`1/<max> going`**, `Publish Plan` with `Idempotency-Key`, confirmation modal -> `SCR-ACT-01`). |
| **Exclusions** | Host Edit & Cancel screen (`TASK-025`). |
| **Mobile / Backend Files** | `apps/mobile/app/activities/create/*`, `apps/mobile/src/features/activities/store/createDraftStore.ts`, `components/VenuePinPicker.tsx`. |
| **DB / API Changes** | Consumes `POST /activities`, `POST /media/presign`, `/confirm`. |
| **UI References** | `UI_UX_BRIEF §12.3` (`SCR-CRT-01..04`), Stitch `create_step_1..3` + `preview_activity` (fixed `0/6 -> 1/6`). |
| **Acceptance Criteria** | Back button on Step 1 prompts `"Keep or discard draft?"`; default category cover renders even if user skips photo or offline; Preview strictly displays `1/<N> going`; Publish failure or rate-limit preserves entire form draft cleanly. |
| **Tests** | RNTL tests verifying step validation, residential inline warning, `1/N` host spot count rendering, and draft retention across errors. |
| **Manual Verification** | Create & publish a complete Pune plan on Dev Build emulator (`step-1 -> preview -> live SCR-ACT-01`). |
| **Definition of Done** | Complete Create wizard works smoothly end-to-end with `<= 90s` task time. |
| **Risks** | Embedded mini Mapbox pin drag inside `ScrollView` fighting vertical scroll gestures (lock scroll temporarily during map touch or put pin confirmation in compact full-height modal!). |

#### `TASK-025`: Mobile Host Edit & Cancel Activity Screens (`SCR-CRT-05`)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-025` — [`31_MOBILE_EDIT_AND_CANCEL_ACTIVITY.md`](../../prompts/development/31_MOBILE_EDIT_AND_CANCEL_ACTIVITY.md) |
| **Objective** | Build the **Missing-in-Stitch Host Edit & Cancel Activity Flow (`SCR-CRT-05`)** including participant impact confirmation & mandatory cancellation reason sheet. |
| **Dependencies** | `TASK-023`, `TASK-024`. |
| **Scope** | `app/activities/[id]/edit.tsx`: Pre-populated edit form (`Title`, `Description`, `Meetup Gate` highlighted shortcut, `Schedule/Venue`, `Capacity` stepper min-clamped at `joinedCount`), Impact `ConfirmDialog` (`"Editing time or venue will immediately alert all X joined attendees"` -> passes `confirmNotifyParticipants: true`), and Danger Zone `Cancel Plan` -> `CancelReasonBottomSheet` (`Weather | Emergency | Venue Closed | Low Turnout` + optional note + `<4h` reliability warning). |
| **Exclusions** | None. |
| **Mobile / Backend Files** | `apps/mobile/app/activities/[id]/edit.tsx`, `src/features/activities/components/CancelReasonSheet.tsx`. |
| **DB / API Changes** | Calls `PATCH /activities/:id`, `POST /activities/:id/cancel`. |
| **UI References** | `UI_UX_BRIEF §12.3` (`SCR-CRT-05`) & `§21` Missing Design #2. |
| **Acceptance Criteria** | Stepper `-` refuses to lower capacity below `joinedCount`; saving time/venue change when `joinedCount > 1` displays confirmation dialog before firing `PATCH`; cancelling requires selecting a reason enum cleanly; non-host navigating to `/edit` bounces cleanly back to `SCR-ACT-01`. |
| **Tests** | RNTL tests checking capacity floor guard, impact alert modal trigger on time edit, and Cancel reason validation. |
| **Manual Verification** | Edit meetup note + reschedule a seeded plan with attendees, inspect Activity Chat receives `SYSTEM` notice, then cancel cleanly. |
| **Definition of Done** | Edit & Cancel host flows verified end-to-end against backend alerts. |
| **Risks** | Stale form cache if user opens `/edit` after new attendees joined (always refetch `GET /activities/:id` cleanly on mount). |

---

### Phase 8 — Map Discovery

#### `TASK-026`: Backend PostGIS Map Viewport, Clustering & Preview APIs
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-026` — [`32_BACKEND_POSTGIS_MAP_DISCOVERY.md`](../../prompts/development/32_BACKEND_POSTGIS_MAP_DISCOVERY.md) |
| **Objective** | Implement `GET /api/v1/discovery/map` (bbox `ST_MakeEnvelope` + `ST_SnapToGrid` zoom-out clustering fallback) and `GET /api/v1/discovery/map/:activityId/preview` adhering strictly to location privacy invariants. |
| **Dependencies** | `TASK-016`, `TASK-023`. |
| **Scope** | `MapDiscoveryService`: bounding-box validation (`north > south`, `east > west`, max city span guard), functional geometry `GIST` index query (`&& ST_MakeEnvelope(...)`), active filter support matching `Explore`, auto-switch to `ST_SnapToGrid` cluster mode when zoomed out or count `> 200`, `map/:activityId/preview` DTO omitting `meetingPointInstructions`, zero logging of client `lat/lng`. |
| **Exclusions** | Phase 2 Hotspots heat-layer, Phase 3 Friend live location / Ghost Mode (`locshare:*`). |
| **Mobile / Backend Files** | `apps/api/src/modules/discovery/map-discovery.service.ts`, `dto/map-bounds.dto.ts`, `discovery.controller.ts`. |
| **DB / API Changes** | Serves `GET /discovery/map` & `GET /discovery/map/:id/preview` (`BACKEND_SCHEMA_API §8.2 & §11.4`). |
| **UI References** | Powers `SCR-EXP-02` & `MapPreviewCard`. |
| **Acceptance Criteria** | Inverted bbox fails `400 BBOX_INVALID`; never returns `> 200` markers; never returns `meetingPointInstructions` or user locations; filters (`category`, `dateWindow`, `costType`, `vibe`) produce identical match subsets as `Explore List`. |
| **Tests** | Real Postgres + PostGIS integration tests verifying `GIST` index usage (`EXPLAIN ANALYZE`), `> 200` grid cluster switch, block exclusion on map pins, and strict omission of private gate fields. |
| **Manual Verification** | Query `/discovery/map` with Pune bbox and inspect GeoJSON pin payloads. |
| **Definition of Done** | `P95` PostGIS viewport query `<= 80ms` locally; all spatial & privacy assertions pass. |
| **Risks** | Edge bbox wrapping near antimeridian N/A for Pune India launch (`lat 18..19, lng 73..74.5`); still guard valid WGS84 `[-180..180]`. |

#### `TASK-027`: Mobile EXTROLY Map View (`SCR-EXP-02`), Pins, Clusters & Preview Sheet
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-027` — [`33_MOBILE_EXTROLY_MAP_VIEW.md`](../../prompts/development/33_MOBILE_EXTROLY_MAP_VIEW.md) |
| **Objective** | Implement `SCR-EXP-02` (`EXTROLY Map`) using lazy-mounted `@rnmapbox/maps`, Ice Blue vector styling, Supercluster bubbles, activity marker pills, `MapPreviewCard`, `"Search this area"`, and fallback states. |
| **Dependencies** | `TASK-004`, `TASK-018`, `TASK-026`. |
| **Scope** | Lazy-loaded `MapScreen` inside Explore Tab when `viewMode === 'map'`, Ice Blue Mapbox style / camera anchored to selected Pune neighborhood, GeoJSON `ShapeSource` + native clustering + Cluster List BottomSheet (at max zoom overlap), category/cost Pin Pills (`Free · KP`) + active scale `1.08×` state, floating `"Search this area"` pill (`pan > 1.5 km`), `Near me` FAB triggering `PrePermissionModal` (GPS denied stays smoothly usable!), draggable `MapPreviewCard` (omitting unjoined `Meeting point`/`Directions`), and tile/API error `"Switch to List View"` recovery banner. |
| **Exclusions** | No personal friend dots or Ghost Mode (`[Phase 3]`). |
| **Mobile / Backend Files** | `apps/mobile/src/features/map/*` (`ExploreMapView.tsx`, `MapPreviewCard.tsx`, `ClusterListSheet.tsx`, `hooks/useMapBoundsQuery.ts`). |
| **DB / API Changes** | Consumes `GET /discovery/map` & `/preview`. |
| **UI References** | `UI_UX_BRIEF §12.2` (`SCR-EXP-02`), `§13.1` (`MapPreviewCard`), `§14` (`Map UX`), Stitch `explore_map` + `map_activity_preview`. |
| **Acceptance Criteria** | Zero user avatars/dots rendered on map; denying OS location permission does not show nag loops and centers cleanly on chosen neighborhood; tapping pin renders `MapPreviewCard` -> `"View plan"` -> `SCR-ACT-01`; map mount lazy so Home cold launch budget stays unaffected. |
| **Tests** | Jest/RNTL tests (mocking `@rnmapbox/maps` native module) verifying pin tap preview, cluster sheet rendering, GPS denial fallback, and `"Switch to List View"` tile-error banner. |
| **Manual Verification** | Test panning/zooming across Pune neighborhoods on physical/emulator Dev Build (`expo-dev-client`). |
| **Definition of Done** | Smooth 60 FPS panning, accessible pin/cluster list summaries, zero gate leaks. |
| **Risks** | Native Mapbox build missing `MAPBOX_DOWNLOADS_TOKEN` during local Android Gradle build (verified upfront in `TASK-003` + documented clearly in prompt). |

#### `TASK-028`: Map/List Filter Synchronization & Geospatial Privacy Verification
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-028` — [`34_MAP_FILTER_SYNC_AND_PRIVACY_QA.md`](../../prompts/development/34_MAP_FILTER_SYNC_AND_PRIVACY_QA.md) |
| **Objective** | Wire bidirectional synchronization between `Explore List` (`SCR-EXP-01`), `EXTROLY Map` (`SCR-EXP-02`), `FilterBottomSheet`, and `SCR-ACT-01` back-navigation preservation, plus automated geospatial privacy verification. |
| **Dependencies** | `TASK-018`, `TASK-027`. |
| **Scope** | Unified `useExploreFilterStore` driving both views (`350ms` map idle debounce + shared query filters), seamless List <-> Map segmented toggle retaining search query & chips, Map-level `Empty` (`Zoom out to all Pune` / `Create plan here`), back-stack restoration (returning from `SCR-ACT-01` preserves selected pin/zoom), and end-to-end privacy audit confirming rounded `~0.5 km` distances and omitted gate coordinates. |
| **Exclusions** | None. |
| **Mobile / Backend Files** | `apps/mobile/app/(tabs)/explore.tsx`, `src/features/explore/store/*`, integration test specs. |
| **DB / API Changes** | None. |
| **UI References** | `APP_FLOW §6 & §11`, `UI_UX_BRIEF §14 & §19`. |
| **Acceptance Criteria** | Switching List (`Cafes + Free + Tonight`) -> Map -> Back to List keeps identical chips & results; navigating to `SCR-ACT-01` from `MapPreviewCard` and pressing Back preserves zoom & selection cleanly. |
| **Tests** | RNTL integration test asserting shared Zustand filter state across `List <-> Map` switches & empty map recovery CTA. |
| **Manual Verification** | Filter Explore by `Badminton`, switch to Map, pan across Deccan/Baner, clear filter, switch back to List. |
| **Definition of Done** | Zero state loss between List & Map, all filter/privacy checks passing. |
| **Risks** | Map unmounting losing camera position when toggling to List (`store last camera center/zoom inside Zustand` cleanly!). |

---

### Phase 9 — People and Connections

#### `TASK-029`: Backend Co-Participant Connections Graph APIs
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-029` — [`35_BACKEND_CONNECTIONS_GRAPH.md`](../../prompts/development/35_BACKEND_CONNECTIONS_GRAPH.md) |
| **Objective** | Implement `ConnectionsModule` (`connection_requests`, `user_connections`), strictly enforcing shared activity/community context in MVP, `30d` decline cooldown, `20/24h` rate limits, bidirectional `user_a < user_b` uniqueness, and locking 1:1 chats on disconnect. |
| **Dependencies** | `TASK-013`, `TASK-019`, `TASK-041` soft ref (`communities` check ready; can inspect `community_members` table directly!). |
| **Scope** | `ConnectionsController`, `ConnectionsService`: `POST /connections/requests` (verify shared activity participant OR shared community membership + no block + not already connected + `cooldown_until < NOW()`, rate-limit `20/24h`), `GET /connections/requests` (`received | sent`), `DELETE /connections/requests/:id`, `POST .../accept` (atomic `user_connections` insert with `LEAST/GREATEST`), `POST .../decline` (silent `30d` cooldown, zero negative push alert!), `GET /connections` (`q` name search + `mutualPlansCount`), `DELETE /connections/:userId` (remove & lock `DIRECT` conversation if exists). Also refine `ProfilesService.getPublicProfile` mutual activity count cleanly! |
| **Exclusions** | Global standalone People Search `GET /people/discover` (`[Phase 2]`). |
| **Mobile / Backend Files** | `apps/api/src/modules/connections/*`, update `apps/api/src/modules/profiles/profiles.service.ts`. |
| **DB / API Changes** | Uses `connection_requests`, `user_connections`, `conversations`; adds `7` endpoints (`BACKEND_SCHEMA_API §11.5`). |
| **UI References** | Powers `SCR-PPL-01` & `SCR-PPL-02`. |
| **Acceptance Criteria** | Attempting to connect with a user lacking shared activity/community fails `403 NO_SHARED_CONTEXT`; mirror simultaneous requests cannot duplicate due to `LEAST/GREATEST` partial unique index; declining sets `30d` cooldown silently without alerting requester; removing connection locks existing 1:1 `DIRECT` chat immediately. |
| **Tests** | Supertest + Postgres integration suite verifying shared-context rule, mirror-request collision prevention, decline cooldown `409`, and silent decline (`0` notification created for requester). |
| **Manual Verification** | Connect two seeded co-participants and inspect canonical ordered `user_connections` row. |
| **Definition of Done** | All `7` connection APIs & anti-cold-DM privacy checks pass cleanly. |
| **Risks** | Querying mutual activity count accurately without exposing hidden/cancelled plans (count shared `COMPLETED` or active `CONFIRMED` plans excluding deleted/blocked). |

#### `TASK-030`: Mobile Public Profile & Connections Manager (`SCR-PPL-01`, `SCR-PPL-02`)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-030` — [`36_MOBILE_PROFILES_AND_CONNECTIONS_UI.md`](../../prompts/development/36_MOBILE_PROFILES_AND_CONNECTIONS_UI.md) |
| **Objective** | Implement `Public Member Profile` (`SCR-PPL-01`) with Shared Interests highlighting & privacy/blocked states, and 3-tab `Connections & Requests` (`SCR-PPL-02`). |
| **Dependencies** | `TASK-022`, `TASK-029`. |
| **Scope** | `app/people/[userId].tsx` (`SCR-PPL-01`: Centered avatar & verified badge, neighborhood approx, Attended/Hosted/Mutual counts — no star ratings/DOB/email, `#8EE0FD` Ocean Teal Shared Interests highlight, mutual plans list, adaptive bottom CTA `Connect | Request sent | Accept/Decline | Message`, Privacy-Limited mode, Blocked `User Unavailable` mode, Overflow `Block / Report / Remove Connection`), and `app/connections/index.tsx` (`SCR-PPL-02`: `Connections | Received | Sent` pills, local search, `"Met at <Plan>"` caption, Withdraw/Decline/Accept actions). |
| **Exclusions** | Global People Search & Suggested People tabs (`[Phase 2]`). |
| **Mobile / Backend Files** | `apps/mobile/app/people/[userId].tsx`, `app/connections/index.tsx`, `src/features/connections/*`. |
| **DB / API Changes** | Consumes `GET /profiles/:userId` & `/connections/*`. |
| **UI References** | `UI_UX_BRIEF §12.4` (`SCR-PPL-01`, `SCR-PPL-02`), Stitch `person_profile`, `connections_list`, `connection_requests`, `user_unavailable`. |
| **Acceptance Criteria** | Shared interests highlight distinctly in `#8EE0FD` (`>= 4.5:1` AA contrast); tapping `Message` jumps into 1:1 DM (wired cleanly in `TASK-033/034`); Blocked/non-existent users render calm `User Unavailable` without error leak; declining never prompts negative feedback UI. |
| **Tests** | RNTL tests verifying all connection CTA branches, shared interest highlights, limited-privacy fallback, and `Remove Connection` `ConfirmDialog`. |
| **Manual Verification** | Tap participant from `SCR-ACT-02`, send Connect request, switch to recipient account, Accept in `SCR-PPL-02`. |
| **Definition of Done** | Full Co-participant -> Profile -> Connect -> Accept loop functional end-to-end. |
| **Risks** | Deep linking to `SCR-PPL-01` from notifications cleanly handled when target blocked. |

---

### Phase 10 — Messaging

#### `TASK-031`: Backend Messaging REST Service (Inbox, History, Idempotent Fallback & Read/Mute)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-031` — [`37_BACKEND_CONVERSATIONS_AND_MESSAGES_REST.md`](../../prompts/development/37_BACKEND_CONVERSATIONS_AND_MESSAGES_REST.md) |
| **Objective** | Implement `MessagingModule` REST endpoints & core `MessagingService` handling Inbox listing, Direct thread creation (Connection-only), cursor message history (`?after=` sync), idempotent REST send, mute timers, unread count clearing, and group-chat block masking. |
| **Dependencies** | `TASK-019`, `TASK-029`, `TASK-039` soft guard (reads `user_blocks` table directly). |
| **Scope** | `ConversationMemberGuard`, `MessagingController`, `MessagingService`, `POST /conversations/direct` (`mutual user_connections` check + not blocked), `GET /conversations` (`all | activity_group | direct`, unread badges, mute flags), `GET /conversations/:id/messages` (cursor pagination + `?afterMessageId` sync, marks blocked group senders via `isHiddenBlockedUser`), `POST /conversations/:id/messages` (shared persistence engine enforcing `(conversation_id, sender_id, client_message_id)` unique idempotency + `1–1000` plain text + updates `last_message_*` & `unread_count`), `POST /conversations/:id/read`, `PATCH /conversations/:id/mute`. |
| **Exclusions** | Socket.IO WS gateway (`TASK-032`), image attachments & per-message `"Seen"` receipts (`[Excluded/Phase 2]`). |
| **Mobile / Backend Files** | `apps/api/src/modules/messaging/*` (`messaging.controller.ts`, `messaging.service.ts`, `guards/conversation-member.guard.ts`, `dto/*`). |
| **DB / API Changes** | Uses `conversations`, `conversation_members`, `messages`; adds `6` REST endpoints (`BACKEND_SCHEMA_API §11.6`). |
| **UI References** | Drives `SCR-MSG-01`, `SCR-MSG-02`, `SCR-MSG-03`. |
| **Acceptance Criteria** | Strangers attempting `POST /conversations/direct` fail `403 NOT_CONNECTED`; calling `POST .../messages` twice with same `clientMessageId` stores **strictly `1` row** and returns `200`; `REMOVED` participant fails `403 NOT_MEMBER`; reading group messages masks blocked user text on blocked caller's response cleanly! |
| **Tests** | Supertest + Postgres integration suite checking idempotency deduplication, direct-chat connection enforcement, archived/locked rejection (`403 CHAT_ARCHIVED`), and unread count reset. |
| **Manual Verification** | Fetch Inbox & send fallback message via REST, inspect `conversations.last_message_preview` & `unread_count`. |
| **Definition of Done** | All `6` Messaging REST endpoints pass strict auth & concurrency checks. |
| **Risks** | Lock contention on `conversations` row during rapid group chat bursts (`UPDATE conversations` + `conversation_members` kept ultra-short inside single insert transaction). |

#### `TASK-032`: Backend Socket.IO Real-Time Messaging Gateway (`/realtime`)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-032` — [`38_BACKEND_SOCKETIO_CHAT_GATEWAY.md`](../../prompts/development/38_BACKEND_SOCKETIO_CHAT_GATEWAY.md) |
| **Objective** | Implement Socket.IO `/realtime` `MessagingGateway` with Redis adapter, `WsJwtGuard`, backend-verified room ACL (`conversation:join`), PostgreSQL-first `message:send`, `message:ack` / `message:new` / `message:error`, `conversation:system_event`, `conversation:read`, and optional throttled volatile typing events. |
| **Dependencies** | `TASK-031`. |
| **Scope** | `WsJwtGuard` (handshake JWT check + Redis `jti` revocation check + binds `socket.data.userId`), `@nestjs/platform-socket.io` + `@socket.io/redis-adapter`, handlers (`conversation:join`, `conversation:leave`, `message:send` reusing `MessagingService` -> PostgreSQL persist -> `message:ack` -> room broadcast `message:new`, `conversation:read`, optional throttled `typing:start`/`stop`), plus `@OnEvent` bridge broadcasting `conversation:system_event` when `ActivitiesService` updates gate/roster/cancels. |
| **Exclusions** | Online presence status (`[Phase 2]`), Temp location rooms (`[Phase 3]`). |
| **Mobile / Backend Files** | `apps/api/src/modules/messaging/messaging.gateway.ts`, `ws-jwt.guard.ts`, tests. |
| **DB / API Changes** | Implements all Socket.IO contracts (`BACKEND_SCHEMA_API §13.2`). |
| **UI References** | Real-time layer for `SCR-MSG-02` & live `SCR-MSG-01` unread counts. |
| **Acceptance Criteria** | Unauthenticated or `jti`-revoked sockets rejected before handshake completion; joining a foreign/blocked room emits `FORBIDDEN_ROOM`; duplicate `clientMessageId` across WS retry returns existing ack without duplicating broadcast; > `15 msgs / 10s` emits `RATE_LIMITED`. |
| **Tests** | **`socket.io-client`** integration test suite covering JWT auth failure, unauthorized room block, live bidirectional delivery (`User A -> ack -> User B message:new`), idempotent retry, and reconnect catch-up integration. |
| **Manual Verification** | Connect two local test WS clients and verify <50ms message delivery + Postgres persistence. |
| **Definition of Done** | Real Socket.IO + Postgres + Redis integration suite passes completely. |
| **Risks** | Cross-platform CORS/WebSocket transport fallback behind Windows/emulator proxies (allow `['websocket', 'polling']` cleanly on Socket.IO config). |

#### `TASK-033`: Mobile Unified Inbox (`SCR-MSG-01`) & New 1:1 Message (`SCR-MSG-03`)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-033` — [`39_MOBILE_INBOX_AND_NEW_DM.md`](../../prompts/development/39_MOBILE_INBOX_AND_NEW_DM.md) |
| **Objective** | Implement Tab 4 `Inbox` (`SCR-MSG-01`) with `All | Plan Groups | Direct` pills, unread badges, mute indicators, offline cache support, and Connection-only `New Direct Message` selector (`SCR-MSG-03`). |
| **Dependencies** | `TASK-011`, `TASK-030`, `TASK-031`. |
| **Scope** | `app/(tabs)/inbox.tsx` (`SCR-MSG-01`: Sticky `"Inbox"` title, SearchBar, segmented filter pills `All | Plan Groups | Direct`, `ThreadRow` cards showing 1:1 circular avatar vs Group `14dp` square/icon, unread `#1D4ED8` counter pill, `Space Mono` timestamps, mute icon, Empty state `"Explore Pune plans"`, cached offline list), and `app/chat/new.tsx` (`SCR-MSG-03`: Connections picker calling `POST /conversations/direct`). Wire `Message` button in `SCR-PPL-01` cleanly. |
| **Exclusions** | Chat room view (`TASK-034`), Phase 2 Message Requests Inbox. |
| **Mobile / Backend Files** | `apps/mobile/app/(tabs)/inbox.tsx`, `app/chat/new.tsx`, `src/features/messaging/*`. |
| **DB / API Changes** | Consumes `GET /conversations`, `POST /conversations/direct`. |
| **UI References** | `UI_UX_BRIEF §12.4` (`SCR-MSG-01`, `SCR-MSG-03`), Stitch `messages`, `new_chat_select_person`. |
| **Acceptance Criteria** | Bottom Tab 4 displays `"Inbox"` + live total unread badge; filtering between `Plan Groups` & `Direct` executes seamlessly; `New Message` explains Connection-only policy clearly and redirects smoothly to Chat Room. |
| **Tests** | RNTL tests covering Inbox filter tabs, unread indicator accessibility announcements, Empty state, and New DM creation flow. |
| **Manual Verification** | Open Inbox with seeded group & direct chats on Dev Build, filter tabs, verify live unread badge matches. |
| **Definition of Done** | Tab 4 `Inbox` & `New DM` screens pass RNTL + offline view verification. |
| **Risks** | Unread badge count drift between Tab Bar and Inbox list (derive Tab badge cleanly from TanStack Query `inbox` selector!). |

#### `TASK-034`: Mobile Chat Room, Socket.IO Client Hook, Retry & Blocked Banner (`SCR-MSG-02`)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-034` — [`40_MOBILE_CHAT_ROOM_AND_RECONNECT.md`](../../prompts/development/40_MOBILE_CHAT_ROOM_AND_RECONNECT.md) |
| **Objective** | Implement unified `Chat Room` (`SCR-MSG-02`), authenticated Socket.IO client hook with reconnect `?after=` catch-up sync, REST offline/failure retry, Pinned Activity Banner, and **Missing-in-Stitch Blocked-User-in-Group Safety Banner**. |
| **Dependencies** | `TASK-032`, `TASK-033`. |
| **Scope** | `src/features/messaging/hooks/useSocketConnection.ts` (connects cleanly in active app session with access JWT + reconnect handler fetching `?after=<lastSeenId>`), `app/chat/[threadId].tsx` (`SCR-MSG-02`: Header with `group` -> `SCR-ACT-02` & `...` Mute/Block/Report, `#8EE0FD` Pinned Meetup Bar, `SYSTEM` pills, outgoing/incoming plain-text bubbles without attachment button, optimistic `Sending -> Sent` & red `! Failed — Tap to retry` using REST `POST .../messages` with identical `clientMessageId`, Read-Only archived footer for cancelled/completed chats, **Blocked-User-in-Group `#FEF3C7` warning banner + hidden-message toggle**), and Mute Duration BottomSheet. |
| **Exclusions** | Media attachments (`[Phase 2]`), peer `"Seen"` ticks (`[Excluded]`). |
| **Mobile / Backend Files** | `apps/mobile/app/chat/[threadId].tsx`, `src/features/messaging/hooks/useSocketConnection.ts`, `components/*`. |
| **DB / API Changes** | Uses Socket.IO `/realtime` + `GET /messages` + `POST /messages` + `/read` + `/mute`. |
| **UI References** | `UI_UX_BRIEF §12.4` (`SCR-MSG-02`) & `§21` Missing Design #6, Stitch `activity_chat`, `individual_chat`, `message_failed`. |
| **Acceptance Criteria** | Standard horizontal padding `16dp`; zero photo/file attachment button shown; sending while briefly disconnected keeps visible bubble with `! Failed — Tap to retry` and retrying succeeds cleanly with **zero duplicate messages**; reconnect automatically syncs missed messages cleanly; blocked member's messages in shared Activity Chat collapse behind safety notice. |
| **Tests** | RNTL + MSW + mocked Socket.IO tests verifying optimistic send -> fail -> retry deduplication, reconnect catch-up, archived lock, and blocked-in-group banner. |
| **Manual Verification** | Chat live between two emulator/device sessions, toggle airplane mode off/on mid-chat, test retry & reconnect sync. |
| **Definition of Done** | Real-time Activity & 1:1 chat works reliably across Pune network drops. |
| **Risks** | Keyboard pushing composer off-screen or hiding latest bubble (`KeyboardAvoidingView` + inverted `FlatList` tested on both Android & iOS!). |

---

### Phase 11 — Curated Seed Communities *(MVP Scope per PRD §14.10)*

#### `TASK-035`: Backend Curated Seed Communities & Linked Plans APIs
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-035` — [`41_BACKEND_SEED_COMMUNITIES.md`](../../prompts/development/41_BACKEND_SEED_COMMUNITIES.md) |
| **Objective** | Implement `CommunitiesModule` supporting Pune curated community discovery (Redis-cached), detail, member roster, upcoming linked `activities`, open Join/Leave, Admin member removal, and Ops Seed community creation (`POST /admin/communities` logged to `admin_audit_logs`). |
| **Dependencies** | `TASK-008`, `TASK-023`. |
| **Scope** | `CommunitiesController`, `CommunitiesService`, `AdminController` (seed community endpoint): `GET /communities` (`q, categorySlug, neighborhoodId, mine`), `GET /communities/:id`, `GET /communities/:id/activities`, `GET /communities/:id/members` (Admin badge first, blocked users excluded), `POST /communities/:id/join` (atomic `member_count` bump), `DELETE /communities/:id/leave` (`sole_ADMIN` guard), `CommunityAdminGuard` on `DELETE /communities/:id/members/:userId`, validate `activities.community_id` link permission on Create Step 3 (`Admin` or verified community host). **Explicitly defer `[Phase 2]` self-serve `POST /communities` & `community_posts`.** |
| **Exclusions** | Self-serve Community Creation wizard, Community Posts/Group Chat (`[Phase 2]`). |
| **Mobile / Backend Files** | `apps/api/src/modules/communities/*`, `apps/api/src/modules/admin/*`. |
| **DB / API Changes** | Uses `communities`, `community_members`, `activities.community_id`, `admin_audit_logs`; adds `8` REST endpoints (`7` consumer + `1` admin seed). |
| **UI References** | Powers `SCR-COM-01`, `SCR-COM-02`, Home strip, and Create Step 3 link dropdown. |
| **Acceptance Criteria** | Joining/leaving updates `member_count` atomically; sole admin leaving fails `409`; `ADMIN` role can link official plans in `POST /activities`; creating a seed community via `/admin/communities` writes immutable `admin_audit_logs` record; regular member gets `403` on `/admin/communities`. |
| **Tests** | Supertest integration suite checking Redis cache hit/miss, atomic join/leave counts, sole-admin protection, block exclusion in member roster, and admin RBAC `403`. |
| **Manual Verification** | Browse seeded Pune communities, join `KP Morning Runners`, verify linked Saturday run appears under `/activities`. |
| **Definition of Done** | Communities backend endpoints & RBAC audit pass cleanly. |
| **Risks** | Redis `cache:v1:communities:seed:*` briefly showing stale `member_count` (acceptable `2m` TTL; invalidate personal `isJoined` flag cleanly outside public cache!). |

#### `TASK-036`: Mobile Communities Directory (`SCR-COM-01`) & Community Detail (`SCR-COM-02`)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-036` — [`42_MOBILE_COMMUNITIES_UI.md`](../../prompts/development/42_MOBILE_COMMUNITIES_UI.md) |
| **Objective** | Implement `Communities Directory` (`SCR-COM-01` without erroneous Tab Bar or Phase 2 Create button) and the **Missing-in-Stitch `SCR-COM-02` Community Detail Landing Screen** (`Plans | Members | Rules`). |
| **Dependencies** | `TASK-017`, `TASK-035`. |
| **Scope** | `app/communities/index.tsx` (`SCR-COM-01`: Illustrated Teal Hero + Back arrow — no bottom tab bar!, SearchBar, `4`-col Categories, `Explore Seed | My Communities` toggle, `CommunityCard` rows with instant `Join / Joined`), `app/communities/[id].tsx` (`SCR-COM-02`: Cover Hero, Name, Member count, Admin card, `Join / Joined` + notification opt-in, `...` `Leave / Report Community`, interior tabs **`Plans | Members | Rules`** — hiding Phase 2 `Posts` & `Chat` tabs cleanly!). Wire Home strip `"See all"` & Explore banner cleanly. |
| **Exclusions** | Phase 2 Self-serve Community Create (`SCR-COM-03`) & Community Posts/Chat (`SCR-COM-04`). |
| **Mobile / Backend Files** | `apps/mobile/app/communities/index.tsx`, `[id].tsx`, `src/features/communities/*`. |
| **DB / API Changes** | Consumes `/communities/*`. |
| **UI References** | `UI_UX_BRIEF §12.5` (`SCR-COM-01`, `SCR-COM-02`) & `§21` Missing Design #4, Stitch `communities`, `community_activities`, `community_members`, `community_rules`. |
| **Acceptance Criteria** | Bottom Tab Bar stays **hidden** on `SCR-COM-01/02`; no `+ Create Community` button shown in MVP; tapping `Plans` item routes to `SCR-ACT-01`; tapping `Members` item routes to `SCR-PPL-01`; leaving triggers `ConfirmDialog`. |
| **Tests** | RNTL tests covering Join/Leave optimistic toggle, interior tabs switching, empty Plans state, and absence of Phase 2 Posts/Chat tabs. |
| **Manual Verification** | Navigate `Home -> Communities Strip -> Community Detail -> Linked Plan -> Back` cleanly on emulator. |
| **Definition of Done** | `SCR-COM-01` & `SCR-COM-02` functional, consistent with `UI_UX_BRIEF`. |
| **Risks** | None significant; ensure `See all` from Home (`SCR-HOME-01`) smoothly updates `Joined` status across both screens via shared Query invalidation. |

---

### Phase 12 — Notifications

#### `TASK-037`: Backend Notification Dispatch, Preferences, Push Tokens & T-24h/T-2h Reminders
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-037` — [`43_BACKEND_NOTIFICATIONS_AND_REMINDERS.md`](../../prompts/development/43_BACKEND_NOTIFICATIONS_AND_REMINDERS.md) |
| **Objective** | Implement `NotificationsModule`: REST Notification Centre, category/quiet-hours preferences, Expo Push adapter (`push_tokens`), domain event listeners, and idempotent `T-24h` / `T-2h` reminder & `T+2h` feedback-prompt schedulers. |
| **Dependencies** | `TASK-020`, `TASK-023`, `TASK-029`, `TASK-032`, `TASK-035`. |
| **Scope** | `NotificationsController`, `NotificationsService`, `PushDispatcherService` (Expo Push API + auto-disabling `DeviceNotRegistered` tokens + `23:00–07:00 IST` quiet hours suppression for non-urgent pings while allowing critical cancellation updates), `NotificationEventListener` (`@OnEvent` handlers for join request, approved/declined, edit/cancel, new chat push fallback for offline users, connection request/accept, new linked community activity), `ReminderSchedulerService` (`reminder_24h_sent_at`, `reminder_2h_sent_at`, `feedback_prompt_sent_at` atomic idempotency markers), transactional critical cancellation email hook. |
| **Exclusions** | Promotional marketing blasts or digest streaks (`[Phase 2]`). |
| **Mobile / Backend Files** | `apps/api/src/modules/notifications/*`. |
| **DB / API Changes** | Uses `notifications`, `notification_preferences`, `push_tokens`, `activities.*_sent_at`; adds `7` REST endpoints (`BACKEND_SCHEMA_API §11.8`) and the internal Expo receipt queue in migration `0008_expo_push_receipts.sql`. |
| **UI References** | Powers `SCR-NOT-01`, `SCR-NOT-02`, `SCR-SET-02`. |
| **Acceptance Criteria** | Running reminder scheduler twice at `T-2h` delivers **strictly `1` reminder per attendee** (`*_sent_at` idempotency); quiet hours (`11 PM–7 AM IST`) hold non-urgent pushes when enabled while `ACTIVITY_CANCELLED` delivers immediately; muted conversations suppress chat push pings cleanly; users see only their own notifications. |
| **Tests** | Unit + integration suite checking quiet-hours IST timezone window math, mocked Expo Push error cleanup (`DeviceNotRegistered` -> `is_active = false`), reminder idempotency, and event listener notification row creation. |
| **Manual Verification** | Trigger join approval & schedule edit locally -> verify `notifications` DB row & mocked Expo push payload. |
| **Definition of Done** | All `7` Notification APIs, quiet hours, and idempotent reminder schedulers pass tests. |
| **Risks** | Sending push pings for a chat message when user already read or has active room open (check `ws:user_sockets` / active unread increment cleanly before dispatch). |

#### `TASK-038`: Mobile Notifications Centre (`SCR-NOT-01`), Reminder Detail (`SCR-NOT-02`) & Deep Links
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-038` — [`44_MOBILE_NOTIFICATIONS_AND_DEEP_LINKS.md`](../../prompts/development/44_MOBILE_NOTIFICATIONS_AND_DEEP_LINKS.md) |
| **Objective** | Implement `Notifications Centre` (`SCR-NOT-01`), `Activity Reminder Detail` (`SCR-NOT-02`), lazy `PrePermissionModal` after first Activity Join/Publish, and Expo Push cold/warm/unauthenticated deep-link resume handling. |
| **Dependencies** | `TASK-021`, `TASK-034`, `TASK-037`. |
| **Scope** | `app/notifications/index.tsx` (`SCR-NOT-01`: Back bar without bottom Tab Bar!, `All | Activities | Requests | Communities` pills, `Mark all read`, unread `#F0F4F8` + `#1D4ED8` dot + color-independent label, stale/deleted target friendly fallback), `app/notifications/reminder/[activityId].tsx` (`SCR-NOT-02`: `#8EE0FD` countdown card, exact meetup gate, **no Phase 2 `#EXT-4821` QR code**, `Directions / Chat / Leave Early` buttons), `PushPermissionHook` firing `PrePermissionModal` lazily right after first Join/Publish, `expo-notifications` token registration -> `POST /device-tokens`, and deep-link router handling logged-in AND unauthenticated-resume targets (`extroly://activities/:id`, push `data.deepLinkPath`). |
| **Exclusions** | Notification settings screen UI (`TASK-043` builds `SCR-SET-02`). |
| **Mobile / Backend Files** | `apps/mobile/app/notifications/*`, `src/features/notifications/*`, `src/shared/hooks/usePushAndDeepLinks.ts`. |
| **DB / API Changes** | Consumes `/notifications/*`. |
| **UI References** | `UI_UX_BRIEF §12.5` (`SCR-NOT-01`, `SCR-NOT-02`), `APP_FLOW §15`, Stitch `notifications`, `activity_reminder_details`, `push_permission_explanation`. |
| **Acceptance Criteria** | App never asks OS push permission blindly on launch; tapping push/in-app notification for a cancelled or blocked plan shows calm fallback (`"Plan unavailable"`) instead of crashing; unauthenticated push tap signs in and resumes intended `deepLinkPath` automatically. |
| **Tests** | RNTL tests covering category filtering, `Mark all read`, expired-target fallback, and deep-link pending redirect resume on auth completion. |
| **Manual Verification** | Test Expo notification tap routing across foreground, background, and cold-boot states on Dev Build. |
| **Definition of Done** | Notifications, reminders, and deep-link routing verified end-to-end. |
| **Risks** | Deep-link loop or unintended navigation from invalid route strings; accept only explicitly supported internal paths and query parameters before routing or stashing auth redirects. |

---

### Phase 13 — Safety and Privacy

#### `TASK-039`: Backend User Blocking, Snapshot Reporting & Lean Moderation Triage
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-039` — [`45_BACKEND_SAFETY_BLOCKS_AND_REPORTS.md`](../../prompts/development/45_BACKEND_SAFETY_BLOCKS_AND_REPORTS.md) |
| **Objective** | Implement `SafetyModule` & `ModerationModule`: transactional bidirectional blocking, unified snapshot reporting (`User / Activity / Message / Community`) with `>= 3` auto-pause threshold, reporter status view, and Ops P0/P1/P2 moderation resolution. |
| **Dependencies** | `TASK-029`, `TASK-031`, `TASK-035`, `TASK-037`. |
| **Scope** | `BlockService` (`POST /safety/blocks` atomically inserts `user_blocks`, removes `user_connections` & pending requests, sets 1:1 `DIRECT` conversation `LOCKED`; `DELETE /safety/blocks/:userId` keeps severed connections disconnected; `GET /safety/blocks`), `ReportService` (`POST /safety/reports` captures immutable `evidence_snapshot` JSONB for reported user/activity/last-10-messages/community, enforces `(reporter, target)` unique index, runs `alsoBlock`, triggers `moderation_paused = TRUE` & `AUTO_PAUSE_VISIBILITY` log at `>= 3` unique reporters, elevates `OFFLINE_INCIDENT`/`SUSPECTED_UNDERAGE` to `P0`; `GET /safety/reports/me`), `ModerationController` (`GET /moderation/reports`, `POST /moderation/reports/:id/resolve` updating user/activity standing + revoking Redis JTIs/sessions immediately on Suspend/Ban + logging `moderation_actions`). |
| **Exclusions** | DPDP user self-deletion worker (`TASK-040`), Aadhaar KYC (`[Phase 3]`). |
| **Mobile / Backend Files** | `apps/api/src/modules/safety/*`, `apps/api/src/modules/moderation/*`. |
| **DB / API Changes** | Uses `user_blocks`, `reports`, `moderation_actions`; exposes `7` Safety/Moderation endpoints (`BACKEND_SCHEMA_API §11.9`). |
| **UI References** | Powers `SCR-SAF-01..06` & platform block isolation. |
| **Acceptance Criteria** | Blocking immediately wipes connections, locks 1:1 DMs (`403`), and hides User A/B across Home, Explore, Map, Participants, and Profiles (`404`); `3` distinct reporters reporting an activity auto-pause visibility immediately; `1` user cannot spam multiple reports (`409`); suspending a user invalidates active JWT `jti` in Redis instantly (`< 1s` lockout!). |
| **Tests** | Extensive Supertest + Postgres + Redis integration suite covering cross-module block isolation (Home/Map/Profile/Join/DM), immutable snapshot retention even if offending activity edited/deleted afterward, `3`-report threshold trigger, and instant token revocation on moderation suspension. |
| **Manual Verification** | Trigger `3` test user reports against seeded activity -> confirm invisible in `/discovery/explore` & visible in `/moderation/reports`. |
| **Definition of Done** | All block, snapshot report, and moderation SLA tests pass cleanly. |
| **Risks** | Reporter account deletion violating `reporter_user_id` FK (`ON DELETE SET NULL` handles cleanly in `TASK-040`). |

#### `TASK-040`: Backend DPDP Account Soft-Delete & 14-Day Hard-Purge Worker
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-040` — [`46_BACKEND_DPDP_DELETION_PURGE.md`](../../prompts/development/46_BACKEND_DPDP_DELETION_PURGE.md) |
| **Objective** | Implement complete `DELETE /api/v1/users/me` transactional soft-deletion + notification cascade and scheduled `14-day` DPDP Right-to-Erasure hard-purge worker. |
| **Dependencies** | `TASK-010`, `TASK-039`. |
| **Scope** | `AccountDeletionService`: verify current password (`401` on mismatch), run single ACID transaction marking `users.status = 'DELETED'`, `deleted_at = NOW()`, `hard_purge_at = NOW() + 14d`, revoking all `user_sessions` & `push_tokens`, adding active `jti` to Redis denylist, setting profile `display_name = 'Deleted User'` & nulling `avatar_asset_id`/`bio`, cancelling future hosted activities (`CANCELLED` + guest notifications + chat archive), leaving future joined plans cleanly, removing active connections; plus `HardPurgeCron` erasing `email` (`deleted_<uuid>@purged.extroly.invalid`), `password_hash`, `dob_date`, and scheduling R2 media purge cleanly after `14 days` (`retaining anonymized safety/moderation references`). |
| **Exclusions** | No self-serve reactivation UI (support-only audit window). |
| **Mobile / Backend Files** | `apps/api/src/modules/users/account-deletion.service.ts`, `users.controller.ts`. |
| **DB / API Changes** | Mutates `users`, `user_sessions`, `user_profiles`, `activities`, `activity_participants`, `push_tokens`, `media_assets`. |
| **UI References** | Drives `SCR-SET-04` Delete Account Flow. |
| **Acceptance Criteria** | Wrong password rejects `401` changing zero rows; valid delete signs user out immediately across all tokens, cancels upcoming hosted activities with participant push/system alerts, frees joined spots cleanly, and hard-purge job overwrites all PII fields (`dob_date = NULL`, `email` scrubbed) cleanly on expired `hard_purge_at` rows without breaking FK links in historical chats/moderation logs. |
| **Tests** | Integration suite testing wrong-password rejection, immediate session lock, future-plan cancellation fan-out, spot release, and simulated 14-day hard-purge DB scrub verification. |
| **Manual Verification** | Delete disposable test account via API, verify immediate login fail & anonymization; run purge method on backdated row and check `users` PII scrubbed. |
| **Definition of Done** | DPDP deletion + purge suite green, zero orphaned R2 asset leaks. |
| **Risks** | Large host having 10 upcoming plans timing out inline transaction (cap active plans per user + dispatch attendee push alerts async post-commit!). |

#### `TASK-041`: Mobile Safety Centre, Helplines, Blocked Users & Unified Report UI (`SCR-SAF-01..06`)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-041` — [`47_MOBILE_SAFETY_CENTRE_AND_REPORTS.md`](../../prompts/development/47_MOBILE_SAFETY_CENTRE_AND_REPORTS.md) |
| **Objective** | Implement all `6` Safety & Trust screens (`SCR-SAF-01..06`) consolidating `10` Stitch report screens cleanly, omitting Aadhaar KYC, and ensuring offline helpline/guide resilience. |
| **Dependencies** | `TASK-005`, `TASK-039`, `TASK-040`. |
| **Scope** | `app/safety/index.tsx` (`SCR-SAF-01`: Hero Trust Card `"Email Verified"` — **NO Aadhaar `user_verification` link**, Emergency Banner, Guides, Report/Moderation Status, Blocked Users), `meet-safely.tsx` (`SCR-SAF-02`: 4 rules offline bundled), `emergency.tsx` (`SCR-SAF-03`: 2-tap OS dialer for `112`, `100`, `1091`, `108` offline ready), `blocked-users.tsx` (`SCR-SAF-04`: Unblock + `ConfirmDialog` noting Connections stay removed), `report.tsx` (`SCR-SAF-05`: parameterized 2-step report flow for User/Activity/Message/Community + `"Also block this user"` + Confirmation), `moderation-status.tsx` (`SCR-SAF-06`), plus Blocked/Suspended logout status banner handler. |
| **Exclusions** | ID KYC screens (`[Phase 3]`). |
| **Mobile / Backend Files** | `apps/mobile/app/safety/*`, `src/features/safety/*`. |
| **DB / API Changes** | Consumes `/safety/*`. |
| **UI References** | `UI_UX_BRIEF §12.6` (`SCR-SAF-01..06`), Stitch `safety_centre`, `meet_safely_guide`, `emergency_information`, `blocked_users`, `report_*`, `moderation_status`. |
| **Acceptance Criteria** | Meet Safely Guide & Emergency Helplines (`112/100/1091/108`) render cleanly 100% **offline**; zero Aadhaar/PAN references anywhere; submitting a report auto-hides the reported activity/profile smoothly from local TanStack Query caches and navigates to Confirmation -> Status. |
| **Tests** | RNTL tests verifying offline helpline rendering (`Linking.openURL('tel:1091')`), report multi-step validation, `"Also block"` toggle, and `SCR-SAF-04` unblock confirm. |
| **Manual Verification** | Turn airplane mode ON -> navigate to Safety Centre -> open Meet Safely Guide & tap `1091` helpline link; online test report submission across Activity Detail & Chat Room. |
| **Definition of Done** | All `6` Safety screens complete, offline-resilient, accessible. |
| **Risks** | Duplicate report error `409` confusing user (display calm `"Already reported — you can view status in Safety Centre"` toast). |

---

### Phase 14 — Saved Content and Settings

#### `TASK-042`: Backend Saved Activities Bookmark Service & Endpoints
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-042` — [`48_BACKEND_SAVED_ACTIVITIES.md`](../../prompts/development/48_BACKEND_SAVED_ACTIVITIES.md) |
| **Objective** | Implement `SavedActivitiesService` and `POST / DELETE / GET /api/v1/saved` bookmark endpoints filtering blocked/paused plans and surfacing viewer lifecycle tags. |
| **Dependencies** | `TASK-016`, `TASK-019`. |
| **Scope** | `SavedActivitiesService` inside `DiscoveryModule`: idempotent `POST /api/v1/saved/:activityId` (verifies target exists & host not blocked), idempotent `DELETE /api/v1/saved/:activityId`, `GET /api/v1/saved` cursor-paginated returning `SavedBookmarkCard` summary fields (`viewerStatus`, `status` e.g. Ended/Cancelled/Full, `isSaved: true`). Update `DiscoveryService` (`home`/`explore`) cleanly so `isSaved` flag reflects `saved_activities` accurately! |
| **Exclusions** | Saved Collections / Boards (`[Phase 2]`). |
| **Mobile / Backend Files** | `apps/api/src/modules/discovery/saved-activities.service.ts`, `discovery.controller.ts`. |
| **DB / API Changes** | Uses `saved_activities`; exposes `3` endpoints (`BACKEND_SCHEMA_API §11.4`). |
| **UI References** | Drives `SCR-SAV-01` & optimistic bookmarks on `SCR-HOME-01`, `SCR-EXP-01`, `SCR-ACT-01`. |
| **Acceptance Criteria** | Double-POSTing `/saved/:id` succeeds idempotently without `500` PK collision; blocked host's previously saved plan disappears quietly from `GET /saved`; `isSaved` matches accurately in Home & Explore DTOs. |
| **Tests** | Supertest + Postgres tests validating idempotency, block suppression in `/saved`, and cursor pagination. |
| **Manual Verification** | Bookmark & unbookmark seeded plans and check DB + Home `isSaved` payload. |
| **Definition of Done** | `isSaved` unified cleanly across Discovery & Saved endpoints; tests green. |
| **Risks** | None significant. |

#### `TASK-043`: Mobile Saved Plans (`SCR-SAV-01`) & Settings Suite (`SCR-SET-01..04`)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-043` — [`49_MOBILE_SAVED_AND_SETTINGS_UI.md`](../../prompts/development/49_MOBILE_SAVED_AND_SETTINGS_UI.md) |
| **Objective** | Wire optimistic bookmark toggles globally, build `Saved Plans` (`SCR-SAV-01`), and implement the complete Settings suite (`SCR-SET-01..04`: Settings Home + Change Password + Logout, Notification Settings, Location & Privacy Settings, and DPDP Delete Account Flow). |
| **Dependencies** | `TASK-015`, `TASK-038`, `TASK-040`, `TASK-041`, `TASK-042`. |
| **Scope** | Optimistic Save hook syncing `Home / Explore / Detail / Saved` Query caches + Undo toast, `app/saved/index.tsx` (`SCR-SAV-01`), `app/settings/index.tsx` (`SCR-SET-01` grouped white cards on `#F6FAFE` + `Change Password` + `Logout` ConfirmDialog wiping SecureStore even offline + FAQ/Legal modals), `notifications.tsx` (`SCR-SET-02` merged type/channel + quiet-hours toggles + OS permission banner), `privacy.tsx` (`SCR-SET-03` Neighborhood, GPS fallback status showing `Background GPS: Always Off`, Profile Visibility switch, Blocked Users shortcut), `delete-account.tsx` (`SCR-SET-04` 2-step warning + upcoming-cancellations impact + password confirm -> resets cleanly to `SCR-AUTH-02`). |
| **Exclusions** | Phase 2 `Appearance` Dark theme switcher & `Active Sessions` UI. |
| **Mobile / Backend Files** | `apps/mobile/app/saved/index.tsx`, `apps/mobile/app/settings/*`, `src/features/settings/*`, update bookmark handlers in `home` / `explore` / `activities`. |
| **DB / API Changes** | Consumes `/saved/*`, `/notifications/preferences`, `/profiles/me`, `/auth/change-password`, `/auth/logout`, `/users/me`. |
| **UI References** | `UI_UX_BRIEF §12.2` (`SCR-SAV-01`) & `§12.6` (`SCR-SET-01..04`), Stitch `saved_activities`, `settings_home`, `notification_preferences`, `location_privacy`, `delete_account`. |
| **Acceptance Criteria** | Bookmarking updates cards & Saved tab optimistically with instant rollback + toast on failure; Logout always clears local credentials cleanly even offline; `SCR-SET-04` requires exact password and displays DPDP `14-day` purge notice; `Background GPS: Off` badge displays unambiguously in Privacy Settings. |
| **Tests** | RNTL + MSW tests verifying optimistic bookmark rollback, Notification toggle rollback, offline Logout wipe, and Delete Account step progression. |
| **Manual Verification** | Toggle all Settings switches, change password, logout, sign back in, bookmark/unbookmark plans on emulator. |
| **Definition of Done** | All `47` canonical MVP screens implemented cleanly end-to-end! |
| **Risks** | Optimistic bookmark mutation colliding across Home & Explore Query keys (extract one shared `useToggleSaveMutation` updating `['activities']` cache helper!). |

---

### Phase 15 — Integration and Quality Assurance

#### `TASK-044`: Full Backend Contract Verification, DB `EXPLAIN ANALYZE` & Stress Suite
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-044` — [`50_INTEGRATION_API_AND_DB_QA.md`](../../prompts/development/50_INTEGRATION_API_AND_DB_QA.md) |
| **Objective** | Execute end-to-end contract audit across all `79` endpoints & `9` Socket.IO events against `BACKEND_SCHEMA_API.md`, verify `P95 <= 50ms` PostgreSQL/PostGIS index plans (`EXPLAIN ANALYZE`), run join concurrency stress tests, and audit logs for zero PII leakage. |
| **Dependencies** | All Backend Tasks (`TASK-006..042`). |
| **Scope** | Full NestJS integration suite against fresh ephemeral Postgres+PostGIS & Redis, schema constraint check verifying `27` tables match `BACKEND_SCHEMA_API.md` verbatim, `EXPLAIN ANALYZE` audit script on Home, Explore, Viewport Map (`ST_MakeEnvelope`), Inbox, and Block filters confirming zero unintended Seq Scans, parallel `10`-writer race stress test on `join` & `approve`, Pino log scrubbing audit (`password`, `token`, `otp`, `email`, `dob`, `lat`, `lng`), and remediation fixes. |
| **Exclusions** | Load-testing cloud infrastructure or CI YAML. |
| **Mobile / Backend Files** | `apps/api/test/e2e/*`, `scripts/verify-query-plans.ts` (dev verification only). |
| **DB / API Changes** | Adds any missing composite/partial index revealed by `EXPLAIN ANALYZE` via clean migration. |
| **UI References** | None. |
| **Acceptance Criteria** | `100%` NestJS unit + integration + Socket.IO suites pass; zero Seq Scans on core Pune Discovery & Map viewport plans; concurrency tests hold `joined_count <= max_participants` with `0` leaks; Pino logs pass PII regex scan (`0` violations). |
| **Tests** | Full automated backend regression suite (`npm test && npm run test:e2e`). |
| **Manual Verification** | Inspect `EXPLAIN ANALYZE` outputs & log samples across sample journeys. |
| **Definition of Done** | Zero open Critical/High backend QA defects; full regression passes. |
| **Risks** | Query planner choosing Seq Scan on tiny seeded tables (`enable_seqscan = off` local check or `1,000`-row synthetic Pune stress seed verifies real `GIST`/B-Tree index choice!). |

#### `TASK-045`: Mobile End-to-End Critical User Journeys (`Maestro`)
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-045` — [`51_MOBILE_E2E_MAESTRO_JOURNEYS.md`](../../prompts/development/51_MOBILE_E2E_MAESTRO_JOURNEYS.md) |
| **Objective** | Author and execute Maestro E2E test flows on the Expo Dev Build (`expo-dev-client`) against live seeded NestJS API validating all `5` release-critical offline-social journeys plus error/offline recovery. |
| **Dependencies** | `TASK-043`, `TASK-044`. |
| **Scope** | Maestro YAML flows (`apps/mobile/.maestro/`): (1) Onboarding `<18` block & valid `18+` Register -> Email OTP -> 4-Step Onboarding -> Home, (2) Home/Explore filters <-> EXTROLY Map -> Activity Detail -> Safety Tips -> Join & Gate Reveal, (3) 3-Step Create Activity (`1/N` Preview) -> Publish -> Host Request Approval -> Edit Alert -> Cancel, (4) Activity Chat Send -> Offline Banner/Retry -> Reconnect Sync -> Connect -> 1:1 DM, (5) Report + Block isolation (`User Unavailable`) -> Settings DPDP Delete Account, plus Unauthenticated Deep-Link Resume check. |
| **Exclusions** | Device farm cloud pipelines. |
| **Mobile / Backend Files** | `apps/mobile/.maestro/*.yaml`, stable `testID` additions where missing on interactive controls (`no UI visual changes`). |
| **DB / API Changes** | Reset/re-seed local test script between clean E2E runs. |
| **UI References** | `TRD §16.3` Critical Journeys, `APP_FLOW §21` Edge Cases. |
| **Acceptance Criteria** | All `5` core Maestro E2E suites + offline/deep-link checks pass deterministically on Android/iOS Dev Build simulator without flaky sleeps or visual regressions. |
| **Tests** | Full Jest/RNTL mobile suite + Maestro E2E runs (`maestro test .maestro/`). |
| **Manual Verification** | Watch complete E2E pass recording / screenshots verifying visual alignment with `UI_UX_BRIEF`. |
| **Definition of Done** | Every critical user journey passes E2E end-to-end cleanly. |
| **Risks** | Timing delays on OTP retrieval during automated E2E (add dev-only non-prod test helper flag or local deterministic seed OTP endpoint strictly gated behind `NODE_ENV === 'test'`!). |

#### `TASK-046`: Accessibility, Contrast, Typography & Performance Release Sign-Off
| Attribute | Specification |
| :--- | :--- |
| **Task ID / Prompt** | `TASK-046` — [`52_ACCESSIBILITY_PERFORMANCE_AUDIT.md`](../../prompts/development/52_ACCESSIBILITY_PERFORMANCE_AUDIT.md) |
| **Objective** | Complete final WCAG 2.1 AA contrast, TalkBack/VoiceOver focus, `48dp` touch target, `1.35×` dynamic font scaling, reduced motion (`100ms/220ms/150ms`), cold launch (`<= 2.5s`), and Scroll/Map performance checks across all `47` MVP screens. |
| **Dependencies** | `TASK-045`. |
| **Scope** | Audit every screen using [UI_UX_BRIEF §19 Consistency Checklist](../design/UI_UX_BRIEF.md#19-design-consistency-checklist): `48dp` `hitSlop` checks on all `36dp`/`32dp` icons, screen reader traversal test across Home/Explore/Map/Detail/Chat/Safety, `1.35×` OS text scaling test verifying zero truncated buttons or overlapping text, Reduced Motion verification, Map lazy-mount launch timing (`<= 2.5s` cold start to interactive Home), `Space Mono` `₹` glyph check across Android API levels, and complete MVP Readiness Sign-Off report. |
| **Exclusions** | Production app-store upload / cloud provisioning. |
| **Mobile / Backend Files** | Minimal polish patches strictly in `apps/mobile/src/**` resolving any flagged contrast/a11y/clipping bugs + audit checklist in `PROGRESS_LOG.md`. |
| **DB / API Changes** | None. |
| **UI References** | `UI_UX_BRIEF §16, §17, §18, §19` Consistency Checklist. |
| **Acceptance Criteria** | `0` WCAG AA contrast violations (`#747686` never used on body copy), `0` clipped controls at `1.35×` text scale, all `47` MVP screens mapped cleanly to Tab 4 `Inbox`, cold start & 60 FPS feed/map benchmarks verified locally, final regression tests green. |
| **Tests** | Re-run full unit + RNTL + Supertest + Maestro regression after final polish fixes. |
| **Manual Verification** | Walk through physical/emulator screen with TalkBack/VoiceOver enabled + OS Large Font enabled. |
| **Definition of Done** | `PROGRESS_LOG.md` marks `TASK-001` through `TASK-046` `COMPLETED`; MVP software build passes full release gate. |
| **Risks** | Large-font layout wraps inside `MapPreviewCard` or `FilterChip` bars (give chips dynamic vertical padding & `flexShrink: 1`). |

---

## 7. Task Dependencies

### 7.1 Dependency Graph Across Phases

```mermaid
flowchart LR
    P0["Phase 0: Prep & Contracts (TASK-001..002)"] --> P1["Phase 1: Mobile Shell, Theme & UI (TASK-003..005)"]
    P0 --> P2["Phase 2: NestJS, DB/PostGIS, Seeds & Media (TASK-006..009)"]

    P1 --> AuthMob["TASK-011..012: Mobile Auth"]
    P2 --> P3BE["TASK-010: Backend Auth & OTP"] --> AuthMob

    P2 --> P4BE["TASK-013: Backend Profiles"] --> P4Mob["TASK-014..015: Onboarding & Profile UI"]
    AuthMob --> P4Mob

    P4BE --> P5BE["TASK-016: Home & Explore API"] --> P5Mob["TASK-017..018: Cards, Home & Explore UI"]
    P4Mob --> P5Mob

    P2 --> P6BE["TASK-019..020: Detail, Atomic Join & Lifecycle API"] --> P6Mob["TASK-021..022: Detail, Queue & Recap UI"]
    P5Mob --> P6Mob

    P6BE --> P7BE["TASK-023: Create/Edit/Cancel API"] --> P7Mob["TASK-024..025: Create Wizard & Host Edit UI"]
    P6Mob --> P7Mob

    P5BE --> P8BE["TASK-026: PostGIS Map API"] --> P8Mob["TASK-027..028: Mapbox View & Filter Sync"]
    P5Mob --> P8Mob

    P6BE --> P9BE["TASK-029: Connections API"] --> P9Mob["TASK-030: Public Profile & Connections UI"]
    P6Mob --> P9Mob

    P9BE --> P10BE["TASK-031..032: Chat REST & Socket.IO"] --> P10Mob["TASK-033..034: Inbox & Chat Room UI"]
    P9Mob --> P10Mob

    P7BE --> P11BE["TASK-035: Seed Communities API"] --> P11Mob["TASK-036: Communities Directory & Detail UI"]
    P5Mob --> P11Mob

    P10BE --> P12BE["TASK-037: Notifications & Reminders"] --> P12Mob["TASK-038: Notif Centre & Deep Links"]
    P11BE --> P12BE
    P10Mob --> P12Mob

    P11BE --> P13BE["TASK-039..040: Safety, Blocks & DPDP Purge"] --> P13Mob["TASK-041: Safety Centre & Report UI"]
    P12Mob --> P13Mob

    P13BE --> P14BE["TASK-042: Saved Bookmarks API"] --> P14Mob["TASK-043: Saved & Settings UI"]
    P13Mob --> P14Mob

    P14BE --> QA["Phase 15: Integration, Maestro E2E & A11y Sign-Off (TASK-044..046)"]
    P14Mob --> QA
```

### 7.2 Dependency Gate Classification

| Dependency Gate Type | Exact Affected Tasks | Blocker / Prerequisite Detail |
| :--- | :--- | :--- |
| **1. Founder / Technical Sign-Off Required Before Starting** | `TASK-001`, `TASK-003`, `TASK-007`, `TASK-010`, `TASK-029`, `TASK-035` | • `TRD ADR-009` Monorepo layout -> gates `TASK-001`.<br>• `TRD ADR-004` ORM choice (Drizzle vs Prisma) -> gates `TASK-007`.<br>• `PRD #1` strict `18+` age gate -> gates `TASK-010`.<br>• `PRD #3` Lean Seed vs Self-Serve Communities -> gates `TASK-035`.<br>• `PRD #5/#6/#7` Pre-conn DMs, Invite-only, Women-only tags -> gates `TASK-023`/`029`/`031`. |
| **2. External API Credentials Required** | `TASK-003` / `TASK-027` (Mapbox), `TASK-009` (Cloudflare R2), `TASK-010` (Transactional Email SMTP/Resend), `TASK-037`/`038` (Expo Push / FCM / APNs) | Local mocked adapters allow unit/integration tests cleanly, but full native Dev Build rendering (`TASK-003`/`027`) requires `MAPBOX_DOWNLOADS_TOKEN` & `EXPO_PUBLIC_MAPBOX_TOKEN`, and live media/push validation requires R2 + Email/Expo dev credentials. |
| **3. Bundled Design Assets Required** | `TASK-004`, `TASK-012`, `TASK-017`, `TASK-024` | Custom WebP/SVG illustrations replacing prototype `lh3.googleusercontent.com` links (`3× Welcome`, `3× Hero`, `8× Category Covers`, `4× Empty States`) & Adaptive `#0037B0` App Icon (`UI_UX_BRIEF §21`). Temporary geometric vector placeholders unblocked during coding (`TASK-004`) before final asset drop-in (`TASK-046`). |
| **4. Backend Must Complete Before Paired Mobile Task** | `010 -> 011/012`, `013 -> 014/015`, `016 -> 017/018`, `019/020 -> 021/022`, `023 -> 024/025`, `026 -> 027`, `029 -> 030`, `031/032 -> 033/034`, `035 -> 036`, `037 -> 038`, `039/040 -> 041`, `042 -> 043` | Backend endpoints & DTO contracts compile cleanly first (`Supertest` passing), enabling instant TypeScript/TanStack Query integration without contract churn. |
| **5. Tasks Eligible for Parallel Independent Work** | `Phase 1 (TASK-003..005)` alongside `Phase 2 (TASK-006..009)` after `TASK-002`; Backend `TASK-026` (`Map API`) & `TASK-029` (`Connections API`) alongside earlier Mobile screens; Bundled Illustration sourcing & Maestro YAML prep. | A solo developer still executes cleanly **one vertical pair at a time** (maximizing focus & context cleanliness), whereas teams or multi-agent runs can split Backend vs Mobile tracks post-`TASK-002`. |

---

## 8. Critical Path

The longest zero-slack dependency chain governing minimum time-to-MVP runs sequentially through the core auth -> discovery -> join/create -> chat -> safety spine:

```text
TASK-001 (Workspace) -> TASK-002 (Contracts) -> TASK-006 (NestJS) -> TASK-007 (PG/PostGIS Batch 1-2)
  -> TASK-008 (PG Batch 3-5 & Seeds) -> TASK-010 (Auth/OTP) -> TASK-013 (Profiles) -> TASK-016 (Discovery)
  -> TASK-019 (Detail & Atomic Join) -> TASK-020 (Approvals & Lifecycle) -> TASK-023 (Create/Edit/Cancel)
  -> TASK-029 (Connections) -> TASK-031 (Messaging REST) -> TASK-032 (Socket.IO Gateway) -> TASK-034 (Chat Room)
  -> TASK-037 (Notifications) -> TASK-039 (Blocks & Reports) -> TASK-040 (DPDP Purge)
  -> TASK-043 (Saved & Settings) -> TASK-044 (API/DB QA) -> TASK-045 (Maestro E2E) -> TASK-046 (A11y/Perf Sign-Off)
```

*(Note: Mobile foundation `TASK-003..005` + Feature UIs `011, 012, 014, 017, 021, 024, 027` interleave directly behind each completed Backend Critical-Path slice rather than blocking at the very end.)*

---

## 9. Frontend and Backend Coordination

1. **Contract-First Handshake (`packages/contracts`):** Every feature update touches shared Zod/TS DTO types first (`TASK-002` baseline), eliminating mismatch between NestJS controller responses and mobile TanStack Query `useQuery` hooks.
2. **Backend-First Pairing Within Phases:** Inside Phases `3–14`, finish and `Supertest`-verify the Backend task (`e.g. TASK-019`), verify realistic JSON against `BACKEND_SCHEMA_API §12`, and immediately build the consuming Mobile feature task (`TASK-021`) while API behavior is fresh.
3. **Resilient Decoupling via Synthetic Seeds & MSW:** `TASK-008` seeds Pune entities right in Phase 2 so real local endpoints serve authentic Pune data (`"Osho Teerth Park"`, `"Baner"`, `"KP Morning Runners"`) from Day 1; meanwhile, mobile automated component tests stay lightning-fast via **MSW** handlers aligned strictly to the shared DTOs.
4. **Push & Socket Integration Safety Checkpoints:** Coordinate real `expo-dev-client` testing at `TASK-027` (`@rnmapbox/maps` native build), `TASK-034` (live two-client `Socket.IO` chat + airplane-mode retry), and `TASK-038` (push notification tap deep linking).

---

## 10. Database Migration Sequence

All database work executes via **forward-only timestamped SQL migrations** strictly in dependency order (`5` cohesive migrations across `TASK-007` and `TASK-008`, excluding PostGIS system tables):

| Migration Order | Task ID | Tables & Extensions Created | Key Constraints & Indexes | Migration Dependencies | Rollback Strategy | Required DB Tests |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **`0001_extensions_ref`** *(Batch 01)* | `TASK-007` | Extensions `pgcrypto`, `postgis`; Tables `neighborhoods`, `activity_categories`, `interests` | `UNIQUE (city_code, slug)`, `GIST (centroid)`, self-FK `interests.parent_id` | PostgreSQL + PostGIS package installed | Local dev schema drop/reset; never run destructive `DROP EXTENSION postgis` in prod | Verify `ST_Distance` Pune sample points & slug uniqueness |
| **`0002_identity_media`** *(Batch 02)* | `TASK-007` | `users`, `user_sessions`, `media_assets`, `user_profiles`, `user_interests` | `UNIQUE (LOWER(email)) WHERE status <> 'DELETED'`, `UNIQUE (refresh_token_hash)`, `PK (user_id, interest_id)`, `byte_size <= 5MB` check | `0001_extensions_ref` | Additive column deprecation only in prod; scripted `DROP TABLE` for disposable test DBs | Unique email constraint, session cascade delete, check constraints on radius `(2,5,10,20)` |
| **`0003_communities_activities`** *(Batch 03)* | `TASK-008` | `communities`, `community_members`, `activities`, `activity_participants`, `activity_join_requests`, `activity_feedback`, `saved_activities` | `GIST (venue_location)`, functional `GIST ((venue_location::geometry))`, `joined_count <= max_participants`, `end_time > start_time`, `UNIQUE (activity_id, requester_user_id) WHERE status = 'PENDING'` | `0002_identity_media` | Never drop `activities` or `participants` without archival backup; use status flags for hotfixes | Concurrency `FOR UPDATE` test, partial unique request check, PostGIS `ST_MakeEnvelope` `EXPLAIN ANALYZE` |
| **`0004_connections_messaging`** *(Batch 04)* | `TASK-008` | `connection_requests`, `user_connections`, `conversations`, `conversation_members`, `messages` | `CHECK (user_a_id < user_b_id)`, symmetric `LEAST/GREATEST` pending unique index, exclusive `ACTIVITY_GROUP`/`DIRECT` check, **`UNIQUE (conversation_id, sender_id, client_message_id)`** | `0003_communities_activities` | Never alter/drop `messages` blindly in prod; additive backward-compatible columns only | Canonical friendship pair constraint test, message `client_message_id` dedupe test |
| **`0005_notifications_safety`** *(Batch 05)* | `TASK-008` | `notifications`, `notification_preferences`, `push_tokens`, `user_blocks`, `reports`, `moderation_actions`, `admin_audit_logs` | `CHECK (blocker_id <> blocked_id)`, **`UNIQUE (reporter_user_id, target_type, target_id)`**, immutable `JSONB` `evidence_snapshot` | `0004_connections_messaging` | Append-only audit logs never modified backwards | Block self-check rejection, duplicate report rejection (`409`), reporter purge `ON DELETE SET NULL` safety |

---

## 11. Testing Strategy

Automated testing runs **inside every task**, never saved for Phase 15 alone:

| Test Layer | Tooling Stack | Scope & Gate Standards |
| :--- | :--- | :--- |
| **1. Backend Unit Tests** | Jest | Pure service/validator logic (`Auth`, `HomeFeed` heuristic weights, `IST` quiet-hours window calculation, residential-keyword regex, `LateCancel` cutoffs). Run on every PR. |
| **2. Backend Database & PostGIS Integration** | Jest + Real Ephemeral PostgreSQL/PostGIS + Redis | All SQL migrations, constraints, **5-writer parallel `Join` race condition**, `ST_DWithin`/`ST_MakeEnvelope` spatial accuracy, Redis OTP TTL/cooldowns, and `EXPLAIN ANALYZE` index usage (`<= 50ms` query plan target). |
| **3. Backend REST API Contract Tests** | Supertest | Full `79`-endpoint envelope verification (`success/error`), `400` unknown field rejection (`forbidNonWhitelisted`), `401/403` IDOR & RBAC checks, DPDP `18+` & soft/hard purge scrubbing. |
| **4. Backend WebSocket Tests** | `socket.io-client` + Redis | WS JWT handshake + `jti` revocation denial, `conversation:join` ACL & block guard, `message:send -> ack -> broadcast`, `clientMessageId` duplicate suppression, rate limits. |
| **5. Mobile Unit Tests** | Jest | Zod form schemas, currency/distance/IST formatters, single-flight 401 refresh lock logic (`TASK-011`), Explore filter selector helpers. |
| **6. Mobile Component Tests** | React Native Testing Library (RNTL) | All design-system primitives (`Button`, `TextInputField`, `BottomSheet`), all `5` `ActivityCard` variants, conditional `SCR-ACT-01` footer renders, screen empty/error/offline UI renders. |
| **7. Mobile API Integration Tests** | RNTL + **MSW (Mock Service Worker)** | TanStack Query caching, optimistic bookmark/join rollbacks, `401` token refresh replay, `409 ACTIVITY_FULL` conflict modal flow. |
| **8. Mobile End-to-End Critical Journeys** | **Maestro** (on `expo-dev-client` emulator) | Full `5` core launch flows (`TASK-045`): Auth/Onboarding -> Discovery/Map -> Create/Approve -> Chat Offline/Retry & Connections -> Report/Block/DPDP Delete. |
| **9. Regression & Accessibility Verification** | Automated Regression + TalkBack/VoiceOver Manual Matrix | Full Jest + Supertest + Maestro run before sign-off (`TASK-046`), verifying WCAG AA contrast, `48dp` targets, `1.35×` scaling, and Reduced Motion behavior. |

---

## 12. Progress Tracking

### 12.1 Task Lifecycle States
Track active engineering status strictly in `docs/planning/PROGRESS_LOG.md` (bootstrapped in `TASK-001`) using these `5` permitted states:
- **`NOT_STARTED`:** Prerequisites open or pending turn in queue.
- **`IN_PROGRESS`:** Actively assigned to developer/AI agent.
- **`BLOCKED`:** Halted by unresolved external credential, founder decision, or failing dependency.
- **`IN_REVIEW`:** Code written; awaiting automated test pass verification & solo-dev review checklist (`TRD §18`).
- **`COMPLETED`:** Code + tests executed **after final edit** with `100%` pass, zero `console.log`/PII leaks, and completion record logged below. *(Never mark `COMPLETED` merely because code generated!)*

### 12.2 Completion Log Schema (Maintained in `PROGRESS_LOG.md`)

| Field | Required Entry Content |
| :--- | :--- |
| **`task_id`** | e.g., `TASK-019` |
| **`status`** | `NOT_STARTED \| IN_PROGRESS \| BLOCKED \| IN_REVIEW \| COMPLETED` |
| **`completion_date`** | `YYYY-MM-DD` *(when verified)* |
| **`files_changed`** | Exact list of created/modified source, test, and migration files |
| **`tests_executed`** | Exact commands executed (e.g., `npm run test:api -- activities.spec.ts`) |
| **`test_results`** | Total specs passed / skipped / failed (`0` skipped assertions permitted) |
| **`known_issues`** | Non-blocking minor observations (or `"None"`) |
| **`remaining_work`** | Explicit follow-ups deferred (or `"None"`) |

---

## 13. MVP Priorities

| Priority Tier | Tasks / Features Included | Release & Deferral Boundary |
| :--- | :--- | :--- |
| **1. MVP Blockers** *(Must ship for Day-1 Pune usability & compliance)* | `Phases 0–4` (Foundation, Auth `18+`/OTP, Onboarding), `Phase 5` (`Home` & `Explore`), `Phase 6` (`Detail`, Atomic Join, Host Queue, Lifecycle), `Phase 7` (`Create/Edit/Cancel`, Public-venue guardrails), `Phase 10` (`Activity Chat` & `1:1 Connection DM`, Socket.IO + Retry), `Phase 13` (`Safety Centre`, `112/1091`, Reporting, Bidirectional Block, `14d` DPDP Deletion), `Phase 15` (`QA`). | App cannot enter private beta without every MVP Blocker verified green. |
| **2. MVP Required** *(Core launch completeness & differentiators)* | `Phase 8` (`EXTROLY Map` viewport pins, clustering, preview, neighborhood privacy), `Phase 9` (`Public Member Profile`, Co-participant Connections), `Phase 11` (`Curated Seed Pune Communities`), `Phase 12` (`Notifications Centre`, Reminders `T-24h`/`T-2h`, Deep Links), `Phase 14` (`Saved Plans`, Settings UI). | Required for public Pune launch (`Month 1–3`). |
| **3. MVP Optional** *(Safe to trim if schedule compresses without hurting safety)* | Volatile `typing:start/stop` WS indicator (`TASK-032`), `Profile` optional Group/Availability progressive prefs (`TASK-015`/`020` collapsible accordion), `Reminder T-24h` (keep `T-2h` urgent ping minimum), rich Home `Trending` badge styling. | Keep clean UI fallbacks if toggled off via feature flags. |
| **4. Phase 2 — Social Growth** *(Post-launch retention features explicitly NOT coded in MVP)* | Spontaneous `"I'm Free"` status & Quick Plans (`10` Stitch screens), Standalone People Search & Suggested People (`SCR-PPL-03`), Self-Serve Community Creation (`SCR-COM-03`), Community Posts/Discussions & Community Group Chat (`SCR-COM-04`), Google & Apple Sign-In + SMS OTP, Waitlists, 4-digit/QR Check-In & Public Host Star Reviews, Chat Photo Sharing & Message Requests, `"Appearance"` Dark Mode Switcher UI, Invite/QR links. | Build **after** Pune core weekly activity liquidity reaches pilot targets (`PRD §25`). |
| **5. Phase 3 — Platform & Monetization** *(Excluded)* | Paid Hosted Experiences, Razorpay/UPI Checkout, Refunds, Host Earnings/Payouts, Govt ID KYC (`user_verification`), Opt-In Mutual Friend Live Location Sharing & **Ghost Mode** (`locshare:session:*`), `"I arrived safely"` timer, Pro Community SaaS tools. | Requires Trust maturity + payment/KYC legal setup. |
| **6. Future Ideas** *(Long-term)* | AI/ML hobby semantic matching, Multi-city expansion (`Bengaluru`, `Mumbai`, `Hyderabad`), Marathi/Hindi localization, Campus `.ac.in` circles. | Post-Month 14 backlog. |

---

## 14. Risks and Mitigations

| Risk Area | Probability / Severity | Impact | Planned Mitigation Inside This Roadmap |
| :--- | :---: | :--- | :--- |
| **1. `@rnmapbox/maps` Expo Dev Build Friction** | High / High | Cannot test map screens in Expo Go; native build errors on Windows/macOS. | Initialize `expo-dev-client` + Mapbox Config Plugin upfront in **`TASK-003`**, verify native prebuild immediately, and test headless Jest mocks for fast component loops (`TASK-027`). |
| **2. Concurrent Join Race Conditions / Overbooking** | Medium / Critical | Two users grab the 6th/6 spot, violating venue limits and chat access. | Implement pessimistic `SELECT ... FOR UPDATE` inside **`TASK-019`/`020`** and prove invariant via `Promise.all` Postgres race tests (`TASK-044`). |
| **3. PostGIS Migration vs ORM Conflicts** | Medium / High | Auto-sync ORMs break or try dropping `spatial_ref_sys`. | Mandate explicit forward-only SQL migrations excluding PostGIS system tables (`TASK-007`) tested cleanly against ephemeral PostGIS. |
| **4. Accidental Phase 2/3 Scope Creep via Stitch Prototypes** | High / High | Coding agents blindly copy `4.9★` stars, Waitlist buttons, Aadhaar fields, or `"Groups"` Tab 4 labels from HTML files. | Every prompt explicitly references `UI_UX_BRIEF.md` overrides (`§19 Consistency Checklist`) and lists exact Stitch exclusions in its `Restrictions` block. |
| **5. Photo EXIF Location Leaks & Residential Venues** | Medium / Critical | Personal home address leaks via raw camera GPS headers or `"my flat"` descriptions. | Dual protection: client resize/re-encode strip (`TASK-014`) + server `R2 HeadObject` EXIF check (`TASK-009`), plus shared Zod/NestJS residential regex blocklist (`TASK-002` / `023`). |
| **6. Unresolved Founder Decisions Causing Rework** | High / Medium | Reversing `PRD #3` (Self-serve Communities) or `PRD #5` (Host-to-Joiner DMs) after `Phase 9–11` forces refactor. | Surface decisions explicitly in Section 15 right before starting dependent Phases; schema cleanly reserves columns (`communities.join_policy`) to stay extensible. |

---

## 15. Open Decisions

Confirm these open items with the Founder / Technical Lead prior to executing the corresponding blocked tasks:

1. **Monorepo & Shared Zod Strategy (`TRD ADR-009`) — Blocks `TASK-001`:** Confirm TypeScript workspace monorepo (`apps/mobile`, `apps/api`, `packages/contracts`) vs dual independent repos. *(Plan recommends Monorepo.)*
2. **Database ORM Selection (`TRD ADR-004`) — Blocks `TASK-007`:** Confirm **Drizzle ORM** (SQL-first, PostGIS-native composability) vs **Prisma + `$queryRaw`**. *(Plan assumes SQL-controlled migrations either way.)*
3. **Cloudflare R2 & Mapbox Budget/Credentials (`TRD ADR-008`, `PRD #9`) — Blocks `TASK-003` & `TASK-009`:** Confirm R2 bucket + Mapbox public & downloads tokens.
4. **Minimum Age Policy `18+` vs `<18` Parental Consent (`PRD #1`) — Blocks `TASK-010`:** Strict `18+` default assumed under DPDP Act 2023.
5. **MVP Communities Depth (`PRD #3`) — Blocks `TASK-035`:** Confirm Lean Curated Seed Communities (`MVP`) vs promoting Self-Serve Creation/Posts into MVP.
6. **Pre-Connection Host-to-Joiner 1:1 DMs (`PRD #5`) — Blocks `TASK-029` / `031`:** Confirm Connections-only DMs vs scoped activity-inquiry DMs.
7. **Invite-Link Private Plans, Women-Only Safety Tags & Attendance Policy (`PRD #6, #7, #8`) — Blocks `TASK-023`:** Finalize optional visibility/tag fields before `Batch 03` migration freeze if needed Day 1.
8. **`Space Mono` Indian Rupee (`₹`) Native Font Verification (`UI_UX_BRIEF §22`):** Test glyph metrics on Android during `TASK-004`; fall back cleanly to `Instrument Sans` inline span for `₹` symbol if distorted.

---

## 16. Definition of Project Completion

EXTROLY MVP software development is declared **COMPLETE** only when **all** conditions below hold true:

1. **All `46` Tasks (`TASK-001` through `TASK-046`) Marked `COMPLETED`** in `docs/planning/PROGRESS_LOG.md` with verified automated test outputs after final edits.
2. **Full Schema & API Fidelity:** All `27` PostgreSQL + PostGIS tables, spatial indexes, `79` REST endpoints (`/api/v1/*`), and `9` Socket.IO chat contracts operate cleanly against local Postgres/PostGIS & Redis with seeded synthetic Pune pilot data (`TASK-008`).
3. **All `47` Canonical MVP Screens Implemented:** Zero broken links, zero placeholder Google image URLs, canonical 5-tab `Home | Explore | Create | Inbox | Profile` navigation everywhere, and zero unapproved Phase 2/3 feature leaks.
4. **End-to-End Automated Test Gate Passing:**
   - Backend unit, Postgres/PostGIS integration, concurrency race tests, `Supertest` contract checks, and `socket.io-client` suites pass `100%`.
   - Mobile Zod/RNTL/MSW suites and all `5` Maestro Dev-Build E2E journeys pass `100%`.
5. **Safety, Privacy & DPDP Verification:** `18+` gate verified, zero private user coordinates logged or exposed, exact meetup gates masked until join confirmed, bidirectional blocking enforced everywhere, EXIF stripped on uploads, offline Emergency Helplines active, and `14-day` DPDP soft/hard deletion verified.
6. **Accessibility & Performance Sign-Off (`TASK-046`):** WCAG 2.1 AA contrast check (`0` violations), `>= 48dp` interactive hit targets via `hitSlop`, `1.35×` dynamic font scaling pass, Reduced Motion compliance, `<= 50ms` `P95` DB query plans, and `<= 2.5s` cold-launch goal verified on emulator/test hardware.
