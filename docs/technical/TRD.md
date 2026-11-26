# EXTROLY — Technical Requirements Document (TRD)

> **Tagline:** *Create your own circle.*  
> **Document Path:** `docs/technical/TRD.md`  
> **Status:** Draft v1.0 — Ready for Founder & Technical Review  
> **Stage:** Technical Architecture Specification (Pre-App Flow, Pre-UI/UX Brief, Pre-Schema, Pre-Implementation)  
> **Authoritative Product Baseline:** [PRD.md](../product/PRD.md) (`Draft v1.0`), [Design Index](../design/README.md), [extroly_design_system.md](../design/stitch_application_ui_redesign/extroly_design_system.md)  
> **Prepared On:** November 26, 2026

---

## Table of Contents

1. [Document Overview](#1-document-overview)
2. [Architecture Objectives](#2-architecture-objectives)
3. [Confirmed Technology Stack](#3-confirmed-technology-stack)
4. [System Architecture](#4-system-architecture)
5. [Mobile Architecture (React Native + Expo)](#5-mobile-architecture-react-native--expo)
6. [Backend Architecture (NestJS Modular Monolith)](#6-backend-architecture-nestjs-modular-monolith)
7. [Database Architecture (PostgreSQL + PostGIS)](#7-database-architecture-postgresql--postgis)
8. [Redis Architecture](#8-redis-architecture)
9. [Authentication and Authorization](#9-authentication-and-authorization)
10. [API Architecture](#10-api-architecture)
11. [Real-Time Architecture (Socket.IO)](#11-real-time-architecture-socketio)
12. [Mapbox and Location Architecture](#12-mapbox-and-location-architecture)
13. [Media Architecture](#13-media-architecture)
14. [Security Requirements](#14-security-requirements)
15. [Performance Requirements](#15-performance-requirements)
16. [Testing Architecture](#16-testing-architecture)
17. [Accessibility and Platform Compatibility](#17-accessibility-and-platform-compatibility)
18. [Development Standards](#18-development-standards)
19. [Architecture Decision Records (ADRs)](#19-architecture-decision-records-adrs)
20. [Risks and Open Questions](#20-risks-and-open-questions)

---

## 1. Document Overview

### 1.1 Purpose & Scope
This Technical Requirements Document (TRD) defines the end-to-end technical architecture, engineering patterns, security posture, data boundaries, real-time messaging architecture, geospatial design, testing strategy, and architectural decisions for **EXTROLY**—a consumer mobile social activity and friendship platform launching initially in **Pune, India**.

It translates the functional requirements, product rules, safety baselines, and phased roadmap defined in [PRD.md](../product/PRD.md) into an implementation-ready blueprint tailored for a **solo developer or very small startup engineering team**.

### 1.2 Baseline Documentation Audit
- **`docs/product/PRD.md`:** Read and treated as the authoritative product baseline. Because `PRD.md` is currently `Draft v1.0` with **9 Open Founder Decisions** (Section 27 of PRD), any technical decision coupled to those unresolved product rules is explicitly marked `Pending Founder Decision` in [Section 19](#19-architecture-decision-records-adrs) and [Section 20](#20-risks-and-open-questions) rather than silently overridden.
- **`README.md` (Repository Root):** Does not yet exist in this greenfield repository (`docs/design/README.md` exists and serves as the Stitch UI inventory).
- **`docs/design/`:** Contains `extroly_design_system.md` (Cobalt Blue `#0037B0` / Ocean Teal `#00677F` / Ice Blue `#F6FAFE`, `Sora`, `Instrument Sans`, `Space Mono`, `390px` baseline) and 315 Stitch HTML screen references. Per PRD alignment, MVP implements only the MVP subset (~one-third of screens) while keeping the architecture cleanly extensible for Phase 2 and Phase 3.

### 1.3 Boundaries (Out of Scope for This Document)
This document intentionally **excludes**:
- Application code, migrations, controllers, services, or component implementations.
- Detailed screen-by-screen navigation flows (deferred to `APP_FLOW.md`).
- Visual layout specifications (deferred to `UI_UX_DESIGN_BRIEF.md`).
- Full table DDL and complete REST/Socket endpoint contracts (deferred to `BACKEND_SCHEMA_API.md`).
- Sprint/milestone implementation roadmaps and DevOps/infrastructure setup (Docker, Kubernetes, Terraform, CI/CD, cloud hosting).

---

## 2. Architecture Objectives

1. **Solo-Developer Maintainability (Modular Monolith):** Avoid premature microservices, distributed transaction headaches, and multi-repo fragmentation. A strictly modular NestJS backend paired with PostgreSQL/PostGIS and Redis maximizes velocity and debuggability.
2. **Strict Separation of MVP vs Future Phases:** Engineer clean module boundaries so Phase 2 (*Spontaneous "I'm Free"*, self-serve Communities, People Search, Waitlists) and Phase 3 (*Paid Hosted Experiences*, *Ghost Mode live location*) plug in cleanly without bloating or destabilizing MVP.
3. **Privacy & Safety by Architecture (India-First & DPDP Act, 2023):** Enforce `18+` gating, minimal PII storage, neighborhood-level location rounding, progressive disclosure of exact meetup gates, bidirectional blocking filters at query layer, and zero unencrypted token storage.
4. **Real-World Reliability Over Vanity Speed:** Guarantee atomic spot-capacity reservation (preventing overbooking race conditions), durable PostgreSQL-backed messaging (no lost chat messages on socket drops), and graceful degraded/offline reading on Indian mobile networks.
5. **Strict Client/Server State Boundaries:** Keep server state cleanly in TanStack Query, UI/ephemeral client state in Zustand, and transient coordination state in Redis—eliminating dual sources of truth.

---

## 3. Confirmed Technology Stack

> **Version Policy:** Exact package versions are intentionally **not hardcoded or invented here**. At implementation initialization, the team must select current stable LTS releases verified compatible with the chosen Expo SDK release matrix (`npx expo install` compatibility checks) and NestJS LTS release line.

| Layer | Confirmed Technology | Architectural Role & Compatibility Notes |
| :--- | :--- | :--- |
| **Mobile App** | React Native + Expo + TypeScript | Cross-platform iOS/Android app. **Critical Compatibility Note:** Because Mapbox (`@rnmapbox/maps`) embeds native Mapbox SDK bindings via an Expo Config Plugin, the app **cannot run inside standard Expo Go** and **requires Expo Development Builds** (`expo-dev-client` / native prebuild) with React Native New Architecture compatibility verified at setup time. |
| **Mobile Routing** | Expo Router | File-based native navigation mirroring the canonical 5-tab bar (`Home`, `Explore`, `Create`, `Inbox`, `Profile`), protected route groups, and deep linking. |
| **Mobile Client State** | Zustand | Lightweight synchronous client-only state (auth session hydration metadata, onboarding draft steps, map filter UI state, active toast/offline flags). **Never** stores server entity caches. |
| **Mobile Server State** | TanStack Query | Caching, background refetch, infinite pagination, optimistic mutations, and offline cache persistence for REST API data. |
| **Backend** | NestJS + TypeScript | Modular monolith structured into feature-isolated modules with dependency injection, Pipes, Guards, and Interceptors. |
| **Backend API & Realtime** | REST API + Socket.IO | REST over HTTPS for all CRUD, discovery, auth, safety, and profile workflows; Socket.IO (`@nestjs/platform-socket.io`) strictly for active messaging rooms and genuine live updates. |
| **Primary Database** | PostgreSQL + PostGIS | Authoritative relational store with `PostGIS` spatial extension (`geography(Point, 4326)` + `GIST` indexes) for radius and viewport bounding-box activity queries. |
| **Cache & Ephemeral Store** | Redis | Rate limiting, OTP/email verification cooldowns, short-lived read caches, Socket.IO coordination/adapter, and future Phase 2/3 ephemeral presence/availability/live-sharing TTL state. |
| **Maps** | Mapbox (`@rnmapbox/maps`) | Native vector map rendering, marker clustering, and bounding-box discovery in Explore Map. Requires public runtime token + build-time downloads token (`MAPBOX_DOWNLOADS_TOKEN`). |

---

## 4. System Architecture

### 4.1 High-Level System Architecture Diagram

```mermaid
flowchart TB
    subgraph Mobile["Mobile Client (React Native + Expo Dev Build)"]
        Router["Expo Router (5-Tab Shell + Sub-flows)"]
        TQ["TanStack Query (Server State Cache)"]
        Zustand["Zustand (Auth Session & UI State)"]
        SecureStore["Expo SecureStore (Refresh Token)"]
        MapboxSDK["Mapbox Native SDK (@rnmapbox/maps)"]
        SocketClient["Socket.IO Client"]
    end

    subgraph Edge["External / Edge Services"]
        MapTiles["Mapbox Vector Tiles & Geocoding API"]
        R2["Cloudflare R2 (S3-Compatible Media Store)"]
        EmailSvc["Transactional Email Provider (OTP / Alerts)"]
        PushSvc["Expo Push / FCM / APNs"]
    end

    subgraph Backend["NestJS Modular Monolith"]
        Gateway["REST Controllers (/api/v1/*)"]
        WS["Socket.IO Gateway (/realtime)"]
        Auth["Auth & Guard Layer (JWT + RBAC + Ownership)"]
        CoreModules["Feature Modules (Activities, Discovery, Messaging, Safety, etc.)"]
        Jobs["In-Process Scheduler / Async Workers (Reminders, Expiry)"]
    end

    subgraph Data["Data Layer"]
        PG[("PostgreSQL + PostGIS (Source of Truth)")]
        Redis[("Redis (TTL Caches, Rate Limits, Presence, Pub/Sub)")]
    end

    Router --> TQ
    Router --> Zustand
    Router --> MapboxSDK
    Zustand --> SecureStore
    TQ -- "HTTPS JSON (Bearer Access JWT)" --> Gateway
    SocketClient -- "WSS (JWT Handshake)" --> WS
    MapboxSDK -- "Vector Tiles" --> MapTiles
    Mobile -- "Direct PUT / GET (Presigned URL)" --> R2

    Gateway --> Auth --> CoreModules
    WS --> Auth
    WS --> CoreModules
    Jobs --> CoreModules

    CoreModules --> PG
    CoreModules --> Redis
    WS -. "Pub/Sub & Presence" .-> Redis
    CoreModules -- "Presigned URL Signing" --> R2
    CoreModules -- "OTP / Reset" --> EmailSvc
    Jobs -- "T-24h / T-2h / Updates" --> PushSvc
```

### 4.2 Architectural Flow Summary
1. **API & Data Flow:** Mobile UI components read server entities solely via TanStack Query hooks calling a typed REST API client (`/api/v1/*`). NestJS controllers validate DTOs, verify JWT & resource authorization, delegate business rules to domain services, and persist/query PostgreSQL/PostGIS.
2. **Real-Time Communication Flow:** Socket.IO establishes an authenticated WebSocket connection **only** when the user enters authenticated app sessions requiring real-time chat updates. Incoming messages are always persisted to PostgreSQL **first**, acknowledged to the sender, and then broadcast to authorized room members (with push fallback for offline participants).
3. **Authentication Flow:** Email + Password login (post-OTP verification) returns a short-lived JWT Access Token (kept in memory / Zustand) and a rotating opaque/hashed Refresh Token persisted in `expo-secure-store`. Expired access tokens transparently trigger a single-flight silent refresh interceptor before retrying failed HTTP requests.
4. **Media Handling Flow:** Mobile compresses and resizes images locally, requests a short-lived presigned `PUT` URL from the NestJS Media module, uploads binary directly to **Cloudflare R2**, and confirms upload metadata to NestJS. Media never streams through the NestJS API server.
5. **Map & Location Flow:** Map tiles stream directly from Mapbox to `@rnmapbox/maps`. Activity marker coordinates are fetched via viewport bounding-box REST requests (`GET /api/v1/discovery/map`) backed by PostGIS `GIST` spatial indexes—never querying all city activities at once.
6. **Caching Strategy:**
   - *Client:* TanStack Query `staleTime` caching per domain (`Home/Explore: short TTL`, `Profile/Interests: longer TTL`, `Chat messages: real-time invalidation + cursor cache`).
   - *Server (Redis):* Short-TTL caching (`30s–120s`) for high-read seed lists (categories, curated Pune communities, trending/city snapshots) and rate-limit counters; **never** cache personalized private/blocked views without user-safe scoping.

---

## 5. Mobile Architecture (React Native + Expo)

### 5.1 Expo Project & Feature-Based Organization
Organize the Expo codebase using **Expo Router `app/` for thin route entry files** and **`src/` for all business logic, features, and shared UI**, preventing route clutter:

- `app/` — Pure routing files only:
  - `(auth)/` — Splash, Welcome, Onboarding slides, Sign In, Sign Up, OTP Verification, Forgot/Reset Password.
  - `(onboarding)/` — Lean 4-step Profile Setup (`about-you`, `interests`, `neighborhood`, `preview`).
  - `(tabs)/` — Canonical 5-tab layout: `index` (**Home**), `explore` (**Explore + Map toggle**), `create-trigger` (**Central Create tab button opening Create stack**), `inbox` (**Inbox**), `profile` (**Profile**).
  - `activities/[id]/` — Activity Detail, Participants, Join Request, Edit, Cancel, Feedback.
  - `activities/create/` — 3-step Create Activity wizard + Preview.
  - `chat/[threadId]/` — Activity Group Chat or 1:1 Direct Chat room.
  - `communities/` — Discover Communities, Community Detail, Community Activities.
  - `safety/` — Safety Centre, Meet Safely Guide, Emergency Helplines, Report flows, Blocked Users.
  - `settings/` — Account Settings, Preferences, Notifications, Delete Account.
- `src/features/<domain>/` — Self-contained domain modules (`auth`, `profile`, `home`, `explore`, `map`, `activities`, `connections`, `messaging`, `communities`, `notifications`, `safety`). Each feature holds its own `api/`, `hooks/` (TanStack Query), `schemas/` (Zod), `components/`, and `types/`.
- `src/shared/` — Cross-cutting UI primitives, API client, theme tokens, permission hooks, formatters, and error boundary wrappers.

### 5.2 Shared Component & Design Token Architecture
Align strictly with [extroly_design_system.md](../design/stitch_application_ui_redesign/extroly_design_system.md):
- **`src/shared/theme/`:** Centralizes light/dark semantic color tokens (`primary: #0037B0`, `secondary: #00677F`, `surface: #F6FAFE`, `surfaceContainerLowest: #FFFFFF`, `error: #BA1A1A`), typography scale (`Sora`, `Instrument Sans`, `Space Mono` loaded via `expo-font`), `4px`/`8px` spacing scale, corner radii (`rounded-xl: 20px`, `rounded-full`), and motion durations (`100ms` / `220ms`).
- **`src/shared/components/`:** Reusable design-system primitives (`Button`, `PillChip`, `Avatar`, `ActivityCard`, `SearchBar`, `BottomSheet`, `EmptyState`, `ErrorState`, `SkeletonLoader`, `OfflineBanner`, `SafetyCallout`). Feature components compose these primitives rather than re-styling raw Views.

### 5.3 State Management Rules (Strict Separation)

| State Category | Owner | Examples | Forbidden Practice |
| :--- | :--- | :--- | :--- |
| **Local UI State** | React `useState` / React Hook Form | Text inputs, modal open flags, step validation state, selected filter sheet draft before pressing `Apply`. | Putting transient form inputs in global store unless multi-step persistence is needed. |
| **Global Client State** | **Zustand** | Auth bootstrap status (`loading / authenticated / unauthenticated`), in-memory access token, active socket connection status, active Pune neighborhood filter override, offline connectivity banner state, multi-step `Create Activity` unsaved draft. | **NEVER** duplicate API lists (activities, profiles, messages, communities, notifications) into Zustand. |
| **Server State** | **TanStack Query** | Activity feeds, activity details, participant rosters, Explore results, Map pins, Connections, Inbox threads, Chat messages, Notifications, User Profile. | Manually `useEffect + fetch` into Zustand slices. |
| **Sensitive Credential State** | **Expo SecureStore** | Refresh token and device installation ID. | Storing JWTs/refresh tokens in `AsyncStorage` or unencrypted MMKV. |

### 5.4 API Client, Auth Session & Error Handling
- **HTTP Client (`src/shared/api/client.ts`):** Wrapper (e.g., `fetch` or `axios` instance) configured with base URL, request correlation ID header, `Authorization: Bearer <accessToken>` injection, and a **single-flight 401 refresh lock** (queues concurrent 401s while one `/auth/refresh` runs; if refresh fails, clears SecureStore + Zustand auth state and redirects cleanly to Sign In with a `"Session expired"` notice).
- **Form Validation:** `React Hook Form` + shared `Zod` schemas mirroring backend DTO bounds (character lengths, future start time `>= 30 mins`, capacity `2–30`, `18+` DOB check, public-venue residential keyword warning).
- **Loading, Empty & Error States:** Every query-backed screen uses a standardized state wrapper handling `isLoading` (skeleton placeholders), `isError` (actionable error banner + `Retry` button preserving input), and `data.length === 0` (context-specific empty state + recovery CTA, e.g., `Create this plan` or `Reset filters`).

### 5.5 Offline Behavior, Deep Linking & Permissions
- **Offline Behavior:** Monitor connectivity via `@react-native-community/netinfo`. Persist safe non-sensitive TanStack Query caches (e.g., Home feed, My Activities, recent Chat messages) for read-only viewing when offline, surface a non-blocking `"You're offline — showing cached plans"` banner, and disable or fail-fast write mutations (Create, Join, Send Message shows `Failed — Tap to retry`).
- **Deep Linking:** Configure Expo Router universal/app links (`extroly://` scheme + HTTPS universal links in Phase 2) supporting direct routing to `/activities/[id]`, `/communities/[id]`, and `/inbox` notifications; unauthenticated taps store the pending deep-link path in Zustand and resume after login.
- **Permission Handling:** Wrap Location (`expo-location`) and Push (`expo-notifications`) requests behind an **in-app educational pre-prompt modal** explaining *why* the permission helps (e.g., *"See plans near Baner — your exact address is never shared"*). Denying location permission smoothly falls back to the user's manually selected Pune neighborhood with zero nag loops.

---

## 6. Backend Architecture (NestJS Modular Monolith)

### 6.1 Modular Monolith Structure & Common Conventions
All server logic runs within a single NestJS TypeScript application organized into strictly encapsulated domain modules under `src/modules/`. Cross-module communication occurs **exclusively via exported public module services** or internal domain events (`@nestjs/event-emitter` for decoupled side effects like notifications)—never by importing another module's repository or database tables directly.

**Cross-Cutting Backend Conventions:**
- **Dependency Injection:** Standard NestJS constructor-based DI; global infrastructure modules (`DatabaseModule`, `RedisModule`, `ConfigModule`, `LoggerModule`) marked `@Global()`.
- **Validation:** Global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) rejecting unexpected fields to prevent mass-assignment.
- **Error Handling:** Global `HttpExceptionFilter` formatting every error into a deterministic JSON envelope containing error code, human-readable message, optional field-level validation array, timestamp, and `requestId` (never leaking stack traces or SQL errors in production).
- **Logging:** Structured JSON logging (e.g., Pino) attaching `requestId`, `userId` (if authenticated), latency, and status code, with strict redaction of passwords, OTPs, tokens, emails, and coordinates.
- **Authentication & Authorization:** Global `JwtAuthGuard` (opt-out via `@Public()` decorator for login/register/health), paired with `RolesGuard` and resource-level ownership/membership policies inside services or dedicated policy guards.
- **Pagination & Versioning:** Global URI prefix `/api/v1`; cursor-based pagination for feeds/chats/notifications and deterministic offset/cursor pagination for Explore search.

### 6.2 NestJS Module Breakdown

| Module | Responsibility | Dependencies | Controllers | Services | DTOs / Validation | Entities / DAL | Guards & Authorization |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Authentication** | Registration, 18+ DOB gate, Email OTP issue/verify, Login, Refresh rotation, Password reset, Logout. | Users, Redis, Email, Audit | `AuthController` (`/auth/*`) | `AuthService`, `OtpService`, `TokenService` | `RegisterDto`, `VerifyOtpDto`, `LoginDto`, `RefreshDto`, `ForgotPasswordDto`, `ResetPasswordDto` | `auth_sessions`, `password_resets` | `@Public()` on auth endpoints; strict IP/email Redis rate-limit guard; `JwtAuthGuard` on `/logout`. |
| **2. Users** | Core user record, account status (`active/suspended/banned/deleted`), DPDP soft/hard deletion lifecycle. | Auth, Media, Safety | `UsersController` (`/users/me/*`) | `UsersService`, `AccountDeletionService` | `DeleteAccountDto`, `AccountStatusDto` | `users` | `JwtAuthGuard`; user can mutate only `me`. |
| **3. Profiles** | Display name, bio, avatar key, neighborhood, radius, social/availability prefs, completion %. | Users, Interests, Location, Media | `ProfilesController` (`/profiles/*`) | `ProfilesService`, `ProfileCompletionService` | `UpdateProfileDto`, `ProfilePreferencesDto` | `user_profiles` | `JwtAuthGuard`; public view strips DOB/email/GPS; respects bidirectional `blocks`. |
| **4. Interests** | Master category/interest taxonomy + user-selected interest mappings. | Users | `InterestsController` (`/interests/*`) | `InterestsService` | `SetUserInterestsDto` (min 3 validated) | `interest_categories`, `interests`, `user_interests` | `JwtAuthGuard`; read-only master list (cached in Redis); write scoped to `me`. |
| **5. Activities** | Activity CRUD, Preview validation, Public-venue check, Atomic Join/Request/Leave, Host approval/removal, Lifecycle & Feedback. | Profiles, Location, Messaging, Notifications, Safety | `ActivitiesController` (`/activities/*`) | `ActivitiesService`, `ParticipationService`, `ActivityLifecycleService`, `FeedbackService` | `CreateActivityDto`, `UpdateActivityDto`, `JoinActivityDto`, `RespondRequestDto`, `CancelActivityDto`, `FeedbackDto` | `activities`, `activity_participants`, `activity_feedback` | `JwtAuthGuard`; `HostOwnershipGuard` for edit/cancel/approve; verified email + account standing checks. |
| **6. Discovery** | Home rule-based scoring feed, Explore search/filters/sort, Map bounding-box markers & clusters, Saved bookmarks. | Activities, Interests, Location, Communities, Safety | `DiscoveryController` (`/discovery/*`, `/saved/*`) | `HomeFeedService`, `ExploreService`, `MapDiscoveryService`, `SavedActivitiesService` | `HomeFeedQueryDto`, `ExploreFilterDto`, `MapBoundsQueryDto` | Read queries + `saved_activities` | `JwtAuthGuard`; enforces blocked-user filtering & hides exact meetup pin unless joined. |
| **7. Location** | Pune neighborhood catalog, rounded distance helpers, PostGIS query primitives, privacy settings (and Phase 3 Ghost Mode). | Profiles | `LocationController` (`/locations/*`) | `LocationService`, `NeighborhoodService` | `SetNeighborhoodDto`, `LocationPrivacyDto` | `neighborhoods`, `location_privacy_settings` | `JwtAuthGuard`; rejects non-public/residential flags; enforces coordinate rounding in public DTOs. |
| **8. Connections** | Co-participant connection requests, accept/decline, connection list, remove connection. | Users, Profiles, Activities, Notifications, Safety | `ConnectionsController` (`/connections/*`) | `ConnectionsService` | `SendConnectionDto`, `RespondConnectionDto` | `connection_requests`, `connections` | `JwtAuthGuard`; verifies shared activity/community eligibility (MVP); enforces block rules. |
| **9. Messaging** | Inbox listing, Activity group chat auto-provisioning, 1:1 Connection DMs, text messages, mute, unread counters. | Activities, Connections, Notifications, Safety, Redis | `MessagingController` (`/conversations/*`), `MessagingGateway` (Socket.IO) | `MessagingService`, `ConversationAuthService` | `SendMessageDto`, `MuteConversationDto`, `MessagesQueryDto` | `conversations`, `conversation_members`, `messages` | `JwtAuthGuard` / `WsJwtGuard`; `ConversationMemberGuard` verifies active participant or accepted Connection + not blocked. |
| **10. Communities** | Curated/seed Pune community browse/search, join/leave, linked activities (Phase 2: self-serve create, posts, roles). | Users, Activities, Safety | `CommunitiesController` (`/communities/*`) | `CommunitiesService` | `CommunityQueryDto`, `LinkActivityDto` | `communities`, `community_members` | `JwtAuthGuard`; `CommunityAdminGuard` for official linked activities / rules. |
| **11. Notifications** | In-app notification feed, read markers, preference toggles, Push dispatch (Expo/FCM/APNs) & Email notifications. | Users, Redis | `NotificationsController` (`/notifications/*`) | `NotificationsService`, `PushDispatcherService`, `ReminderSchedulerService` | `NotificationPreferencesDto`, `RegisterDeviceTokenDto` | `notifications`, `notification_preferences`, `push_tokens` | `JwtAuthGuard`; scoped strictly to `me`. |
| **12. Media** | Presigned R2 upload URLs, upload validation, image metadata registration, delete cleanup. | Users, Redis | `MediaController` (`/media/*`) | `MediaService`, `R2StorageAdapter` | `RequestUploadUrlDto`, `ConfirmUploadDto` | `media_assets` | `JwtAuthGuard`; strict size/MIME enforcement + user ownership check on asset attachment. |
| **13. Safety** | Bidirectional user blocking, structured reporting (`User/Activity/Message/Community`), Safety Centre content & Pune helplines. | Users, Activities, Messaging, Communities | `SafetyController` (`/safety/*`) | `BlockService`, `ReportService`, `SafetyGuideService` | `BlockUserDto`, `CreateReportDto` | `user_blocks`, `reports` | `JwtAuthGuard`; immediate block isolation; immutable snapshot persisted on report. |
| **14. Moderation** | Report auto-hide threshold evaluation, moderator triage, warnings, suspensions, activity takedowns, audit trail. | Safety, Activities, Users, Notifications | `ModerationController` (`/moderation/*`) | `ModerationService`, `HostReliabilityService` | `ResolveReportDto`, `SuspendUserDto`, `TakedownActivityDto` | `moderation_actions`, `host_reliability_logs` | `JwtAuthGuard` + `RolesGuard(MODERATOR, ADMIN)`. |
| **15. Administration** | Ops dashboard stats, seed community/neighborhood management, user lookup, system audit logs. | Moderation, Communities, Users | `AdminController` (`/admin/*`) | `AdminOpsService`, `SeedManagementService` | `AdminSearchDto`, `CreateSeedCommunityDto` | `admin_audit_logs` | `JwtAuthGuard` + `RolesGuard(ADMIN)` + strict rate limits & audit logging on every action. |

---

## 7. Database Architecture (PostgreSQL + PostGIS)

> **Scope Note:** Full table DDL, columns, and API payload schemas belong to `BACKEND_SCHEMA_API.md`. This section defines database engineering standards and spatial boundaries.

### 7.1 Database Engine & Access Strategy
- **Primary Engine:** Current stable LTS **PostgreSQL** with the **PostGIS** extension enabled (`CREATE EXTENSION IF NOT EXISTS postgis;`).
- **ORM / Query Layer Strategy:** Use a TypeScript-safe relational access layer paired with **explicit SQL-controlled migrations** and **isolated geospatial repository queries**. Whichever ORM/query builder is finalized ([ADR-004](#19-architecture-decision-records-adrs)), developers **must not** rely on `synchronize: true` auto-DDL in production or allow ORM schema generators to touch PostGIS internal catalog tables (`spatial_ref_sys`, `geography_columns`).

### 7.2 Keys, Types & Constraints
- **Primary Keys:** UUID (`UUIDv4` or time-ordered `UUIDv7`) generated cleanly at application/DB boundary so IDs are non-enumerable (mitigating IDOR scraping across activities, profiles, and reports).
- **Foreign Keys:** Mandatory referential integrity constraints (`ON DELETE RESTRICT` or controlled soft-delete cascades—never silent orphaned records on active participants or chat memberships).
- **Timestamps:** Store all timestamps in `TIMESTAMPTZ` (UTC) everywhere; localize to `Asia/Kolkata` (`IST`) exclusively at the presentation layer or for local reminder scheduling logic.
- **Check Constraints & Domain Integrity:**
  - Capacity constraints (`max_participants BETWEEN 2 AND 50`, `joined_count >= 1`, `joined_count <= max_participants`).
  - Schedule constraints (`end_time > start_time`).
  - Non-negative reliability counters and enum-typed state columns (`activity_status`, `join_rule`, `report_status`).
- **Unique Indexes:** Composite unique indexes to guarantee idempotency at the database layer, including:
  - `(activity_id, user_id)` on activity participants (prevents duplicate join rows).
  - `(blocker_id, blocked_id)` on user blocks.
  - `(LEAST(user_a, user_b), GREATEST(user_a, user_b))` on bidirectional Connections.
  - `LOWER(email)` unique index on users.

### 7.3 PostGIS vs Standard PostgreSQL Queries

| Query Pattern | Engine Choice | Rationale |
| :--- | :--- | :--- |
| **Activity proximity (`ST_DWithin`)** | **PostGIS (`geography(Point, 4326)`) + `GIST` Index** | Accurate spherical distance in meters across Pune without flat-earth projection drift; `GIST` index keeps queries fast as city supply grows. |
| **Map viewport bounding box (`ST_MakeEnvelope` / `&&`) & server-side grid clustering** | **PostGIS (`geometry` / `geography`) + `GIST` Index** | Required to fetch only activities inside the visible screen rectangle and aggregate zoom-level clusters cleanly. |
| **City/Neighborhood exact filtering (`neighborhood_id = ?`)** | **Standard PostgreSQL B-Tree Index** | When user selects a discrete Pune locality pill (`Kothrud`, `Baner`) without GPS, ordinary indexed foreign keys are simpler and faster than spatial math. |
| **Feed ranking, Inbox sorting, Connection checks, Safety lookups** | **Standard PostgreSQL B-Tree / Partial / GIN Indexes** | Relational joins, composite indexes `(status, start_time)`, and partial indexes (`WHERE deleted_at IS NULL`) cover 90%+ of backend queries without spatial overhead. |

### 7.4 Soft Deletion, Retention & DPDP Compliance
- **Soft Deletion:** Core user-facing entities (`users`, `activities`, `communities`, `messages`) use `deleted_at TIMESTAMPTZ NULL` to prevent cascading audit loss and avoid breaking active conversation references. All default read queries filter `deleted_at IS NULL`.
- **Account Deletion (DPDP Act Right to Erasure):**
  1. Immediate soft-delete on confirmation: revokes all refresh tokens, removes from discovery/feeds, cancels upcoming hosted activities with participant notifications, leaves joined activities, and replaces public profile fields with anonymized placeholder `"Deleted User"`.
  2. Scheduled purge job after **`14 days`** hard-erases PII (`email, dob, password_hash, bio, push_tokens, raw media assets`) while preserving anonymized safety/moderation audit logs (`user_id` scrubbed or tokenized) as legally permitted.

### 7.5 Transaction Boundaries & Migrations
- **ACID Transactions Required For:**
  - **Join / Approve Spot Claim:** Lock activity row (`SELECT ... FOR UPDATE`) or execute conditional atomic increment (`WHERE joined_count < max_capacity AND status = 'OPEN'`) inside one DB transaction alongside inserting the participant row and adding the user to the Activity Group Chat membership.
  - **Activity Publish:** Insert activity + host participant row (`1/N`) + Activity Group Chat + host chat membership atomically.
  - **Block User:** Insert block + delete/cancel any mutual Connection or pending requests + revoke direct chat access in one transaction.
- **Migration Strategy:** Forward-only versioned SQL migrations stored in VCS, tested against a clean PostgreSQL + PostGIS instance before merge.

---

## 8. Redis Architecture

**Architectural Invariant:** PostgreSQL is the **sole persistent source of truth**. Redis holds **only** ephemeral, reconstructible, or TTL-bound state.

| Use Case | Why Redis Is Needed | Key Structure Pattern | TTL Policy | Invalidation Strategy | Failure Behavior (If Redis Unavailable) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Email OTP & Verification State** | Fast atomic attempt counters, resend cooldowns, and auto-expiring verification codes without polluting PostgreSQL tables. | `otp:verify:{purpose}:{email_hash}`<br>`otp:cooldown:{purpose}:{email_hash}` | OTP: `10 min` (`600s`)<br>Cooldown: `60s` | Deleted immediately upon successful verification or after `5` failed attempts. | Fail closed for OTP generation/verification with `"Verification temporarily unavailable — please retry"` (never bypass OTP check). |
| **2. API & Auth Rate Limiting** | Sub-millisecond sliding-window / token-bucket counters per IP and per `userId` to thwart brute-force login, OTP spam, and report abuse. | `rl:{scope}:{identifier}` (e.g., `rl:login:ip:{ip}`, `rl:join:user:{id}`) | `60s` to `15 min` depending on window | Automatic TTL window expiry. | Fail-open for non-critical read endpoints with warning alert; fail-closed or in-process memory fallback for auth/OTP endpoints. |
| **3. Temporary Session / Token Denylist** | Immediate revocation of short-lived JWT Access Tokens (`<= 15m`) on password reset, logout, or account ban before natural expiry. *(Persistent refresh tokens remain in PostgreSQL.)* | `auth:revoked:jti:{jti}` | Remaining lifetime of the revoked access JWT (`<= 15 min`) | Natural TTL expiry once JWT expires. | Fall back to PostgreSQL `auth_sessions` check on sensitive actions (password change, delete account, moderation actions). |
| **4. Discovery & Reference Caching** | Absorbs repetitive reads on Pune category lists, neighborhoods, and seed community lists. | `cache:v1:interests:all`<br>`cache:v1:communities:pune:{page}` | Categories: `1 hour`<br>Communities summary: `2 min` | Explicit key deletion on admin taxonomy/seed updates; short TTL handles organic drift. | Cache miss transparently queries PostgreSQL directly (graceful degradation). |
| **5. Real-Time Coordination & Socket.IO Adapter** | Enables Socket.IO room fan-out across multiple NestJS instances later and tracks transient active socket mappings. | `ws:socket:user:{userId}` + Socket.IO Redis Pub/Sub channels (`socket.io#*`) | Heartbeat refresh (`60s–120s`) | Removed on clean disconnect; auto-expires on crash. | Single-instance Socket.IO continues working locally; push notifications deliver missed messages on reconnect. |
| **6. Online Presence (Phase 2 Optional)** | Lightweight ephemeral `online` indicator inside active chats without DB writes. | `presence:user:{userId}` | `45s` heartbeat TTL | Refreshed via socket ping; expires automatically. | Omit presence indicator silently in UI without breaking chat functionality. |
| **7. Spontaneous Availability & Live Location Sharing (Phase 2 / Phase 3)** | *"I'm Free"* quick-expiry status (Phase 2) and *Trusted-Friend Live Location* session state (Phase 3) are explicitly ephemeral and must self-destruct cleanly. | `spontaneous:pune:{neighborhood}:{userId}` (Phase 2)<br>`locshare:session:{sessionId}` (Phase 3) | Exact user-selected expiry (`1h–4h`); **Ghost Mode** deletes key immediately | Instant `DEL` when user toggles Ghost Mode / turns off `"I'm Free"`. | If Redis fails, live-sharing defaults safely to **OFF / Hidden** (never fall back to stale coordinates). |

---

## 9. Authentication and Authorization

### 9.1 Authentication Approach Comparison

| Option | Pros | Cons | Verdict for EXTROLY |
| :--- | :--- | :--- | :--- |
| **Custom NestJS Auth (Email + Password + Email OTP)** | Zero vendor lock-in, full control over `18+` DOB gate, DPDP data minimization, zero SMS cost at launch, unified DB transactions for user + profile creation. | Requires careful implementation of Argon2id hashing, OTP throttling, and refresh rotation. | **SELECTED FOR MVP** (Matches PRD Module B & Cost/Compliance constraints). |
| **Phone / SMS OTP** | Familiar UX in India. | Indian TRAI DLT registration complexity, recurring SMS gateway costs per OTP/bot attack, risk of exposing phone identity if misconfigured. | **DEFERRED TO PHASE 2** (Optional secondary convenience). |
| **Social Login (Google & Apple)** | Fast 1-tap onboarding. | Implementing Google Sign-In on iOS triggers mandatory **Apple Sign-In** App Store policy compliance; adds external token exchange & missing-DOB/neighborhood follow-up screen. | **DEFERRED TO PHASE 2** (High ROI once core loop is validated). |
| **Managed Auth (Clerk / Auth0 / Cognito)** | Offloads password UI and MFA. | Per-MAU pricing jumps quickly for consumer social startups; separates auth DB from PostGIS/social queries; harder custom `18+` / DPDP hard-purge sync. | **REJECTED** for core stack. |

### 9.2 Token Lifecycle, Secure Storage & Recovery
1. **Password Storage:** Hash passwords with **Argon2id** (unique per-user salt, tuned memory/time parameters); never use weak SHA/MD5 or plaintext logs.
2. **Access Token (JWT):** Short-lived (`15 minutes`) signed JWT containing minimal claims (`sub: userId`, `jti`, `role`, `ver` token version). Stored **in memory only** inside Zustand/API client—never persisted to unencrypted disk.
3. **Refresh Token Rotation:** Long-lived (`30 days`) cryptographically random opaque token stored hashed (`SHA-256`) in PostgreSQL `auth_sessions` alongside device label and token family ID. Stored on mobile **exclusively inside `expo-secure-store`** (Android Keystore / iOS Keychain).
   - Every `/auth/refresh` call issues a new refresh token and invalidates the old one.
   - **Reuse Detection:** If an already-rotated refresh token is presented again (indicating theft), immediately revoke the entire session family and force re-login.
4. **Session Expiration & Logout:** Logout sends the refresh token to `POST /api/v1/auth/logout` (revoking the DB session + flagging `jti` in Redis + unregistering push token) and wipes `expo-secure-store` + TanStack Query cache completely.
5. **Account Recovery:** `Forgot Password` issues a single-use 6-digit email OTP (`10-min` TTL) without leaking whether an email exists (`200 OK` generic confirmation). Successful password reset revokes **all** active refresh token families for that user.
6. **Device/Session Management:** `auth_sessions` tracks active devices (`device_name, platform, last_active_at`) in PostgreSQL from Day 1, enabling password-reset revoke-all in MVP and UI session listing in Phase 2.

### 9.3 Authorization Model (RBAC + Resource Ownership)
- **Roles:** `MEMBER` (default verified user), `COMMUNITY_ADMIN` (scoped to assigned seed/owned communities), `MODERATOR` (ops triage), `ADMIN` (full ops).
- **Ownership & Context Checks (Mandatory Against IDOR):**
  - Never trust client-supplied `userId`—always derive actor ID from `req.user.sub`.
  - `Edit/Cancel Activity`, `Approve/Reject Join`: Verify `activity.host_id === actor.id`.
  - `Exact Meetup Point`: Returned in API payload **only** if `actor.id === activity.host_id` OR `actor` has `CONFIRMED` participation status.
  - `Activity Group Chat` & `1:1 Chat`: Verify active `conversation_members` membership + absence of bidirectional `user_blocks`.

---

## 10. API Architecture

> **Scope Note:** Complete endpoint paths, schemas, and status codes will live in `BACKEND_SCHEMA_API.md`. This section establishes REST API standards.

### 10.1 REST Standards
- **Versioning:** Prefix all HTTP endpoints with `/api/v1/` (e.g., `/api/v1/activities`, `/api/v1/discovery/home`).
- **Naming & HTTP Methods:** Plural noun resources in `kebab-case`:
  - `GET` (safe/idempotent reads), `POST` (creates & state actions like `/activities/:id/join`, `/activities/:id/cancel`), `PATCH` (partial updates), `DELETE` (leaving, un-saving, removing connection, account deletion).
- **Request DTOs:** Typed TypeScript classes validated strictly by NestJS `ValidationPipe` (`forbidNonWhitelisted: true`); unknown fields fail with `400 Bad Request`.

### 10.2 Standard Response & Error Envelopes
All successful REST responses return a predictable JSON envelope:
```json
{
  "success": true,
  "data": {},
  "meta": {
    "cursor": "next_opaque_cursor_or_null",
    "hasMore": true,
    "requestId": "req_01J..."
  }
}
```
All errors return a structured error payload:
```json
{
  "success": false,
  "error": {
    "code": "ACTIVITY_FULL",
    "message": "This activity has reached its participant limit.",
    "details": [],
    "requestId": "req_01J...",
    "timestamp": "2026-11-26T15:45:00.000Z"
  }
}
```

### 10.3 Pagination, Sorting & Filtering Conventions
- **Cursor Pagination (Default for Feeds, Inbox, Chat History, Notifications):** `?cursor=<opaque>&limit=20` (max `limit=50`). Avoids duplicate/skipped items when live data shifts.
- **Explore Search Filtering & Sorting:** Query parameters on `GET /api/v1/discovery/explore` such as `q`, `category`, `dateWindow` (`today|tonight|tomorrow|weekend|custom`), `fromDate`, `toDate`, `radiusKm`, `costType` (`all|free|shared`), `vibe`, and `sort` (`recommended|soonest|nearest|filling_fast`).

### 10.4 Representative Endpoint Map (Non-Exhaustive)

| Domain | Representative Endpoint Examples | Auth & Authorization |
| :--- | :--- | :--- |
| **Auth** | `POST /api/v1/auth/register`, `POST /api/v1/auth/verify-otp`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh` | Public (`@Public()`), strict rate limits |
| **Profiles** | `GET /api/v1/profiles/me`, `PATCH /api/v1/profiles/me`, `GET /api/v1/profiles/:userId` | Authenticated; `:userId` checks block list & strips private fields |
| **Discovery & Map** | `GET /api/v1/discovery/home`, `GET /api/v1/discovery/explore`, `GET /api/v1/discovery/map?north=..&south=..&east=..&west=..&zoom=..` | Authenticated; applies neighborhood privacy & blocks |
| **Activities** | `POST /api/v1/activities`, `GET /api/v1/activities/:id`, `PATCH /api/v1/activities/:id`, `POST /api/v1/activities/:id/join`, `DELETE /api/v1/activities/:id/leave` | Authenticated; Host ownership on `PATCH`/cancel/approvals |
| **Connections & Safety** | `POST /api/v1/connections/requests`, `POST /api/v1/safety/blocks`, `POST /api/v1/safety/reports` | Authenticated; block/report scoped to actor |
| **Messaging** | `GET /api/v1/conversations`, `GET /api/v1/conversations/:id/messages`, `POST /api/v1/conversations/:id/messages` | Authenticated + `ConversationMemberGuard` |

---

## 11. Real-Time Architecture (Socket.IO)

### 11.1 Selective Real-Time Scope (What Uses Socket.IO vs REST)
Per architectural discipline, **do not push normal REST workflows onto WebSockets**:

| Feature | Transport Choice | Rationale |
| :--- | :--- | :--- |
| **Activity Group Chats & 1:1 Connection Chats** | **Socket.IO** (+ REST fallback & history fetch) | Genuine bidirectional instant UX required for pre-meetup logistics (`"At the bamboo gate now"`). |
| **Community Chats (Phase 2)** | **Socket.IO** | Multi-member live conversation rooms in Phase 2. |
| **Join Requests, Approvals, Activity Edits, Reminders** | **REST + Push Notifications + TanStack Query Invalidation** | Event-driven/infrequent; Push + REST ensures reliable delivery even when the app is backgrounded or closed. |
| **Home Feed, Explore, Map, Profile, Safety Reports** | **REST Only** | Pull-based discovery; WebSockets waste battery and connection slots. |
| **Presence / Typing / Temp Location Sharing (Phase 2/3)** | **Socket.IO + Redis** *(Deferred to Phase 2/3)* | Ephemeral state requiring low-latency fan-out only inside active features. |

### 11.2 Socket.IO Protocol & Reliability Rules
1. **Connection Authentication:** Client passes the short-lived JWT Access Token in Socket.IO `auth: { token }`. The gateway validates JWT signature, checks Redis revocation (`jti`), and rejects invalid connections immediately before joining any room.
2. **Room Naming & Membership Authorization:**
   - Rooms follow `conv:{conversationId}` (and user-scoped `user:{userId}` for new-thread alerts).
   - On `conversation:join`, server verifies `conversation_members` in PostgreSQL **and** verifies no bidirectional block exists (for 1:1 chats) before executing `socket.join(...)`.
3. **Event Naming Convention (`domain:action`):**
   - Client -> Server: `conversation:join`, `conversation:leave`, `message:send`.
   - Server -> Client: `message:new`, `message:ack`, `message:error`, `conversation:system_event` (e.g., user joined/cancelled).
4. **PostgreSQL-First Message Persistence & Idempotency:**
   - Every `message:send` includes a client-generated UUID `clientMessageId`.
   - Server writes the message to PostgreSQL first (enforcing a unique constraint on `(conversation_id, sender_id, client_message_id)` so retries on flaky mobile networks **never duplicate messages**), returns `message:ack` with server `id` and `createdAt`, broadcasts `message:new` to the room, and enqueues push notifications for offline members.
5. **Reconnection & Catch-Up Sync:** On socket reconnect, client triggers TanStack Query refetch (`GET /api/v1/conversations/:id/messages?after=<lastSeenId>`) so messages missed while disconnected sync reliably.
6. **Rate Limits & Failure Handling:** Throttle `message:send` in Redis (e.g., max `15 messages / 10 seconds` per user) and enforce `<= 1,000 chars` payload limits. If WebSocket fails repeatedly, client automatically falls back to `POST /api/v1/conversations/:id/messages` (REST endpoint using the same `MessagingService` & `clientMessageId` idempotency!).

---

## 12. Mapbox and Location Architecture

### 12.1 Mobile Mapbox Integration (`@rnmapbox/maps`)
- **Build Requirement:** Requires custom Expo Development Builds (`expo prebuild` / EAS Dev Client) with `@rnmapbox/maps` Config Plugin; incompatible with Expo Go.
- **Map Rendering & Style:** Configure light/dark vector map styles aligned with EXTROLY's Ice Blue / Cobalt / Ocean Teal aesthetic, constraining initial default camera bounds and center to **Pune, India** (`18.5204° N, 73.8567° E`).
- **Markers & Clustering:**
  - Render activity markers as GeoJSON `ShapeSource` + `SymbolLayer`/`CircleLayer` with native Mapbox **Supercluster** clustering (`cluster: true`, `clusterRadius`, `clusterMaxZoom`) for smooth 60 FPS panning even with hundreds of pins.
  - Tapping a cluster either zooms smoothly to its expansion zoom or opens a compact sheet listing the activities inside that cluster; tapping an individual pin highlights it and opens the bottom **Activity Preview Card** (`Title, Category, Neighborhood, Time, Cost label, Spots x/y, View plan`).
- **Viewport-Based Discovery:**
  - On map idle (`onMapIdle`), read visible map bounds (`[west, south, east, north]`) + zoom level, debounce (`350ms`), and fetch `GET /api/v1/discovery/map` with active Explore filters.
  - In MVP, auto-fetch on initial open & filter change plus show a lightweight `"Search this area"` pill when the user pans significantly (`> 1.5 km`) to control API/PostGIS load.
- **Loading & Fallback States:** Display subtle loading indicator pill over map during fetch; if Mapbox fails to load tiles/token/network, display non-blocking fallback card: `"Map couldn't load — Switch to List View"` so Explore always works.

### 12.2 PostGIS Geographic Query Pattern
- Public venues pin to `activities.venue_location` (`geography(Point, 4326)` with `GIST` index).
- Viewport queries filter `status IN ('OPEN', 'FULL')` + `start_time > NOW() - INTERVAL '30 minutes'` + active filters + `ST_Intersects(venue_location::geometry, ST_MakeEnvelope(west, south, east, north, 4326))` (with hard result cap, e.g., `200` pins/clusters per viewport query).
- Distance calculations (`ST_Distance(venue_location, user_point)`) are **rounded to the nearest `500 m` or `0.5 km`** before leaving the API service.

### 12.3 Mandatory Location Privacy Rules
1. **Off by Default:** OS foreground location permission is off by default and requested *only* via an explicit pre-prompt; Background Location permission is **never requested in MVP**.
2. **Full Functionality Without GPS:** Users without location permission browse Home, Explore, and EXTROLY Map seamlessly centered on their manually selected Pune neighborhood (`Baner`, `Kothrud`, `Koregaon Park`, etc.).
3. **Strict Separation of Public Venues vs Personal Location:** `venue_location` stores public meetup spots only. Residential keyword checks warn at creation and moderation takedowns remove private addresses.
4. **Progressive Gate Reveal:** Public API listings expose only neighborhood, public venue name, and approximate pin/distance; exact `meeting_point_instructions` are masked from API responses until the user is Host or Confirmed Participant.
5. **No Continuous Tracking:** Mobile sends foreground coordinates **only** as ephemeral query parameters on user-initiated `Nearby` / `Map` requests—never streamed in background or logged in user history tables.
6. **Phase 3 Personal Location Guardrails:** When optional friend location sharing launches in Phase 3, it uses Redis TTL-expiring keys (`1–4h`), requires mutual Connections + explicit allowlist, and respects a one-tap **Ghost Mode** kill switch that deletes Redis location keys immediately.

---

## 13. Media Architecture

### 13.1 Storage Provider Comparison

| Criterion | Cloudflare R2 (**Recommended**) | AWS S3 |
| :--- | :--- | :--- |
| **Internet Egress Cost** | **Zero (\$0.00 / GB)** for all image downloads & CDN delivery. | **High** (standard per-GB data transfer out charges after free tier), punishing image-heavy consumer feeds. |
| **S3 API & Presigned URLs** | **S3-compatible** via standard AWS SDKs (`PutObjectCommand` / `GetObjectCommand` presigned URLs). | Native S3 API. |
| **Startup Economics** | Predictable storage + Class A/B operation costs; cuts consumer media bandwidth bills sharply. | Unpredictable bandwidth spikes as Pune activity photos scale. |

**Recommendation:** Use **Cloudflare R2** via the standard S3-compatible SDK inside `MediaModule`.

### 13.2 Upload, Validation & Access Control Flow
1. **Client Pre-Processing:** Before requesting upload, mobile crops/resizes images locally (Avatar max `1024×1024px`, Activity Cover max `1600×900px`) and converts to WebP/JPEG to minimize mobile upload bandwidth.
2. **Direct Presigned Upload Flow:**
   - Client requests upload ticket: `POST /api/v1/media/presign` (`purpose: avatar | activity_cover`, `mimeType`, `byteSize`).
   - Backend validates allowed MIME (`image/jpeg`, `image/png`, `image/webp`), enforces hard size limit (`<= 5 MB`), checks per-user upload rate limit in Redis, generates an unguessable UUID object key (`uploads/{purpose}/{userId}/{uuid}.webp`), records a `PENDING` row in `media_assets`, and returns a `120-second` presigned `PUT` URL.
   - Client uploads bytes directly to R2 (`PUT`).
   - Client calls `POST /api/v1/media/confirm` (`assetId`), or attaches `assetId` when saving profile/activity. Backend performs lightweight header/magic-byte verification via S3 `HeadObject`/range read (and optional worker EXIF metadata stripping to remove GPS photo tags!) before marking `ACTIVE`.
3. **Access & Deletion:**
   - Public approved profile avatars and activity covers are served via Cloudflare R2 custom public domain with cache headers and immutable UUID keys (never sequential IDs).
   - **EXIF Stripping (Privacy Critical):** Smartphone camera photos embed GPS latitude/longitude in EXIF tags. Client stripping + server/worker verification guarantees **zero photo EXIF GPS leaks** on uploaded images.
   - **Cleanup:** Unconfirmed `PENDING` assets older than 24h and assets orphaned by soft-deleted/hard-deleted accounts are purged from R2 via scheduled cleanup jobs.

---

## 14. Security Requirements

Aligned with **OWASP API Security Top 10** and **OWASP MASVS (Mobile Application Security Verification Standard)**:

1. **Authentication & Credential Security:** Argon2id password hashing; short-lived JWTs (`15m`); rotating hashed refresh tokens in `expo-secure-store` (never `AsyncStorage`); automatic refresh reuse revocation; constant-time OTP comparison with `5`-attempt cap.
2. **Strict Input Validation & Injection Prevention:**
   - Global NestJS `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`) + Zod schemas on mobile.
   - 100% parameterized queries (ORM / prepared SQL templates)—zero string-interpolated SQL, including PostGIS `ST_MakePoint($1, $2)` parameters.
   - Plain-text rendering in React Native (`<Text>`) prevents DOM XSS; sanitize/strip control chars and HTML tags from bio, activity descriptions, and chat strings at API ingress.
3. **Authorization & IDOR Prevention:** Never accept authoritative `userId` from body/query; enforce ownership (`host_id === actor.id`), membership (`conversation_members`), and bidirectional block checks server-side on every resource read and mutation.
4. **Tiered Rate Limiting (Redis):** Strict per-IP & per-user limits on `/auth/*`, `/otp/*`, `/activities` creation (plus new-account guardrail: max 1 active hosted / 3 joined plans for `<7d` accounts), `/connections/requests`, `/safety/reports`, and Socket.IO `message:send`.
5. **File Upload Security:** Restrict to `JPEG/PNG/WebP` (`<= 5 MB`), verify actual magic bytes (not file extension), randomize object keys, strip EXIF GPS/device metadata, and never proxy arbitrary external URLs through backend (SSRF protection).
6. **DPDP Act 2023 & PII Protection:** Hard `18+` gate at registration; zero Aadhaar/PAN/home-address collection; redact PII from structured logs; mask email/DOB/exact distances from peer API responses; self-serve soft-delete + 14-day hard-purge erasure pipeline.
7. **Audit Logging:** Immutable `admin_audit_logs` and `moderation_actions` recording `actorId`, `action`, `targetType`, `targetId`, `reason`, and `timestamp` for every moderation takedown, suspension, ban, and admin lookup.

---

## 15. Performance Requirements

> **Important Note:** All metrics below are **proposed engineering targets (goals)** to guide architecture, indexing, and load testing—not measured production results.

| Area | Metric / Scenario | Proposed Engineering Target | Architectural Enabler |
| :--- | :--- | :--- | :--- |
| **App Launch** | Cold start to interactive Home / Auth screen | `<= 2.5s` (mid-range Android) | Hermes JS engine, deferred heavy Mapbox screen mount until Explore Map opened, cached session check. |
| **Screen Navigation** | Tab switch / Push transition latency | `<= 150ms` perceived transition | Native Expo Router stack + TanStack Query cached instant render (`placeholderData`). |
| **API Latency** | Standard REST read/write (`P95` server time) | Reads `<= 200ms`; Writes `<= 350ms` | Modular monolith in-process calls, connection pooling, indexed SQL, Redis reference cache. |
| **Activity Discovery** | Home feed & Explore filtered query (`P95`) | `<= 250ms` | Composite partial indexes `(city_id, status, start_time)` + deterministic SQL scoring. |
| **Map Loading** | Viewport bounding-box pin/cluster query (`P95`) | `<= 250ms` API; `<= 1.5s` initial tiles | PostGIS `GIST` index + `ST_MakeEnvelope` viewport cap (`<= 200` items) + Mapbox native clustering. |
| **Pagination** | Infinite scroll next-page fetch (`20` items) | `<= 150ms` API | Keyset/cursor pagination (`created_at, id`), avoiding expensive `OFFSET` scans. |
| **Real-Time Messaging** | `message:send` -> persisted -> `message:new` (`P95`) | `<= 250ms` within region | Persistent WebSocket + single-row indexed insert + optimistic UI rendering (`Sending` state). |
| **Image Loading** | Avatar / Cover render on 4G Pune network | `<= 500ms` (cached `< 50ms`) | Client pre-compressed WebP (`<= 200 KB` typical), Cloudflare R2 edge caching, `expo-image` disk/memory cache. |
| **Database Queries** | Single relational/spatial query execution | `<= 50ms` (`P95`) | Strict `EXPLAIN ANALYZE` verification during development; zero N+1 ORM queries. |

---

## 16. Testing Architecture

### 16.1 Mobile Testing Strategy
- **Unit Tests (Jest):** Pure TypeScript business logic—Zod validation schemas, distance/time formatters, deterministic feed sort helpers, auth token refresh lock logic.
- **Component Tests (React Native Testing Library):** Design-system components (`ActivityCard`, `PillChip`, `EmptyState`), form validation feedback, loading/error states.
- **Navigation & Integration Tests:** Expo Router protected-route redirects (unverified -> OTP -> Setup -> Home), TanStack Query hooks verified against **MSW (Mock Service Worker)** mocked API responses (including `401` refresh retry and `ACTIVITY_FULL` conflict handling).
- **End-to-End (E2E) Tests (Maestro):** Smoke suites on Development Build emulator covering critical journeys: Sign-up + OTP -> 4-step Setup -> Create Activity -> Join Activity -> Send Chat Message -> Block/Report User.

### 16.2 Backend Testing Strategy
- **Unit Tests (Jest):** Isolated service tests (`AuthService`, `HomeFeedService` heuristic scoring, `HostReliabilityService`) mocking repositories/Redis cleanly.
- **Controller & Guard Tests:** Verify DTO validation rejects invalid inputs (`400`), unauthenticated requests fail (`401`), and non-owners fail (`403`).
- **Database Integration Tests:** Run against a **real ephemeral PostgreSQL + PostGIS instance** (never mock PostGIS spatial behavior with SQLite or in-memory stubs!). Validate:
  - Concurrent `Join` race condition (`2` simultaneous joins for `1` remaining spot -> strictly 1 succeeds, 1 gets `409 ACTIVITY_FULL`).
  - PostGIS `ST_DWithin` / `ST_MakeEnvelope` queries & `GIST` index usage.
  - Bidirectional block isolation across Discovery, Profiles, Connections, and Chat.
- **API & WebSocket Tests:** `Supertest` HTTP suite for end-to-end REST contracts + Socket.IO test client verifying JWT handshake auth, room membership enforcement, `clientMessageId` idempotency, and persistence.

### 16.3 Test Data & Critical Journeys
- **Test Data Strategy:** Deterministic factory builders (`createTestUser`, `createTestActivity` seeded in Pune coordinates) wrapped in per-test transaction rollbacks or clean truncation between integration suites.
- **Critical Journeys Required Before Any Release:** (1) `18+` Age Gate & Email OTP, (2) Atomic Spot-Cap Join & Exact Gate Reveal, (3) Host Schedule Edit / Cancel Notification Dispatch, (4) Activity Group Chat Send + Offline Retry + Reconnect Sync, (5) Bidirectional Block & Report Auto-Hide.

---

## 17. Accessibility and Platform Compatibility

- **OS Support Policy:** Target the active minimum **Android** and **iOS** OS baselines supported by the chosen stable Expo SDK verified at project initialization.
- **Screen Adaptability & Typography:** Built around Stitch's `390px` mobile-first grid, flexible fluid widths, `SafeAreaView` insets (notches, dynamic island, Android gesture bar), and respectful font scaling (`maxFontSizeMultiplier` caps only where multi-line chips would otherwise clip).
- **Contrast & Design Tokens:** Audit all `extroly_design_system.md` pairs against **WCAG 2.1 AA** (`>= 4.5:1` for body text, `>= 3:1` for large headers/UI controls). Verify Cobalt Blue `#0037B0` on `#FFFFFF` (high contrast) and watch muted `outline` `#747686` text usage—restrict muted gray strictly to non-essential borders/disabled states, using `#434655` (`on-surface-variant`) for legible metadata.
- **Touch Targets:** Minimum **`44×44 pt` (iOS) / `48×48 dp` (Android)** hit areas (`hitSlop` on small header icons, pill chips, map close buttons).
- **Keyboard Handling:** Consistent `KeyboardAvoidingView` / `react-native-keyboard-controller` across Auth, 3-step Create Activity, and Chat Room input bars so typing never covers submit CTAs or latest chat messages.
- **Screen Readers (TalkBack & VoiceOver):** Explicit `accessibilityRole`, `accessibilityLabel`, and `accessibilityState` (`selected`, `disabled`, `busy`) on custom cards, map pins/preview sheets, tab buttons, and spot counters (`"6 of 10 spots filled"`).
- **Platform Differences:**
  - *Android:* Hardware back-button handling in multi-step wizards & bottom sheets; predictive back compatibility; Android 13+ runtime notification permission (`POST_NOTIFICATIONS`).
  - *iOS:* Strict App Store guidelines—if Google Sign-In is added in Phase 2, **Sign in with Apple must be shipped simultaneously**; clear `NSLocationWhenInUseUsageDescription` and `NSPhotoLibraryUsageDescription` strings; full in-app **Account Deletion** (mandatory for Apple App Review).

---

## 18. Development Standards

- **TypeScript Strictness:** `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitAny: true` across both mobile and backend `tsconfig.json`. Ban `any` except justified external adapter boundaries.
- **Naming & Code Organization:**
  - `kebab-case` for file names (`create-activity.dto.ts`, `activity-card.tsx`), `PascalCase` for classes/components, `camelCase` for functions/variables, `SCREAMING_SNAKE_CASE` for constants/error codes.
  - Keep functions focused (`<= ~40–50 lines`); extract business rules out of React components and NestJS controllers into hooks/services.
  - Reusable UI components must live in `src/shared/components/` with documented prop interfaces; feature components must not import internal components from sibling features.
- **API Error & Logging Conventions:** All backend errors map to typed domain exception codes (`ACTIVITY_FULL`, `EMAIL_UNVERIFIED`, `BLOCKED_USER`, `AGE_RESTRICTED`). Logs use structured JSON with automatic redaction keys (`password`, `token`, `otp`, `email`, `dob`, `lat`, `lng`).
- **Environment Variable Handling:** Validate all `.env` variables at boot (`Zod` or NestJS Joi config schema) so missing `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `R2_*`, or `MAPBOX_*` keys fail fast on startup. Prefix public client-exposed Expo vars strictly with `EXPO_PUBLIC_` (never put secrets or `MAPBOX_DOWNLOADS_TOKEN` in `EXPO_PUBLIC_*`).
- **Dependency Management:** Commit lockfiles (`package-lock.json` or `pnpm-lock.yaml`); audit new packages for Expo compatibility and bundle impact before adding; avoid overlapping libraries doing the same job.
- **Code Review Expectations (Solo-Dev Self-Review Checklist):** Verify TypeScript check, lint/format (`ESLint` + `Prettier`), unit/integration tests pass, no PII leaks in DTOs/logs, no server state copied to Zustand, and PR scope aligns with PRD phase.

---

## 19. Architecture Decision Records (ADRs)

| ID | Decision Area | Selected / Proposed Approach | Alternatives Considered | Reason | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ADR-001** | **Backend Architecture** | **NestJS Modular Monolith** | Microservices, Serverless functions | Solo-dev velocity, shared DB transactions (join + chat creation), zero network serialization overhead; modules split cleanly later if needed. | **Accepted** |
| **ADR-002** | **Authentication** | **Custom NestJS Email + Password + Email OTP + Rotating Refresh JWT (`expo-secure-store`)** | Managed Auth (Clerk/Auth0), Phone SMS OTP, Immediate Google/Apple OAuth | Matches PRD MVP scope, enforces 18+ DPDP DOB check natively, eliminates SMS cost/DLT overhead at launch. *(Google/Apple OAuth in Phase 2.)* | **Accepted** *(Pending PRD Founder Decision #2)* |
| **ADR-003** | **Mobile State Management** | **TanStack Query (Server) + Zustand (Client UI/Auth) + Expo SecureStore (Secrets)** | Redux Toolkit, MobX, storing API data in Zustand | Eliminates cache staleness/duplication; built-in optimistic updates, pagination, and background sync. | **Accepted** |
| **ADR-004** | **Database & Data Access Layer (ORM)** | **PostgreSQL + PostGIS** with **Proposed: Drizzle ORM or Prisma + Raw SQL spatial repository** *(explicit SQL migrations)* | TypeORM (`synchronize` risk with PostGIS), pure raw `pg` everywhere | PostgreSQL + PostGIS is confirmed; ORM choice between **Drizzle** (SQL-first, clean PostGIS `sql` templates) vs **Prisma + `$queryRaw`** requires final tech-lead confirmation before schema authoring. | **Proposed / Unresolved (ORM Choice)** |
| **ADR-005** | **Geographic Queries & Map SDK** | **PostGIS (`geography(Point, 4326)` + `GIST`) + `@rnmapbox/maps` (Expo Dev Build)** | Flat lat/lng math, `react-native-maps` (Google Maps), MapLibre GL | PostGIS delivers accurate Pune radius & viewport clustering; Mapbox is confirmed in stack (requires Dev Build, not Expo Go). | **Accepted** *(Mapbox budget sign-off in PRD #9)* |
| **ADR-006** | **API Architecture** | **REST (`/api/v1`)** for all CRUD/Discovery/Auth/Safety | GraphQL, tRPC | Simpler caching, clean HTTP status/rate-limit semantics, straightforward testing and future public/partner hooks. | **Accepted** |
| **ADR-007** | **Real-Time Communication** | **Socket.IO** strictly for Chat (plus REST fallback & Push notifications for alerts) | Polling only, WebSockets for entire app, Firebase Realtime DB | Instant UX where genuinely needed (Activity & 1:1 chats) with PostgreSQL persistence first; avoids battery/connection overhead on feeds. | **Accepted** |
| **ADR-008** | **Media Storage** | **Cloudflare R2** (Direct Presigned PUT/GET via S3 SDK + EXIF strip) | AWS S3, Cloudinary, Storing files in PostgreSQL | Zero egress fees protect startup margins on image-heavy feeds while staying 100% S3-API portable. | **Recommended / Pending Sign-Off** |
| **ADR-009** | **Validation Strategy** | **Zod (Mobile + Shared Config)** & **NestJS `ValidationPipe` (`class-validator` or `nestjs-zod`)** | Manual `if/else` controller validation, unvalidated JSON | Strict fail-fast schema validation prevents bad writes and mass-assignment vulnerabilities. *(Sharing Zod schemas directly in a monorepo vs `class-validator` DTOs to be finalized with project repo layout.)* | **Proposed (Monorepo vs Split DTOs)** |
| **ADR-010** | **Testing Strategy** | **Jest + RNTL + MSW + Maestro (Mobile) & Jest + Supertest + Real Ephemeral PostGIS (Backend)** | Mocking SQL with SQLite/in-memory stubs, Detox-only | Testing PostGIS against real PostgreSQL prevents spatial/locking bugs in production; Maestro covers Expo Dev Build E2E cleanly. | **Accepted** |
| **ADR-011** | **Ephemeral Store Responsibilities** | **Redis** strictly for OTPs, rate limits, JWT jti denylist, short reference cache, Socket coordination, & Phase 2/3 temporary availability/location | Storing permanent entities in Redis, DB-only rate limits | Protects PostgreSQL under burst load and guarantees TTL auto-expiry for privacy-sensitive ephemeral features. | **Accepted** |

---

## 20. Risks and Open Questions

### 20.1 Technical Risks & Compatibility Concerns
1. **Expo Go Incompatibility (`@rnmapbox/maps`):** Developers cannot preview the app in Expo Go once Mapbox is added. Mitigation: Initialize Expo Development Builds (`expo-dev-client`) from Day 1 of project scaffolding and validate Android/iOS build tokens early.
2. **ORM vs PostGIS Migration Friction:** Auto-generated ORM migrations frequently clash with PostGIS extensions/custom `geography` types. Mitigation: Adopt SQL-first migrations (`Drizzle` or hand-reviewed `Prisma` migrations) and isolate spatial SQL behind typed repository interfaces.
3. **Spot-Cap Concurrency & Chat Sync Edge Cases:** Concurrent joins on the final spot or intermittent Pune mobile networks during Activity Chat can cause double-bookings or duplicate messages. Mitigation: DB row-locking / atomic conditional updates for joins + `(conversation_id, sender_id, client_message_id)` unique index for chat idempotency.
4. **EXIF Location Leaks in Uploaded Photos:** User-uploaded activity covers or profile photos taken on phones may embed home coordinates in EXIF metadata. Mitigation: Strip EXIF on client before upload **and** verify/re-encode cleanly before marking assets `ACTIVE`.
5. **Mapbox Cost & Viewport Abuse:** Repeated pan/zoom loops can multiply Mapbox map loads and PostGIS queries. Mitigation: Lazy-mount Map view only when Explore Map opens, debounce `350ms`, enforce viewport pin limits, and monitor Mapbox monthly active user / tile quotas.
6. **App Store Compliance When Adding Google Login Later:** Launching Google Sign-In in Phase 2 triggers mandatory Apple Sign-In support on iOS. Architecture keeps `AuthService` provider-agnostic so both OAuth providers land cleanly together in Phase 2.

### 20.2 Unresolved Technical & Product Decisions Requiring Sign-Off
1. **ORM Selection (Tech Lead / Founder):** Confirm **Drizzle ORM** (SQL-first, zero PostGIS catalog friction) vs **Prisma** (with `$queryRaw` for PostGIS) vs **TypeORM**.
2. **Repo Structure (Monorepo vs Two Folders):** Confirm single TypeScript workspace (allowing shared `Zod` validation & API types between Expo and NestJS) vs separate `mobile/` and `api/` packages.
3. **Media Provider Confirmation:** Confirm **Cloudflare R2** account/bucket usage vs AWS S3.
4. **Unresolved PRD Founder Decisions Impacting Schema & API (`PRD Section 27`):**
   - Strict **`18+` age gate** vs `<18` parental consent (`PRD #1`).
   - **Lean Seed Communities** vs self-serve Community Creation + Community Chat in MVP (`PRD #3`).
   - **Connections-only 1:1 DMs** vs pre-connection Host-to-Joiner DMs (`PRD #5`).
   - **Public-only activities** vs Invite-link-only private toggle in MVP (`PRD #6`).
   - **Women-Only safety activity tags** in MVP (`PRD #7`).
   - **Optional silent host attendance marking** & `2h/4h` cancel cutoffs (`PRD #8`).
   - **Mapbox budget confirmation** (`PRD #9`).
