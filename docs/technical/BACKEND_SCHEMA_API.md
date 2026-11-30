# EXTROLY — Backend Database Schema and API Specification

> **Tagline:** *Create your own circle.*  
> **Document Path:** `docs/technical/BACKEND_SCHEMA_API.md`  
> **Status:** Draft v1.0 — Ready for Backend & Founder Review  
> **Authoritative Baselines:** [PRD.md](../product/PRD.md) (`Draft v1.0`), [TRD.md](TRD.md) (`Draft v1.0`), [APP_FLOW.md](../product/APP_FLOW.md) (`Draft v1.0`), [UI_UX_BRIEF.md](../design/UI_UX_BRIEF.md) (`Draft v1.0`)  
> **Stack:** NestJS Modular Monolith · TypeScript · PostgreSQL + PostGIS · Redis · REST (`/api/v1`) · Socket.IO (`/realtime`)  
> **Initial Launch Market:** Pune, India  
> **Prepared On:** November 26, 2026

---

## Table of Contents

1. [Document Overview](#1-document-overview)
2. [Architecture Alignment](#2-architecture-alignment)
3. [Database Conventions](#3-database-conventions)
4. [Complete Table Definitions](#4-complete-table-definitions)
5. [Entity Relationship Diagram](#5-entity-relationship-diagram)
6. [Relationship Descriptions](#6-relationship-descriptions)
7. [Activity Lifecycle Rules](#7-activity-lifecycle-rules)
8. [PostgreSQL and PostGIS Design](#8-postgresql-and-postgis-design)
9. [Redis Key Design](#9-redis-key-design)
10. [REST API Conventions](#10-rest-api-conventions)
11. [Endpoint Specifications](#11-endpoint-specifications)
12. [Request and Response Examples](#12-request-and-response-examples)
13. [WebSocket Events](#13-websocket-events)
14. [Validation Rules](#14-validation-rules)
15. [Business Rules](#15-business-rules)
16. [Security and Privacy](#16-security-and-privacy)
17. [Migration Strategy](#17-migration-strategy)
18. [Seed-Data Strategy](#18-seed-data-strategy)
19. [Testing Requirements](#19-testing-requirements)
20. [Open Decisions](#20-open-decisions)

---

## 1. Document Overview

### 1.1 Purpose & Scope
This specification defines the complete PostgreSQL + PostGIS relational schema, Redis ephemeral key model, versioned REST API contracts (`/api/v1/*`), Socket.IO real-time messaging contracts (`/realtime`), input validation rules, security invariants, migration & synthetic Pune seed strategy, and automated test scenarios for **EXTROLY**.

It bridges architectural blueprints ([TRD.md](TRD.md)), user journeys ([APP_FLOW.md](../product/APP_FLOW.md)), and mobile component contracts ([UI_UX_BRIEF.md](../design/UI_UX_BRIEF.md)) into an implementation-ready backend specification tailored for a solo developer.

### 1.2 Baseline Source Audit & Non-Approved Feature Discipline
- **`PRD.md`, `TRD.md`, `APP_FLOW.md`, `UI_UX_BRIEF.md`:** Read and verified as authoritative baselines.
- **`README.md` (Root):** Continues absent in this greenfield repository (`c:\Users\onkar\extroly\README.md`); noted and non-blocking alongside verified `docs/` baselines.
- **Ruthless MVP Scope Discipline:** Only entities and APIs serving approved MVP user flows exist as live schema/routes below. **Excluded / Deferred features** (`[Phase 2]` `"I'm Free"` spontaneous mode, self-serve Community Creation/Posts/Chat, Waitlists, QR check-in codes, public star reviews, standalone People Search, chat attachments; `[Phase 3]` paid bookings, Razorpay/UPI payouts, Ghost Mode live-friend location sharing, Aadhaar/PAN KYC) are omitted from active MVP tables and documented only where schema extensibility or design tradeoffs are justified.

---

## 2. Architecture Alignment

- **Deployment Topology:** Single **NestJS Modular Monolith** organized into `15` strict domain modules (`Auth`, `Users`, `Profiles`, `Interests`, `Activities`, `Discovery`, `Location`, `Connections`, `Messaging`, `Communities`, `Notifications`, `Media`, `Safety`, `Moderation`, `Administration`). No microservices, message brokers, or distributed sagas.
- **Persistent vs Ephemeral State Split:**
  - **PostgreSQL + PostGIS** is the **sole persistent source of truth** for identity, profiles, activities, spatial public venues, attendance, connections, conversations, messages, seed communities, notifications, reports, and moderation logs.
  - **Redis** stores **strictly TTL-bound ephemeral state**: Email OTPs, resend cooldowns, sliding-window rate limits, revoked access-JWT `jti` denylist, short read caches (taxonomy/neighborhoods/seed community headers), and Socket.IO pub/sub room coordination.
- **Selective Real-Time Rule:** Socket.IO runs **only** for Activity Group Chats & 1:1 Connection DMs (`SCR-MSG-02`). Home feed, Explore search, EXTROLY Map, Join requests, Notifications, Profiles, and Safety rely strictly on REST + Push Notifications + TanStack Query invalidation.
- **Media Upload Offloading:** NestJS signs short-lived `120s` **Cloudflare R2** presigned `PUT` URLs (`media_assets` table) and never streams image binaries through Node event loops.

---

## 3. Database Conventions

| Convention | Standard Applied Across All 27 Tables |
| :--- | :--- |
| **Identifier Strategy** | Primary keys use **`UUID`** (`gen_random_uuid()` / UUIDv7 at application boundary) so all public resource IDs (`activities`, `profiles`, `reports`, `conversations`) are non-enumerable against IDOR scraping. Static lookup catalogs (`neighborhoods`, `activity_categories`, `interests`) also use `UUID` with `slug VARCHAR` natural keys. |
| **Table & Column Naming** | Lowercase `snake_case`, plural entity names (`user_profiles`, `activity_participants`), singular column names (`display_name`, `max_participants`). Foreign keys end with `_id` matching target table singular (`owner_user_id`, `neighborhood_id`). |
| **Date & Timezone Storage** | All instants use **`TIMESTAMPTZ`** (UTC). Birth dates (`dob_date`) use `DATE` (`YYYY-MM-DD`). Conversion to Pune local **`Asia/Kolkata` (`IST`)** occurs solely at UI formatting and reminder window grouping. |
| **Nullable vs Required** | Required business attributes declare `NOT NULL`; optional attributes declare `NULL` explicitly. Empty strings (`""`) are normalized to `NULL` by input sanitization. |
| **Timestamps** | Every core table carries `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, and mutable records carry `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`. |
| **Soft Deletion & DPDP Erasure** | Primary social entities (`users`, `activities`, `communities`, `messages`) include `deleted_at TIMESTAMPTZ NULL` to prevent breaking message threads or safety audit history. Default read queries filter `WHERE deleted_at IS NULL`. On `users` account erasure confirmation, `deleted_at = NOW()` and `hard_purge_at = NOW() + INTERVAL '14 days'`; after 14 days, a scheduled worker nulls PII (`email`, `password_hash`, `dob_date`, `bio`) cleanly while keeping anonymized safety references. |
| **PostgreSQL Enums vs Check Constraints** | State columns use PostgreSQL `CHECK (col IN (...))` or dedicated typed `ENUM`s documented below. `CHECK` constraints are favored on evolving status values (`activities.status`, `reports.reason`) so forward migrations remain lightweight (`ALTER TABLE DROP/ADD CONSTRAINT`) without locking Enum catalogs. |
| **Spatial Types** | All geographic coordinates use **`GEOGRAPHY(Point, 4326)`** (`WGS 84`) indexed with **`GIST`** for spherical meter accuracy in Pune (`ST_DWithin`), casting `::geometry` selectively inside `ST_MakeEnvelope` viewport queries. |

---

## 4. Complete Table Definitions

### 4.1 Candidate Table Evaluation Matrix (`27` MVP Tables Retained)

Per Section 4 discipline ("Do not blindly create every candidate table"), below is the exact rationale for retained vs omitted/consolidated entities:

| Candidate / Domain Group | Verdict | MVP Architectural Rationale |
| :--- | :---: | :--- |
| `users`, `user_sessions` | **Retained (`2`)** | Mandatory for custom Email+Password+OTP auth, `18+` DPDP age gate, rotating hashed refresh tokens with reuse detection, and 14-day DPDP erasure. |
| `verification_records` (OTP table) | **Omitted** | Email registration & password-reset OTPs (`10m` TTL, max `5` attempts) belong in **Redis** (`otp:verify:*`), preventing unnecessary DB writes. Govt ID KYC is excluded from MVP (`[Phase 3]`). |
| `neighborhoods` | **Retained (`1`)** | Anchors Pune beachhead locations (`Baner`, `Koregaon Park`, etc.), manual GPS-free browsing, and rounded locality fallbacks. |
| `user_profiles`, `interests`, `user_interests` | **Retained (`3`)** | Core identity (`SCR-ONB-01..04`, `SCR-PRO-01/03`) and 3+ interest matching powering Home feed scoring (`PRD 14.4`). Self-referencing `interests` handles Level-1 now + sub-tags later. |
| `activity_preferences` | **Consolidated into `user_profiles`** | Group size (`2–4 / 5–10 / 10+`), comfort tags, and availability slots are optional 1:1 fields on `user_profiles`, avoiding sparse extra table joins. |
| `media_assets` | **Retained (`1`)** | Tracks Cloudflare R2 presign lifecycle (`PENDING -> ACTIVE -> PURGED`), byte/MIME validation, EXIF stripping flag, and orphan cleanup (`TRD Sec 13`). |
| `activity_categories`, `activities`, `activity_participants`, `activity_join_requests`, `activity_feedback`, `saved_activities` | **Retained (`6`)** | Full peer activity loop (`SCR-CRT-01..05`, `SCR-ACT-01..04`, `SCR-SAV-01`), atomic capacity enforcement, separate join-request audit trail, private quality feedback, and bookmarks. |
| `activity_locations` | **Embedded into `activities`** | Every MVP activity occurs at one public venue (`venue_location GEOGRAPHY(Point,4326)`, `venue_name`, `venue_address`, `meeting_point_instructions`). Eliminating a 1:1 table keeps PostGIS `GIST` viewport & feed queries single-scan fast. |
| `activity_images` | **Omitted (`[Phase 2]`)** | MVP supports at most `1` optional custom cover (`activities.cover_asset_id`) defaulting cleanly to category artwork. Multi-photo galleries wait for Phase 2+. |
| `temporary_location_sharing` | **Omitted (`[Phase 3]`)** | Personal live friend location sharing (`Ghost Mode`) is explicitly **excluded from MVP**; Phase 3 uses ephemeral Redis TTL keys (`locshare:session:{id}`), never permanent DB history. |
| `connection_requests`, `user_connections` | **Retained (`2`)** | Activity-anchored friend requests (`PENDING/ACCEPTED/DECLINED/WITHDRAWN`) + canonical bidirectional `user_connections` (`user_a_id < user_b_id`) unlocking 1:1 chat. |
| `conversations`, `conversation_members`, `messages` | **Retained (`3`)** | Auto-provisioned Activity Group Chats + Connection-only 1:1 DMs (`SCR-MSG-01..03`) with `client_message_id` idempotency and per-member `last_read_message_id` / `unread_count`. |
| `message_attachments`, `message_read_status` | **Omitted (`[Phase 2]`)** | MVP messaging is strictly plain text (`<= 1,000` chars); peer read receipts (`Seen` ticks) are excluded by PRD to lower social pressure; unread count lives cleanly on `conversation_members`. |
| `communities`, `community_members` | **Retained (`2`)** | Lean Seed Pune Communities (`SCR-COM-01/02`) with `activities.community_id` FK linking upcoming community plans directly. |
| `community_join_requests`, `community_posts`, `community_events` | **Omitted (`[Phase 2]`)** | Approval-gated communities, member post feeds, and dedicated event entities wait for Phase 2; MVP communities are open curated circles linked directly to `activities`. |
| `notifications`, `notification_preferences`, `push_tokens` | **Retained (`3`)** | In-app notification inbox (`SCR-NOT-01`), category/quiet-hours toggles (`SCR-SET-02`), and Expo/FCM/APNs device push dispatch. |
| `user_blocks`, `reports`, `moderation_actions`, `admin_audit_logs` | **Retained (`4`)** | Instant bidirectional isolation (`user_blocks`), unified polymorphic snapshot reporting (`reports` unifying user + activity + chat + community reports), moderation actions + P0/P1 audit trail. |

---

### 4.2 Domain Group A — Authentication, Users & Geographic Reference

#### Table 1: `users`
Core authentication credentials, role standing, verification gate, and DPDP compliance lifecycle (`id` links 1:1 across profile & sessions).

| Column | Type | Nullable | Default | Constraints & Business Rules |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `email` | `VARCHAR(255)` | No | — | **Normalized lowercase**; `UNIQUE` partial index `WHERE deleted_at IS NULL` (nullable ONLY after 14d hard purge -> use sentinel `deleted_<uuid>@purged.extroly.invalid` to preserve `NOT NULL` safely!) |
| `password_hash` | `TEXT` | No | — | **Argon2id** encoded hash (`'SCRUBBED'` on 14d hard purge) |
| `dob_date` | `DATE` | Yes | `NULL` | Private `18+` compliance check at registration; `NULL` after 14d hard purge; **never** returned in peer DTOs |
| `role` | `VARCHAR(24)` | No | `'MEMBER'` | `CHECK (role IN ('MEMBER','COMMUNITY_ADMIN','MODERATOR','ADMIN'))` |
| `status` | `VARCHAR(24)` | No | `'UNVERIFIED'` | `CHECK (status IN ('UNVERIFIED','ACTIVE','SUSPENDED','BANNED','DELETED'))` |
| `suspended_until` | `TIMESTAMPTZ` | Yes | `NULL` | Temporary suspension expiry (`MODERATION`) |
| `status_reason` | `VARCHAR(240)` | Yes | `NULL` | Safe user-facing reason shown on login if `SUSPENDED` / `BANNED` |
| `email_verified_at` | `TIMESTAMPTZ` | Yes | `NULL` | Populated upon successful Email OTP verification |
| `tos_accepted_at` | `TIMESTAMPTZ` | No | — | Explicit Terms acceptance timestamp |
| `privacy_accepted_at` | `TIMESTAMPTZ` | No | — | Explicit DPDP Privacy acceptance timestamp |
| `password_changed_at` | `TIMESTAMPTZ` | Yes | `NULL` | Used to audit/invalidate stale tokens |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | Immutable registration time |
| `updated_at` | `TIMESTAMPTZ` | No | `NOW()` | Auto-updated |
| `deleted_at` | `TIMESTAMPTZ` | Yes | `NULL` | Immediate soft-delete marker upon `SCR-SET-04` erasure confirm |
| `hard_purge_at` | `TIMESTAMPTZ` | Yes | `NULL` | `deleted_at + INTERVAL '14 days'`; processed by DPDP purge worker |

**Indexes on `users`:** `UNIQUE (LOWER(email)) WHERE status <> 'DELETED'` (wait: if user deletes and re-registers immediately vs after 14d, keep unique index on `LOWER(email)` while `status <> 'DELETED'` OR enforce `email` scrub on immediate delete -> let's handle in Section 15: immediate anonymization replaces `email` only after 14d purge, or blocks re-signup of suspended/banned accounts cleanly via hashed email digest!), `idx_users_status_purge (status, hard_purge_at) WHERE hard_purge_at IS NOT NULL`.

#### Table 2: `user_sessions` *(TRD `auth_sessions`)*
Rotating opaque refresh tokens hashed with `SHA-256`, tracked by token family to detect refresh token replay theft.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `user_id` | `UUID` | No | — | **FK** -> `users(id) ON DELETE CASCADE` |
| `token_family_id` | `UUID` | No | — | Identifies single login chain; entire family revokes on token reuse |
| `refresh_token_hash` | `CHAR(64)` | No | — | Hex `SHA-256` of opaque token (**UNIQUE**) |
| `device_name` | `VARCHAR(80)` | Yes | `NULL` | e.g., `"Pixel 7"` (no hardware IMEI collected) |
| `platform` | `VARCHAR(16)` | No | `'UNKNOWN'` | `CHECK (platform IN ('IOS','ANDROID','WEB_ADMIN','UNKNOWN'))` |
| `ip_prefix` | `VARCHAR(45)` | Yes | `NULL` | Truncated `/24` IPv4 or `/48` IPv6 for security auditing without hoarding raw IP |
| `expires_at` | `TIMESTAMPTZ` | No | — | `NOW() + INTERVAL '30 days'` sliding on rotation |
| `last_active_at` | `TIMESTAMPTZ` | No | `NOW()` | Updated on refresh |
| `revoked_at` | `TIMESTAMPTZ` | Yes | `NULL` | Non-null once rotated out, logged out, password-reset, or stolen |
| `revoke_reason` | `VARCHAR(32)` | Yes | `NULL` | `'ROTATED' | 'LOGOUT' | 'PASSWORD_RESET' | 'TOKEN_REUSE' | 'SUSPENDED' | 'DELETED'` |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | Session start |

**Indexes:** `UNIQUE (refresh_token_hash)`, `idx_sessions_user_active (user_id, expires_at) WHERE revoked_at IS NULL`, `idx_sessions_family (token_family_id)`.

#### Table 3: `neighborhoods`
Canonical Pune localities (and extensible city support) used across onboarding, privacy-safe distances, map centering, and GPS-denied fallbacks.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `city_code` | `VARCHAR(24)` | No | `'pune'` | `'pune'` in MVP (`CHECK (city_code ~ '^[a-z0-9-]+$')`) |
| `name` | `VARCHAR(64)` | No | — | e.g., `'Koregaon Park'`, `'Baner'`, `'Deccan Gymkhana'` |
| `slug` | `VARCHAR(64)` | No | — | **UNIQUE** `(city_code, slug)` (`'koregaon-park'`) |
| `zone` | `VARCHAR(32)` | No | — | `'EAST' | 'WEST' | 'CENTRAL' | 'NORTH' | 'SOUTH'` |
| `centroid` | `GEOGRAPHY(Point, 4326)` | No | — | Approximate neighborhood hub center (for map/GPS-free radius queries) |
| `default_zoom` | `SMALLINT` | No | `14` | Recommended Mapbox camera zoom (`BETWEEN 11 AND 16`) |
| `sort_order` | `SMALLINT` | No | `100` | Display rank in `SCR-EXP-03` |
| `is_active` | `BOOLEAN` | No | `TRUE` | Active seed filter |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | — |

**Indexes:** `UNIQUE (city_code, slug)`, `GIST (centroid)`.

---

### 4.3 Domain Group B — Profiles, Interests & Media

#### Table 4: `media_assets`
Metadata registry for Cloudflare R2 uploads (`avatar` & `activity_cover`), enforcing EXIF-stripping audit & size/MIME verification before attachment.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `owner_user_id` | `UUID` | No | — | **FK** -> `users(id) ON DELETE CASCADE` (checked on attachment to prevent IDOR) |
| `purpose` | `VARCHAR(24)` | No | — | `CHECK (purpose IN ('AVATAR','ACTIVITY_COVER','COMMUNITY_COVER','REPORT_EVIDENCE'))` |
| `object_key` | `VARCHAR(255)` | No | — | Immutable R2 key (`uploads/{purpose}/{userId}/{uuid}.webp`), **UNIQUE** |
| `public_url` | `VARCHAR(512)` | No | — | CDN/R2 URL |
| `mime_type` | `VARCHAR(32)` | No | — | `CHECK (mime_type IN ('image/jpeg','image/png','image/webp'))` |
| `byte_size` | `INTEGER` | No | — | `CHECK (byte_size > 0 AND byte_size <= 5242880)` (`<= 5 MB`) |
| `width` | `SMALLINT` | Yes | `NULL` | `CHECK (width IS NULL OR width > 0)` |
| `height` | `SMALLINT` | Yes | `NULL` | `CHECK (height IS NULL OR height > 0)` |
| `exif_stripped` | `BOOLEAN` | No | `FALSE` | Must be `TRUE` (verified via head/re-encode check) before setting `ACTIVE` |
| `status` | `VARCHAR(16)` | No | `'PENDING'` | `CHECK (status IN ('PENDING','ACTIVE','ORPHANED','PURGED'))` |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | — |
| `confirmed_at` | `TIMESTAMPTZ` | Yes | `NULL` | — |

**Indexes:** `idx_media_owner_status (owner_user_id, status)`, `idx_media_pending_cleanup (created_at) WHERE status = 'PENDING'`.

#### Table 5: `user_profiles`
Public-safe social identity, Pune discovery anchors, optional comfort preferences, and host accountability counters (1:1 PK=FK on `users`).

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `user_id` | `UUID` | No | — | **PK**, **FK** -> `users(id) ON DELETE CASCADE` |
| `display_name` | `VARCHAR(40)` | No | — | Min `2` chars (`CHECK (char_length(trim(display_name)) >= 2)`) |
| `bio` | `VARCHAR(180)` | Yes | `NULL` | Optional short hobby intro |
| `avatar_asset_id` | `UUID` | Yes | `NULL` | **FK** -> `media_assets(id) ON DELETE SET NULL` |
| `neighborhood_id` | `UUID` | Yes | `NULL` | **FK** -> `neighborhoods(id) ON DELETE RESTRICT` |
| `discovery_radius_km` | `SMALLINT` | No | `5` | `CHECK (discovery_radius_km IN (2, 5, 10, 20))` |
| `preferred_group_size` | `VARCHAR(20)` | No | `'ANY'` | `CHECK (preferred_group_size IN ('ANY','SMALL_2_4','MEDIUM_5_10','LARGE_10_PLUS'))` |
| `comfort_tags` | `TEXT[]` | No | `'{}'` | Subset of `{'beginner_friendly','alcohol_free','pet_friendly','early_morning'}` |
| `availability_slots` | `TEXT[]` | No | `'{}'` | Subset of `{'weekday_mornings','weekday_evenings','weekend_mornings','weekend_evenings'}` |
| `profile_visibility` | `VARCHAR(24)` | No | `'CITY_MEMBERS'` | `CHECK (profile_visibility IN ('CITY_MEMBERS','SHARED_CONTEXT_ONLY'))` (`SCR-SET-03`) |
| `lifetime_joins_count` | `INTEGER` | No | `0` | `CHECK (lifetime_joins_count >= 0)`; powers `< 3` `SafetyChecklistSheet` |
| `hosted_completed_count` | `INTEGER` | No | `0` | Denormalized trust metric (`"Hosted 12 plans"`) |
| `attended_count` | `INTEGER` | No | `0` | Silent/display participation proof |
| `late_cancel_count_30d` | `SMALLINT` | No | `0` | Internal host reliability tracker (`>= 3` throttles new hosting) |
| `hosting_restricted_until` | `TIMESTAMPTZ` | Yes | `NULL` | Automatic cooldown on excessive late cancels |
| `onboarding_completed_at` | `TIMESTAMPTZ` | Yes | `NULL` | Nullable until 4-step Onboarding finishes (`>= 3` interests + neighborhood) |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | — |
| `updated_at` | `TIMESTAMPTZ` | No | `NOW()` | — |

**Indexes:** `idx_profiles_neighborhood (neighborhood_id) WHERE onboarding_completed_at IS NOT NULL`, `GIN (comfort_tags)`.

#### Table 6: `interests`
Curated taxonomy supporting MVP Level-1 categories (`SCR-ONB-02`) and seamless Phase 2 sub-interests (`parent_id`).

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `slug` | `VARCHAR(48)` | No | — | **UNIQUE** (`'sports-fitness'`, `'cafes-food'`) |
| `name` | `VARCHAR(48)` | No | — | User-facing pill label (`Sports & Fitness`) |
| `icon_name` | `VARCHAR(40)` | No | — | Material Symbols icon token (`sports_tennis`) |
| `level` | `SMALLINT` | No | `1` | `CHECK (level IN (1, 2))` (`1` = MVP active) |
| `parent_id` | `UUID` | Yes | `NULL` | **FK** -> `interests(id) ON DELETE CASCADE` (for `[Phase 2]` Level-2) |
| `activity_category_id` | `UUID` | Yes | `NULL` | **FK** -> `activity_categories(id)` mapping for recommendation scoring! |
| `sort_order` | `SMALLINT` | No | `100` | Display ordering |
| `is_active` | `BOOLEAN` | No | `TRUE` | — |

#### Table 7: `user_interests`
Many-to-many join powering `Shared Interests` highlights (`SCR-PPL-01`) and Home recommendation matches.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `user_id` | `UUID` | No | — | **PK Part 1**, **FK** -> `users(id) ON DELETE CASCADE` |
| `interest_id` | `UUID` | No | — | **PK Part 2**, **FK** -> `interests(id) ON DELETE RESTRICT` |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | — |

**Indexes:** `PRIMARY KEY (user_id, interest_id)`, `idx_user_interests_interest (interest_id)`.

---

### 4.4 Domain Group C — Activities, Participation, Lifecycle & Bookmarks

#### Table 8: `activity_categories`
Canonical activity taxonomy aligning Home circles, Explore filters, Map pins, and default bundled category cover keys.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `slug` | `VARCHAR(40)` | No | — | **UNIQUE** (`'wellness'`, `'cafes'`, `'sports'`, `'outdoors'`, `'board-games'`, `'creative'`, `'books-film'`, `'tech-social'`) |
| `name` | `VARCHAR(48)` | No | — | Display label (`Wellness`, `Cafes & Food`, `Sports`) |
| `icon_name` | `VARCHAR(40)` | No | — | Material Symbols icon (`self_improvement`, `local_cafe`, `sports_tennis`, `forest`) |
| `color_token` | `VARCHAR(32)` | No | `'primary'` | `'primary' | 'secondary' | 'primaryContainer'` |
| `default_cover_key` | `VARCHAR(64)` | No | — | Bundled mobile cover illustration key (`cover_wellness`, `cover_cafes`) |
| `sort_order` | `SMALLINT` | No | `100` | — |
| `is_active` | `BOOLEAN` | No | `TRUE` | — |

#### Table 9: `activities`
Core activity entity embedding verified public-venue PostGIS coordinates (`venue_location`) and masked pre-join meetup instructions.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `host_user_id` | `UUID` | No | — | **FK** -> `users(id) ON DELETE RESTRICT` |
| `category_id` | `UUID` | No | — | **FK** -> `activity_categories(id) ON DELETE RESTRICT` |
| `community_id` | `UUID` | Yes | `NULL` | **FK** -> `communities(id) ON DELETE SET NULL` (official/linked seed community plans) |
| `neighborhood_id` | `UUID` | No | — | **FK** -> `neighborhoods(id) ON DELETE RESTRICT` (Pune locality anchor) |
| `cover_asset_id` | `UUID` | Yes | `NULL` | **FK** -> `media_assets(id) ON DELETE SET NULL` (NULL falls back to category illustration) |
| `title` | `VARCHAR(70)` | No | — | `CHECK (char_length(trim(title)) BETWEEN 5 AND 70)` |
| `description` | `VARCHAR(800)` | No | — | `CHECK (char_length(trim(description)) BETWEEN 20 AND 800)` |
| `guidelines` | `VARCHAR(300)` | Yes | `NULL` | Optional participant expectations |
| `join_rule` | `VARCHAR(24)` | No | `'OPEN'` | `CHECK (join_rule IN ('OPEN','APPROVAL_REQUIRED'))` |
| `skill_level` | `VARCHAR(20)` | No | `'ALL_LEVELS'` | `CHECK (skill_level IN ('ALL_LEVELS','BEGINNER','INTERMEDIATE','ADVANCED'))` |
| `cost_type` | `VARCHAR(16)` | No | `'FREE'` | `CHECK (cost_type IN ('FREE','SHARED_VENUE'))` (zero in-app checkout in MVP) |
| `cost_amount_inr` | `INTEGER` | Yes | `NULL` | Informational INR estimate (`CHECK (cost_amount_inr IS NULL OR cost_amount_inr BETWEEN 1 AND 10000)`) |
| `cost_note` | `VARCHAR(80)` | Yes | `NULL` | e.g., `"Court + shuttle split paid at venue"` |
| `vibe_tags` | `TEXT[]` | No | `'{}'` | Subset (`'beginner_friendly','alcohol_free','pet_friendly','women_only'` conditional PRD #7) |
| `start_time` | `TIMESTAMPTZ` | No | — | UTC; must be `>= NOW() + INTERVAL '30 minutes'` & `<= NOW() + INTERVAL '60 days'` on publish |
| `end_time` | `TIMESTAMPTZ` | No | — | `CHECK (end_time > start_time)` (defaults to `start_time + INTERVAL '2 hours'`) |
| `venue_name` | `VARCHAR(100)` | No | — | Public place name (`Osho Teerth Park`, `Vaishali Café`) |
| `venue_address` | `VARCHAR(200)` | No | — | Public street/landmark address (never private flat) |
| `venue_location` | `GEOGRAPHY(Point, 4326)` | No | — | Public venue GPS pin (`ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography`) |
| `meeting_point_instructions` | `VARCHAR(160)` | Yes | `NULL` | **PRIVATE FIELD:** Masked from REST DTOs & Map Preview until user is Host or `CONFIRMED` |
| `is_public_venue_confirmed` | `BOOLEAN` | No | `FALSE` | Must be `TRUE` before leaving `DRAFT` |
| `max_participants` | `SMALLINT` | No | `6` | `CHECK (max_participants BETWEEN 2 AND 50)` (UI caps peer hosts at `30`, verified community hosts up to `50`) |
| `joined_count` | `SMALLINT` | No | `1` | Host counts as `1` (`CHECK (joined_count >= 1 AND joined_count <= max_participants)`) |
| `status` | `VARCHAR(20)` | No | `'DRAFT'` | `CHECK (status IN ('DRAFT','PUBLISHED','FULL','IN_PROGRESS','COMPLETED','CANCELLED','EXPIRED'))` |
| `cancellation_reason` | `VARCHAR(48)` | Yes | `NULL` | `'WEATHER' | 'EMERGENCY' | 'VENUE_UNAVAILABLE' | 'LOW_TURNOUT' | 'MODERATION_TAKEDOWN'` |
| `cancellation_note` | `VARCHAR(240)` | Yes | `NULL` | Visible notice banner text for cancelled attendees |
| `moderation_paused` | `BOOLEAN` | No | `FALSE` | Set `TRUE` automatically when `>= 3` unique credible reports hit (`auto-hide`) |
| `reminder_24h_sent_at` | `TIMESTAMPTZ` | Yes | `NULL` | Idempotency guard for T-24h scheduler |
| `reminder_2h_sent_at` | `TIMESTAMPTZ` | Yes | `NULL` | Idempotency guard for T-2h scheduler |
| `feedback_prompt_sent_at` | `TIMESTAMPTZ` | Yes | `NULL` | Idempotency guard for T+2h post-completion feedback push |
| `completed_at` | `TIMESTAMPTZ` | Yes | `NULL` | Set on `COMPLETED` |
| `cancelled_at` | `TIMESTAMPTZ` | Yes | `NULL` | Set on `CANCELLED` |
| `archived_at` | `TIMESTAMPTZ` | Yes | `NULL` | Chat read-only archive marker (`7d` post-complete / `24h` post-cancel) |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | — |
| `updated_at` | `TIMESTAMPTZ` | No | `NOW()` | — |
| `deleted_at` | `TIMESTAMPTZ` | Yes | `NULL` | Soft delete (Drafts discarded or Moderation wipe) |

**Indexes:**
- `GIST (venue_location)` (`idx_activities_venue_gist`)
- `idx_activities_discovery (status, start_time, neighborhood_id, category_id) WHERE deleted_at IS NULL AND moderation_paused = FALSE AND status IN ('PUBLISHED','FULL')`
- `idx_activities_host (host_user_id, status, start_time) WHERE deleted_at IS NULL`
- `idx_activities_community (community_id, start_time) WHERE community_id IS NOT NULL AND deleted_at IS NULL`
- `idx_activities_reminders (status, start_time) WHERE status IN ('PUBLISHED','FULL') AND deleted_at IS NULL`

#### Table 10: `activity_participants`
Stores confirmed spots (including the Host at publish time) and leave/removal/attendance outcomes. Strict source of truth for `joined_count` & Meetup Gate access.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `activity_id` | `UUID` | No | — | **FK** -> `activities(id) ON DELETE CASCADE` |
| `user_id` | `UUID` | No | — | **FK** -> `users(id) ON DELETE CASCADE` |
| `role` | `VARCHAR(16)` | No | `'PARTICIPANT'` | `CHECK (role IN ('HOST','PARTICIPANT'))` |
| `status` | `VARCHAR(16)` | No | `'CONFIRMED'` | `CHECK (status IN ('CONFIRMED','LEFT','REMOVED'))` |
| `attendance_status` | `VARCHAR(16)` | No | `'UNKNOWN'` | `CHECK (attendance_status IN ('UNKNOWN','ATTENDED','NO_SHOW'))` (private silent reliability) |
| `leave_reason` | `VARCHAR(120)` | Yes | `NULL` | Optional exit note |
| `removal_reason` | `VARCHAR(48)` | Yes | `NULL` | `'DISRUPTIVE' | 'UNRESPONSIVE' | 'DUPLICATE' | 'OTHER'` (mandatory when Host removes) |
| `is_late_cancel` | `BOOLEAN` | No | `FALSE` | `TRUE` if participant leaves `< 2 hours` before `start_time` |
| `joined_at` | `TIMESTAMPTZ` | No | `NOW()` | Confirmation timestamp |
| `left_at` | `TIMESTAMPTZ` | Yes | `NULL` | Timestamp of voluntary leave or host removal |

**Indexes:** `UNIQUE (activity_id, user_id)` *(upsert/reactivate cleanest if a left participant later rejoins — preserves historical `joined_at`/`left_at` transitions without constraint collisions!)*, `idx_part_active (activity_id) WHERE status = 'CONFIRMED'`, `idx_part_user_upcoming (user_id, status)`.

#### Table 11: `activity_join_requests`
Tracks approval-gated join workflows separately from confirmed spots (prevents reservation leaks & maintains full host decision audit trail).

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `activity_id` | `UUID` | No | — | **FK** -> `activities(id) ON DELETE CASCADE` |
| `requester_user_id` | `UUID` | No | — | **FK** -> `users(id) ON DELETE CASCADE` |
| `intro_note` | `VARCHAR(140)` | Yes | `NULL` | Optional intro shown to Host in `SCR-ACT-02` |
| `status` | `VARCHAR(20)` | No | `'PENDING'` | `CHECK (status IN ('PENDING','APPROVED','DECLINED','WITHDRAWN','EXPIRED_FULL','EXPIRED_TIME'))` |
| `reviewed_by_user_id` | `UUID` | Yes | `NULL` | **FK** -> `users(id) ON DELETE SET NULL` |
| `reviewed_at` | `TIMESTAMPTZ` | Yes | `NULL` | — |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | — |
| `updated_at` | `TIMESTAMPTZ` | No | `NOW()` | — |

**Indexes:** **`UNIQUE (activity_id, requester_user_id) WHERE status = 'PENDING'`** *(prevents concurrent duplicate pending requests)*, `idx_join_req_host_queue (activity_id, status, created_at) WHERE status = 'PENDING'`, `idx_join_req_user (requester_user_id, status)`.

#### Table 12: `activity_feedback`
Private T+2h post-activity quality survey (`SCR-ACT-04`) feeding host trust metrics without public star-shaming.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `activity_id` | `UUID` | No | — | **FK** -> `activities(id) ON DELETE CASCADE` |
| `user_id` | `UUID` | No | — | **FK** -> `users(id) ON DELETE CASCADE` |
| `did_happen` | `VARCHAR(20)` | No | — | `CHECK (did_happen IN ('YES','HOST_NO_SHOW','CANCELLED_LATE'))` |
| `matched_description` | `VARCHAR(16)` | Yes | `NULL` | `CHECK (matched_description IN ('YES','SOMEWHAT','NO'))` |
| `group_welcoming` | `VARCHAR(16)` | Yes | `NULL` | `CHECK (group_welcoming IN ('YES','NEUTRAL','UNCOMFORTABLE'))` |
| `private_comment` | `VARCHAR(250)` | Yes | `NULL` | Internal safety/quality review only |
| `safety_flagged` | `BOOLEAN` | No | `FALSE` | Escalates to Ops triage if `TRUE` |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | — |

**Indexes:** `UNIQUE (activity_id, user_id)`.

#### Table 13: `saved_activities`
User bookmarks (`SCR-SAV-01`).

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `user_id` | `UUID` | No | — | **PK Part 1**, **FK** -> `users(id) ON DELETE CASCADE` |
| `activity_id` | `UUID` | No | — | **PK Part 2**, **FK** -> `activities(id) ON DELETE CASCADE` |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | Sort descending in `Saved Plans` |

---

### 4.5 Domain Group D — Connections

#### Table 14: `connection_requests`
Tracks co-participant / community-anchored friendship invitations with polite cooldown enforcement after decline.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `requester_id` | `UUID` | No | — | **FK** -> `users(id) ON DELETE CASCADE` |
| `recipient_id` | `UUID` | No | — | **FK** -> `users(id) ON DELETE CASCADE` (`CHECK (requester_id <> recipient_id)`) |
| `source_activity_id` | `UUID` | Yes | `NULL` | **FK** -> `activities(id) ON DELETE SET NULL` (Context shown: `"Met at Sunrise Breathwork"`) |
| `source_community_id` | `UUID` | Yes | `NULL` | **FK** -> `communities(id) ON DELETE SET NULL` (`CHECK (source_activity_id IS NOT NULL OR source_community_id IS NOT NULL)` verifies MVP shared context!) |
| `intro_note` | `VARCHAR(140)` | Yes | `NULL` | Optional friendly note |
| `status` | `VARCHAR(16)` | No | `'PENDING'` | `CHECK (status IN ('PENDING','ACCEPTED','DECLINED','WITHDRAWN'))` |
| `cooldown_until` | `TIMESTAMPTZ` | Yes | `NULL` | `NOW() + INTERVAL '30 days'` set silently on `DECLINED` to prevent request spam |
| `responded_at` | `TIMESTAMPTZ` | Yes | `NULL` | — |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | — |

**Indexes:** **`UNIQUE (LEAST(requester_id, recipient_id), GREATEST(requester_id, recipient_id)) WHERE status = 'PENDING'`** *(prevents cross-requests simultaneously)*, `idx_conn_req_recipient (recipient_id, status, created_at) WHERE status = 'PENDING'`.

#### Table 15: `user_connections`
Canonical bidirectional friend graph using ordered `(user_a_id < user_b_id)` primary keys.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `user_a_id` | `UUID` | No | — | **PK Part 1**, **FK** -> `users(id) ON DELETE CASCADE` (`LEAST(u1, u2)`) |
| `user_b_id` | `UUID` | No | — | **PK Part 2**, **FK** -> `users(id) ON DELETE CASCADE` (`GREATEST(u1, u2)`) |
| `source_activity_id` | `UUID` | Yes | `NULL` | **FK** -> `activities(id) ON DELETE SET NULL` (`"Met at Badminton Doubles"`) |
| `connected_at` | `TIMESTAMPTZ` | No | `NOW()` | — |

**Constraints & Indexes:** `CHECK (user_a_id < user_b_id)`, `PRIMARY KEY (user_a_id, user_b_id)`, `idx_conn_user_b (user_b_id)` (covers reverse lookup cleanly).

---

### 4.6 Domain Group E — Messaging

#### Table 16: `conversations`
Parent thread unifying Activity Group Chats (auto-created on activity publish) and Connection-only 1:1 Direct Chats.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `type` | `VARCHAR(20)` | No | — | `CHECK (type IN ('ACTIVITY_GROUP','DIRECT'))` |
| `activity_id` | `UUID` | Yes | `NULL` | **UNIQUE FK** -> `activities(id) ON DELETE CASCADE` (non-null **only** when `type = 'ACTIVITY_GROUP'`) |
| `direct_pair_key` | `VARCHAR(73)` | Yes | `NULL` | Canonical `"{min_uuid}:{max_uuid}"` **UNIQUE** (non-null **only** when `type = 'DIRECT'`) |
| `status` | `VARCHAR(16)` | No | `'ACTIVE'` | `CHECK (status IN ('ACTIVE','READ_ONLY','ARCHIVED','LOCKED'))` (`LOCKED` on block/disconnect) |
| `last_message_id` | `UUID` | Yes | `NULL` | Fast denormalized reference for Inbox snippet rendering |
| `last_message_at` | `TIMESTAMPTZ` | Yes | `NULL` | Cursor sort column for `SCR-MSG-01` Inbox |
| `last_message_preview` | `VARCHAR(120)` | Yes | `NULL` | Truncated latest plain-text snippet |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | — |
| `updated_at` | `TIMESTAMPTZ` | No | `NOW()` | — |

**Check Constraint:** `CHECK ((type = 'ACTIVITY_GROUP' AND activity_id IS NOT NULL AND direct_pair_key IS NULL) OR (type = 'DIRECT' AND direct_pair_key IS NOT NULL AND activity_id IS NULL))`.  
**Indexes:** `UNIQUE (activity_id) WHERE activity_id IS NOT NULL`, `UNIQUE (direct_pair_key) WHERE direct_pair_key IS NOT NULL`, `idx_conv_inbox (last_message_at DESC)`.

#### Table 17: `conversation_members`
Authorizes socket room joins (`conv:{id}`), stores unread badge counters, mute timers, and membership state cleanly without per-message read rows.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `conversation_id` | `UUID` | No | — | **PK Part 1**, **FK** -> `conversations(id) ON DELETE CASCADE` |
| `user_id` | `UUID` | No | — | **PK Part 2**, **FK** -> `users(id) ON DELETE CASCADE` |
| `role` | `VARCHAR(16)` | No | `'MEMBER'` | `CHECK (role IN ('HOST','MEMBER'))` |
| `membership_status` | `VARCHAR(16)` | No | `'ACTIVE'` | `CHECK (membership_status IN ('ACTIVE','LEFT','REMOVED'))` |
| `unread_count` | `INTEGER` | No | `0` | Incremented transactionally for other active members on send; reset to `0` on `mark_read` |
| `last_read_message_id` | `UUID` | Yes | `NULL` | High-watermark read pointer per conversation member |
| `last_read_at` | `TIMESTAMPTZ` | Yes | `NULL` | — |
| `muted_until` | `TIMESTAMPTZ` | Yes | `NULL` | `NULL` = unmuted; `9999-12-31` = Forever muted |
| `joined_at` | `TIMESTAMPTZ` | No | `NOW()` | — |
| `left_at` | `TIMESTAMPTZ` | Yes | `NULL` | — |

**Indexes:** `PRIMARY KEY (conversation_id, user_id)`, `idx_conv_members_user_active (user_id, membership_status) WHERE membership_status = 'ACTIVE'`.

#### Table 18: `messages`
PostgreSQL-first durable plain-text & system event store supporting idempotent socket/REST retries (`client_message_id`).

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `conversation_id` | `UUID` | No | — | **FK** -> `conversations(id) ON DELETE CASCADE` |
| `sender_id` | `UUID` | Yes | `NULL` | **FK** -> `users(id) ON DELETE SET NULL` (`NULL` allowed for automated `SYSTEM` messages) |
| `kind` | `VARCHAR(16)` | No | `'TEXT'` | `CHECK (kind IN ('TEXT','SYSTEM'))` |
| `system_event_type` | `VARCHAR(32)` | Yes | `NULL` | `'JOINED' | 'LEFT' | 'REMOVED' | 'SCHEDULE_UPDATED' | 'VENUE_UPDATED' | 'CANCELLED' | 'CONNECTED'` |
| `body` | `VARCHAR(1000)` | No | — | `CHECK (char_length(trim(body)) BETWEEN 1 AND 1000)` plain sanitized text |
| `client_message_id` | `UUID` | Yes | `NULL` | Client-generated UUID preventing duplicates across WebSocket/REST retries |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | Immutable server ordering timestamp |
| `deleted_at` | `TIMESTAMPTZ` | Yes | `NULL` | Moderation/soft removal |

**Indexes:** **`UNIQUE (conversation_id, sender_id, client_message_id) WHERE client_message_id IS NOT NULL`** (idempotency guarantee!), `idx_messages_history (conversation_id, created_at DESC, id DESC) WHERE deleted_at IS NULL`.

---

### 4.7 Domain Group F — Lean Curated Communities

#### Table 19: `communities`
Pune recurring interest circles (`SCR-COM-01/02`). Supports MVP seed circles and seamless Phase 2 self-serve upgrades.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `slug` | `VARCHAR(80)` | No | — | **UNIQUE** (`'koregaon-park-runners'`) |
| `name` | `VARCHAR(80)` | No | — | `CHECK (char_length(trim(name)) BETWEEN 3 AND 80)` |
| `description` | `VARCHAR(600)` | No | — | — |
| `rules_text` | `VARCHAR(1000)` | No | — | Shown on `SCR-COM-02` Rules tab |
| `category_id` | `UUID` | No | — | **FK** -> `activity_categories(id) ON DELETE RESTRICT` |
| `neighborhood_id` | `UUID` | Yes | `NULL` | **FK** -> `neighborhoods(id) ON DELETE RESTRICT` (`NULL` = city-wide Pune circle) |
| `cover_asset_id` | `UUID` | Yes | `NULL` | **FK** -> `media_assets(id) ON DELETE SET NULL` |
| `creator_user_id` | `UUID` | No | — | **FK** -> `users(id) ON DELETE RESTRICT` |
| `join_policy` | `VARCHAR(20)` | No | `'OPEN'` | `'OPEN'` in MVP (`'APPROVAL_REQUIRED'` reserved `[Phase 2]`) |
| `is_seed_curated` | `BOOLEAN` | No | `TRUE` | Seeded/vetted in MVP (`FALSE` when self-serve unlocks Phase 2) |
| `member_count` | `INTEGER` | No | `1` | Atomic maintained member counter (`CHECK (member_count >= 0)`) |
| `status` | `VARCHAR(16)` | No | `'ACTIVE'` | `CHECK (status IN ('ACTIVE','PAUSED','ARCHIVED'))` |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | — |
| `updated_at` | `TIMESTAMPTZ` | No | `NOW()` | — |
| `deleted_at` | `TIMESTAMPTZ` | Yes | `NULL` | Soft delete |

**Indexes:** `idx_communities_browse (status, category_id, member_count DESC) WHERE deleted_at IS NULL`.

#### Table 20: `community_members`
Membership & official plan linking permissions inside curated Pune communities.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `community_id` | `UUID` | No | — | **PK Part 1**, **FK** -> `communities(id) ON DELETE CASCADE` |
| `user_id` | `UUID` | No | — | **PK Part 2**, **FK** -> `users(id) ON DELETE CASCADE` |
| `role` | `VARCHAR(16)` | No | `'MEMBER'` | `CHECK (role IN ('ADMIN','MODERATOR','MEMBER'))` (`ADMIN` can link official plans in MVP) |
| `notify_new_activities` | `BOOLEAN` | No | `TRUE` | Per-community activity alert opt-in |
| `joined_at` | `TIMESTAMPTZ` | No | `NOW()` | — |

**Indexes:** `PRIMARY KEY (community_id, user_id)`, `idx_comm_members_user (user_id)`.

---

### 4.8 Domain Group G — Notifications & Preferences

#### Table 21: `notifications`
Durable in-app Notification Centre (`SCR-NOT-01`) supporting cursor history and contextual fallback if targets expire/delete.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `recipient_user_id` | `UUID` | No | — | **FK** -> `users(id) ON DELETE CASCADE` |
| `actor_user_id` | `UUID` | Yes | `NULL` | **FK** -> `users(id) ON DELETE SET NULL` (NULL for system reminders) |
| `category` | `VARCHAR(20)` | No | — | `CHECK (category IN ('ACTIVITIES','REQUESTS','SOCIAL','COMMUNITIES','SAFETY'))` (filters `SCR-NOT-01`) |
| `type` | `VARCHAR(40)` | No | — | Exact event discriminator (`JOIN_REQUEST`, `JOIN_APPROVED`, `ACTIVITY_CANCELLED`, `REMINDER_2H`, etc.) |
| `title` | `VARCHAR(100)` | No | — | Concise alert heading |
| `body` | `VARCHAR(240)` | No | — | Alert summary |
| `target_type` | `VARCHAR(24)` | Yes | `NULL` | `'ACTIVITY' | 'CONVERSATION' | 'PROFILE' | 'COMMUNITY' | 'REPORT'` |
| `target_id` | `UUID` | Yes | `NULL` | Deep-link destination entity ID |
| `deep_link_path` | `VARCHAR(160)` | Yes | `NULL` | Safe route fallback (`'/activities/{id}'`) |
| `read_at` | `TIMESTAMPTZ` | Yes | `NULL` | Unread when `NULL` |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | Cursor sort key |

**Indexes:** `idx_notif_recipient_feed (recipient_user_id, created_at DESC, id DESC)`, `idx_notif_unread (recipient_user_id) WHERE read_at IS NULL`.

#### Table 22: `notification_preferences`
1:1 granular settings (`SCR-SET-02`) covering channel opt-outs and Pune `IST` quiet hours (`11 PM – 7 AM`).

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `user_id` | `UUID` | No | — | **PK**, **FK** -> `users(id) ON DELETE CASCADE` |
| `push_reminders` | `BOOLEAN` | No | `TRUE` | T-24h & T-2h activity reminders |
| `push_join_updates` | `BOOLEAN` | No | `TRUE` | Requests, approvals, cancellations, gate updates |
| `push_chat_messages` | `BOOLEAN` | No | `TRUE` | Offline push fallback on chats |
| `push_connections` | `BOOLEAN` | No | `TRUE` | Incoming/accepted connection requests |
| `push_communities` | `BOOLEAN` | No | `TRUE` | New plans posted in joined communities |
| `email_cancellations_alerts` | `BOOLEAN` | No | `TRUE` | Critical cancellation / safety emails |
| `quiet_hours_enabled` | `BOOLEAN` | No | `TRUE` | Suppresses non-urgent push between `quiet_start_ist` and `quiet_end_ist` |
| `quiet_start_ist` | `TIME` | No | `'23:00:00'` | Local IST quiet start |
| `quiet_end_ist` | `TIME` | No | `'07:00:00'` | Local IST quiet end |
| `updated_at` | `TIMESTAMPTZ` | No | `NOW()` | — |

#### Table 23: `push_tokens`
Registered mobile Expo / FCM / APNs push tokens per user device; purged cleanly on logout or account delete.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `user_id` | `UUID` | No | — | **FK** -> `users(id) ON DELETE CASCADE` |
| `token` | `VARCHAR(255)` | No | — | **UNIQUE** push token string |
| `platform` | `VARCHAR(12)` | No | — | `CHECK (platform IN ('IOS','ANDROID'))` |
| `is_active` | `BOOLEAN` | No | `TRUE` | Disabled automatically if FCM/APNs returns `DeviceNotRegistered` |
| `last_used_at` | `TIMESTAMPTZ` | No | `NOW()` | — |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | — |

**Indexes:** `UNIQUE (token)`, `idx_push_user_active (user_id) WHERE is_active = TRUE`.

#### Internal delivery ledgers
`activity_host_cancellations` keeps the rolling host cancellation window. `expo_push_receipts`
stores Expo ticket IDs with their originating token until a receipt is fetched (or expires after
24 hours), allowing `DeviceNotRegistered` receipts to disable the correct token. These tables are
implementation support and do not add public API routes.

---

### 4.9 Domain Group H — Safety, Moderation & Audit

#### Table 24: `user_blocks`
Immediate bidirectional platform isolation (`blocker_id` <-> `blocked_id`) enforced at query level everywhere.

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `blocker_id` | `UUID` | No | — | **PK Part 1**, **FK** -> `users(id) ON DELETE CASCADE` |
| `blocked_id` | `UUID` | No | — | **PK Part 2**, **FK** -> `users(id) ON DELETE CASCADE` |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | Shown in `SCR-SAF-04` |

**Constraints & Indexes:** `CHECK (blocker_id <> blocked_id)`, `PRIMARY KEY (blocker_id, blocked_id)`, `idx_blocks_blocked (blocked_id)` *(vital for fast bidirectional query filtering!)*.

#### Table 25: `reports` *(Unifies User, Activity, Message & Community Reports)*
Single auditable report queue capturing an immutable JSONB snapshot of the offending item at submission time (`SCR-SAF-05` & `SCR-SAF-06`).

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `reporter_user_id` | `UUID` | No | — | **FK** -> `users(id) ON DELETE SET NULL` (nullable ONLY after 14d DPDP purge if reporter deletes account!) |
| `target_type` | `VARCHAR(16)` | No | — | `CHECK (target_type IN ('USER','ACTIVITY','MESSAGE','COMMUNITY'))` |
| `target_id` | `UUID` | No | — | ID of reported User, Activity, Message, or Community |
| `reported_user_id` | `UUID` | Yes | `NULL` | **FK** -> `users(id) ON DELETE SET NULL` (subject author/host for repeat-offender rollups) |
| `reason` | `VARCHAR(36)` | No | — | `CHECK (reason IN ('HARASSMENT_FLIRTING','PRIVATE_RESIDENCE','FAKE_SCAM','COMMERCIAL_SPAM','INAPPROPRIATE_MESSAGE','NO_SHOW_MISLEADING','SUSPECTED_UNDERAGE','OFFLINE_INCIDENT','OTHER'))` |
| `details` | `VARCHAR(500)` | Yes | `NULL` | Optional reporter context |
| `evidence_snapshot` | `JSONB` | No | `'{}'` | **Immutable snapshot** captured at submit (activity title/venue/desc OR last 10 chat messages OR profile bio) so subsequent edits/deletions cannot hide evidence |
| `severity_tier` | `VARCHAR(4)` | No | `'P1'` | `CHECK (severity_tier IN ('P0','P1','P2'))` (`OFFLINE_INCIDENT` / `SUSPECTED_UNDERAGE` -> auto `'P0'`) |
| `status` | `VARCHAR(24)` | No | `'SUBMITTED'` | `CHECK (status IN ('SUBMITTED','UNDER_REVIEW','ACTION_TAKEN','CLOSED_NO_VIOLATION'))` |
| `reporter_resolution_note` | `VARCHAR(240)` | Yes | `NULL` | Privacy-safe closure text rendered in `SCR-SAF-06` |
| `assigned_moderator_id` | `UUID` | Yes | `NULL` | **FK** -> `users(id) ON DELETE SET NULL` |
| `resolved_at` | `TIMESTAMPTZ` | Yes | `NULL` | — |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | — |

**Indexes:** **`UNIQUE (reporter_user_id, target_type, target_id)`** *(prevents one user bombing the same target to artificially trigger the `>= 3` auto-hide threshold!)*, `idx_reports_queue (status, severity_tier, created_at)`, `idx_reports_target (target_type, target_id)`, `idx_reports_reporter (reporter_user_id, created_at DESC)`.

#### Table 26: `moderation_actions`
Immutable log of automated threshold pauses & human moderator enforcement outcomes (`TRD Sec 6.2 & Sec 14 #7`).

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `report_id` | `UUID` | Yes | `NULL` | **FK** -> `reports(id) ON DELETE SET NULL` |
| `actor_moderator_id` | `UUID` | Yes | `NULL` | **FK** -> `users(id) ON DELETE SET NULL` (`NULL` = automated `3`-report threshold) |
| `target_type` | `VARCHAR(16)` | No | — | `'USER' | 'ACTIVITY' | 'MESSAGE' | 'COMMUNITY'` |
| `target_id` | `UUID` | No | — | Subject UUID |
| `action_type` | `VARCHAR(32)` | No | — | `'AUTO_PAUSE_VISIBILITY' | 'WARNING' | 'HIDE_ACTIVITY' | 'CANCEL_ACTIVITY' | 'SUSPEND_USER' | 'BAN_USER' | 'RESTORE' | 'DISMISS'` |
| `reason` | `VARCHAR(300)` | No | — | Mandatory policy rationale |
| `expires_at` | `TIMESTAMPTZ` | Yes | `NULL` | For timed suspensions |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | Append-only (`NO UPDATE/DELETE`) |

**Indexes:** `idx_mod_actions_target (target_type, target_id, created_at DESC)`, `idx_mod_actions_actor (actor_moderator_id, created_at DESC)`.

#### Table 27: `admin_audit_logs`
Append-only trail tracking privileged admin/ops lookups, role changes, and Pune seed community management (`TRD Sec 14 #7`).

| Column | Type | Nullable | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PK** |
| `admin_user_id` | `UUID` | No | — | **FK** -> `users(id) ON DELETE RESTRICT` |
| `action` | `VARCHAR(64)` | No | — | e.g., `'SEED_COMMUNITY_CREATED'`, `'USER_DETAIL_VIEWED'`, `'USER_UNSUSPENDED'` |
| `resource_type` | `VARCHAR(32)` | No | — | Target resource domain |
| `resource_id` | `UUID` | Yes | `NULL` | Target entity UUID |
| `metadata` | `JSONB` | No | `'{}'` | Before/after non-secret diff summary |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | Append-only |

**Indexes:** `idx_admin_logs_time (created_at DESC)`, `idx_admin_logs_admin (admin_user_id, created_at DESC)`.

---

## 5. Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o{ user_sessions : "owns"
    users ||--|| user_profiles : "has 1:1"
    users ||--|| notification_preferences : "configures 1:1"
    users ||--o{ push_tokens : "registers"
    users ||--o{ media_assets : "uploads"

    neighborhoods ||--o{ user_profiles : "anchors home area"
    neighborhoods ||--o{ activities : "locates venue area"
    neighborhoods ||--o{ communities : "focuses zone"

    media_assets ||--o{ user_profiles : "avatar_asset_id"
    media_assets ||--o{ activities : "cover_asset_id"
    media_assets ||--o{ communities : "cover_asset_id"

    interests ||--o{ interests : "parent_id"
    activity_categories ||--o{ interests : "maps scoring"
    users ||--o{ user_interests : "selects"
    interests ||--o{ user_interests : "tagged by"

    activity_categories ||--o{ activities : "classifies"
    activity_categories ||--o{ communities : "classifies"

    users ||--o{ activities : "hosts"
    communities ||--o{ activities : "links official plans"
    activities ||--o{ activity_participants : "confirms roster"
    users ||--o{ activity_participants : "joins"
    activities ||--o{ activity_join_requests : "receives requests"
    users ||--o{ activity_join_requests : "requests join"
    activities ||--o{ activity_feedback : "receives private feedback"
    users ||--o{ activity_feedback : "submits"
    users ||--o{ saved_activities : "bookmarks"
    activities ||--o{ saved_activities : "bookmarked in"

    users ||--o{ communities : "administers/creates"
    communities ||--o{ community_members : "has roster"
    users ||--o{ community_members : "joins"

    users ||--o{ connection_requests : "sends/receives"
    activities ||--o{ connection_requests : "contexts shared meetup"
    users ||--o{ user_connections : "connected user_a/user_b"

    activities ||--o| conversations : "auto-creates 1:1 chat"
    conversations ||--o{ conversation_members : "authorizes"
    users ||--o{ conversation_members : "participates in"
    conversations ||--o{ messages : "contains"
    users ||--o{ messages : "sends"

    users ||--o{ notifications : "receives"
    users ||--o{ user_blocks : "blocker / blocked"
    users ||--o{ reports : "submits / reported"
    reports ||--o{ moderation_actions : "triggers"
    users ||--o{ moderation_actions : "moderates"
    users ||--o{ admin_audit_logs : "performs ops"
```

---

## 6. Relationship Descriptions

| Relationship Pair | Cardinality | Enforcement & Cascade Behavior |
| :--- | :---: | :--- |
| **Users <-> Profiles & Preferences** | `1 : 1` | `user_profiles.user_id` and `notification_preferences.user_id` serve directly as PK+FK (`ON DELETE CASCADE` on physical purge). Profile created atomically alongside user row (with `onboarding_completed_at = NULL` until Step 4). |
| **Users <-> Interests (`user_interests`)** | `M : N` | Composite PK `(user_id, interest_id)`. App validates `>= 3` rows before setting `onboarding_completed_at`. Deleting a user cascades mappings; master `interests` restricts delete. |
| **Users (Hosts) <-> Activities** | `1 : N` | `activities.host_user_id` references `users(id)` (`ON DELETE RESTRICT` so historical/moderation records stay intact). Publishing atomically creates the Host's `CONFIRMED` row in `activity_participants` with `role = 'HOST'`. |
| **Activities <-> Participants** | `1 : N` | Bounded by `CHECK (joined_count <= max_participants)` with `UNIQUE (activity_id, user_id)` upserted safely on rejoin after leaving. |
| **Activities <-> Join Requests** | `1 : N` | Strictly separated from `activity_participants`. `UNIQUE (activity_id, requester_user_id) WHERE status = 'PENDING'` blocks duplicate active requests while keeping full decision audit history (`APPROVED / DECLINED / EXPIRED_FULL`). |
| **Users <-> Connections & Requests** | `M : N` | Bidirectional equality enforced on `user_connections` via `CHECK (user_a_id < user_b_id)` + composite PK. `connection_requests` enforces context (`source_activity_id` or `source_community_id`) and prevents mirror cross-requests via `LEAST/GREATEST` partial unique index. |
| **Users <-> Conversations & Messages** | `M : N` (`1 : 1` Act) | `conversations` enforces exclusive ownership (`ACTIVITY_GROUP` maps 1:1 to `activity_id`; `DIRECT` maps canonically to `direct_pair_key`). `conversation_members` controls Socket.IO room entry & unread counters; `messages` uses `(conversation_id, sender_id, client_message_id)` for retry deduplication. |
| **Communities <-> Members & Linked Activities** | `M : N` / `1 : N` | `community_members` tracks `ADMIN/MODERATOR/MEMBER`. Curated seed community Admins link recurring events by setting `activities.community_id`. |
| **Users <-> Notifications** | `1 : N` | `notifications.recipient_user_id` indexes fast cursor queries; target deletion leaves notifications intact so deep-link handlers show friendly expired notices instead of dangling 500s. |
| **Reports <-> Moderation Actions & Blocks** | `1 : N` | `reports` locks one report per user per target (`UNIQUE`) and persists an immutable `evidence_snapshot`; `moderation_actions` & `admin_audit_logs` are strictly append-only audit ledgers. |

---

## 7. Activity Lifecycle Rules

### 7.1 Canonical State Model & Harmonization
EXTROLY uses `7` deterministic `activities.status` values aligned with Prompt 05 & [PRD Section 17](../product/PRD.md#17-activity-lifecycle) (with `archived_at TIMESTAMPTZ NULL` handling post-completion chat locking cleanly without erasing whether a plan finished or was cancelled):

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Host saves unpublished step 1..3
    DRAFT --> PUBLISHED: Host publishes (start >= now+30m, public venue valid)
    DRAFT --> [*]: Host discards draft (soft/hard delete)

    PUBLISHED --> FULL: joined_count == max_participants
    FULL --> PUBLISHED: Confirmed attendee leaves OR Host raises max_participants before start

    PUBLISHED --> IN_PROGRESS: Scheduler when now >= start_time AND joined_count >= 2
    FULL --> IN_PROGRESS: Scheduler when now >= start_time

    PUBLISHED --> EXPIRED: Scheduler when now >= start_time+30m AND joined_count == 1 (host only)
    PUBLISHED --> CANCELLED: Host cancels OR Moderation takedown
    FULL --> CANCELLED: Host cancels OR Moderation takedown
    IN_PROGRESS --> CANCELLED: Emergency Moderation takedown

    IN_PROGRESS --> COMPLETED: Host taps Mark Complete OR Scheduler when now >= end_time
```

### 7.2 State Transition Matrix & Permissions

| Transition | Trigger & Actor | Preconditions | Atomic DB Side Effects |
| :--- | :--- | :--- | :--- |
| `DRAFT -> PUBLISHED` | Host (`POST /activities` publish or `PATCH`) | Valid public venue, `start_time >= NOW()+30m`, `< 60d`, Host verified & within rate limit (`<7d` account <= `1` upcoming hosted plan), no active `hosting_restricted_until`. | Insert/update `activities`, insert `HOST` into `activity_participants` (`joined_count = 1`), insert `conversations (ACTIVITY_GROUP)`, insert Host into `conversation_members`, queue community notification if `community_id` set. |
| `PUBLISHED -> FULL` | Attendee `Join` or Host `Approve` | `joined_count + 1 == max_participants` inside row lock. | Set `status = 'FULL'`; auto-mark remaining `PENDING` rows in `activity_join_requests` as `EXPIRED_FULL`; notify pending requesters politely (`"Spots filled"`). |
| `FULL -> PUBLISHED` | Attendee `Leave` / Host `Remove` / Capacity bump | `now < start_time`; `joined_count < max_participants` after decrement/increase. | Set `status = 'PUBLISHED'`; resume Explore/Map eligibility (`Spots open`). |
| `PUBLISHED / FULL -> IN_PROGRESS` | Scheduled job (`1-min` tick) | `now >= start_time` and `joined_count >= 2`. | Set `status = 'IN_PROGRESS'`; auto-mark unanswered `PENDING` requests as `EXPIRED_TIME`; hide from public discovery once `now > start_time + 30m`. |
| `PUBLISHED -> EXPIRED` | Scheduled job (`1-min` tick) | `now >= start_time + 30m` and `joined_count == 1` (never attracted companions). | Set `status = 'EXPIRED'`, hide from feeds/map, switch Activity Chat to `READ_ONLY` (`archived_at = NOW()`). |
| `IN_PROGRESS -> COMPLETED` | Host `POST /complete` OR Job at `end_time` | Currently `IN_PROGRESS`. | Set `status = 'COMPLETED'`, `completed_at = NOW()`, update `user_profiles.hosted_completed_count` & `attended_count` (excluding `NO_SHOW`), schedule `T+2h` feedback prompt, set `archived_at = NOW() + 7 days` for chat wrap-up. |
| `PUBLISHED / FULL / IN_PROGRESS -> CANCELLED` | Host `POST /cancel` OR `MODERATOR` | Mandatory `cancellation_reason`. Host cancelling `< 4h` before start with `joined_count >= 3` (`>= 2` guests) increments `late_cancel_count_30d`. | Set `status = 'CANCELLED'`, `cancelled_at = NOW()`, expire `PENDING` join requests, insert `SYSTEM` message in `conversations`, set chat `READ_ONLY` (`archived_at = NOW() + 24h`), fan-out push/in-app + critical email alerts. |

### 7.3 Architectural Decision: Separate `activity_join_requests` vs `activity_participants`
Confirmed spots (`activity_participants`) and pending approvals (`activity_join_requests`) live in **separate normalized tables**, **not** as statuses inside one table:
1. **Strict Spot Accounting:** `activity_participants` holds strictly seat-consuming members (`role IN ('HOST','PARTICIPANT')`, `status = 'CONFIRMED'`, `COUNT == activities.joined_count`) plus clean `LEFT/REMOVED` history. Keeping unapproved requesters out guarantees aggregate capacity checks (`joined_count <= max_participants`) can never accidentally leak pending requests into confirmed seat counts, participant previews, or chat ACLs.
2. **Duplicate Request Prevention & Auditability:** `activity_join_requests` enforces **`UNIQUE (activity_id, requester_user_id) WHERE status = 'PENDING'`** so rapid double-taps cannot enqueue multiple pending rows, while preserving historical `DECLINED` / `EXPIRED_FULL` / `WITHDRAWN` audit records.
3. **Cohesion With Chat Authorization:** `ConversationMemberGuard` evaluates membership cleanly against active `activity_participants` + `conversation_members` without filtering out pending/rejected request states.

### 7.4 Capacity Concurrency Control & Transaction Boundaries
Preventing double-booking when two Pune users tap `Join plan` on the last remaining spot (`5/6 -> 6/6`):

- **ACID Execution Sequence (PostgreSQL Row-Level Pessimistic Lock):**
  1. `BEGIN TRANSACTION;`
  2. `SELECT id, status, join_rule, joined_count, max_participants, host_user_id, start_time FROM activities WHERE id = $activityId AND deleted_at IS NULL FOR UPDATE;` *(serializes concurrent join/approve/leave writers on this specific activity row only!)*
  3. Validate invariants inside transaction:
     - Not `blocked` (`NOT EXISTS user_blocks` between actor & host).
     - Status is `PUBLISHED` (not `FULL` / `CANCELLED` / `COMPLETED`) and `NOW() < start_time`.
     - Actor has verified email and `<3` concurrent active joins if account age `< 7 days`.
     - Check existing `activity_participants` row (`status = 'CONFIRMED'` -> idempotent `200`; `status = 'REMOVED'` by Host -> reject `403 HOST_REMOVED_PARTICIPANT`; `status = 'LEFT'` -> allow rejoin cleanly via upsert).
  4. **Branch on `join_rule`:**
     - If `'OPEN'`: verify `joined_count < max_participants` (else rollback -> `409 ACTIVITY_FULL`), `UPSERT` `activity_participants (status='CONFIRMED')`, `UPDATE activities SET joined_count = joined_count + 1, status = CASE WHEN joined_count + 1 >= max_participants THEN 'FULL' ELSE 'PUBLISHED' END`, `UPSERT` `conversation_members (membership_status='ACTIVE')`, insert `SYSTEM` `"Joined"` message, increment `user_profiles.lifetime_joins_count`.
     - If `'APPROVAL_REQUIRED'`: insert `activity_join_requests (status='PENDING')`; do **not** touch `joined_count` or `conversation_members`.
  5. `COMMIT;` -> emit decoupled async Notification/System-event job **after commit** so push/Redis stalls never roll back or hold DB locks!

---

## 8. PostgreSQL and PostGIS Design

### 8.1 Coordinate Reference System & Column Types
- **SRID `4326` (`WGS 84`):** Canonical GPS latitude/longitude coordinate system consumed cleanly by `@rnmapbox/maps` GeoJSON and Mapbox Geocoding.
- **Why `GEOGRAPHY(Point, 4326)` vs `GEOMETRY`:**
  - Columns `activities.venue_location` and `neighborhoods.centroid` store **`GEOGRAPHY(Point, 4326)`** so `ST_DWithin` and `ST_Distance` calculate **true spherical meters across earth curvature** directly without UTM zone projection error (`~18.52° N` Pune).
  - Map viewport rectangle clipping casts cleanly to **`::geometry`** inside `ST_Intersects(venue_location::geometry, ST_MakeEnvelope(west, south, east, north, 4326))` (or explicit functional index `(venue_location::geometry)` if high viewport QPS demands), paired with `GIST` indexing.

### 8.2 Core Spatial Query Patterns

```sql
-- 1. Explore / Nearby Radius Query (All params $1..$n strictly bound!)
SELECT a.id, a.title, a.start_time, a.joined_count, a.max_participants,
       n.name AS neighborhood_name,
       ROUND((ST_Distance(a.venue_location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) / 500.0)) * 0.5 AS distance_km_rounded
FROM activities a
JOIN neighborhoods n ON n.id = a.neighborhood_id
WHERE a.deleted_at IS NULL
  AND a.moderation_paused = FALSE
  AND a.status IN ('PUBLISHED', 'FULL')
  AND a.start_time > NOW() - INTERVAL '30 minutes'
  AND ST_DWithin(a.venue_location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $3) -- radius in meters
  AND NOT EXISTS (
    SELECT 1 FROM user_blocks b
    WHERE (b.blocker_id = $4 AND b.blocked_id = a.host_user_id)
       OR (b.blocker_id = a.host_user_id AND b.blocked_id = $4)
  )
ORDER BY a.start_time ASC, a.id ASC
LIMIT 20;

-- 2. EXTROLY Map Viewport Bounding-Box Query ("Search this area", capped <= 200 pins)
SELECT a.id, a.category_id, a.cost_type, a.cost_amount_inr, a.status,
       ST_Y(a.venue_location::geometry) AS venue_lat,
       ST_X(a.venue_location::geometry) AS venue_lng,
       n.name AS neighborhood_name, a.title, a.start_time, a.joined_count, a.max_participants
FROM activities a
JOIN neighborhoods n ON n.id = a.neighborhood_id
WHERE a.deleted_at IS NULL
  AND a.moderation_paused = FALSE
  AND a.status IN ('PUBLISHED', 'FULL')
  AND a.start_time > NOW() - INTERVAL '30 minutes'
  AND a.venue_location::geometry && ST_MakeEnvelope($1, $2, $3, $4, 4326) -- west, south, east, north
  AND NOT EXISTS (
    SELECT 1 FROM user_blocks b
    WHERE (b.blocker_id = $5 AND b.blocked_id = a.host_user_id)
       OR (b.blocker_id = a.host_user_id AND b.blocked_id = $5)
  )
ORDER BY a.start_time ASC
LIMIT 200;
```

*(Note: Adding a functional spatial index `CREATE INDEX idx_activities_venue_geom_gist ON activities USING GIST ((venue_location::geometry));` ensures `&& ST_MakeEnvelope(...)` executes pure Index Scan without casting full table scans!)*

### 8.3 Map Viewport Clustering & Location Privacy Enforcement
- **Client vs Server Clustering:** Mapbox `@rnmapbox/maps` executes 60 FPS native Supercluster clustering on the viewport slice (`<= 200` pins returned as GeoJSON FeatureCollection). If zoomed city-wide where `count > 200`, the backend switches smoothly to PostGIS server-side `ST_SnapToGrid(venue_location::geometry, gridSize)` cluster aggregates returning cluster counts + centroid bounding box so payload stays `< 30 KB` on Indian 4G!
- **Approximate Distance Rounding:** Backend services divide raw PostGIS meters by `500.0`, round (`0.5 km` increments, min `0.5 km` i.e. `"< 500 m"` / `"~1.5 km"`), and **never** return unrounded user-to-user distance deltas.
- **Strict Separation of Venue vs Personal Coordinates:** User coordinates from `"Near me"` map taps or Nearby feed filters pass ephemerally via `GET` query params (`lat`, `lng`), compute the PostGIS radius query in memory, and are **immediately discarded** (never persisted to DB, never logged by Pino, never cached by user ID). Activity `venue_location` exclusively identifies public venues, and `meeting_point_instructions` is stripped from `GET /discovery/*` and unjoined `GET /activities/:id` responses!

---

## 9. Redis Key Design

**Invariant:** PostgreSQL owns all business records. Redis holds ephemeral/TTL state exclusively. Values below assume namespace prefix `extroly:{env}:`.

| Key Pattern | Data Type | Example Value | TTL | Access & Invalidation Pattern | If Redis Fails |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **`otp:verify:{purpose}:{sha256_email}`** | `Hash` | `{ "codeHash": "8f3b...", "attempts": 0, "maxAttempts": 5 }` | `600s` (`10m`) | `HSET` on register/forgot; atomic `HINCRBY attempts 1`; `DEL` on match or `attempts >= 5`. | **Fail closed** (`503 SERVICE_UNAVAILABLE` — never skip OTP verification!). |
| **`otp:cooldown:{purpose}:{sha256_email}`** | `String` | `"1"` | `60s` | `SET NX EX 60` before sending OTP email; rejects burst clicks with remaining TTL (`429`). | Fallback to strict IP rate limiter or fail closed cleanly. |
| **`rl:{scope}:{identifier}`** | `String` / `ZSET` | Sliding count `"4"` | `60s–900s` | Per-IP auth (`10/15m`), OTP (`3/15m`), per-user reports (`5/1h`), per-user connection reqs (`20/24h`), WS msg (`15/10s`). | Auth/OTP fail closed or local LRU limiter; public reads degrade open with alert. |
| **`auth:revoked:jti:{jti}`** | `String` | `"1"` | Remaining JWT exp (`<= 900s`) | Set on Logout, Password Reset, Account Delete, Moderation Suspend/Ban; checked by `JwtAuthGuard` & `WsJwtGuard`. | Check `user_sessions` DB on sensitive writes/WS connect. |
| **`cache:v1:neighborhoods:{city}`** | `String` (JSON) | `[{"id":"...","name":"Baner",...}]` | `3600s` (`1h`) | `GET/SET` read-through cache for `SCR-EXP-03` & `SCR-ONB-03`; `DEL` via admin seed updates. | Query PostgreSQL `neighborhoods` directly. |
| **`cache:v1:taxonomy:v1`** | `String` (JSON) | `{ "categories": [...], "interests": [...] }` | `3600s` (`1h`) | Serves onboarding & Explore category chips without DB joins. | Query PostgreSQL `activity_categories` / `interests`. |
| **`cache:v1:communities:seed:{page}`** | `String` (JSON array) | Public directory rows only (no viewer state); the query caches `limit + 1` rows | `120s` (`2m`) | Cache un-personalized directory pages; merge viewer membership after the read. The `cache:v1:communities:seed:index` Redis set stores page digests for invalidation after member-count changes and seed creation. | Query PostgreSQL directly. |
| **`ws:user_sockets:{userId}`** | `Set` | `{"sock_9xA", "sock_4kP"}` | `180s` (Heartbeat) | Track active connected sockets per user; Socket.IO Redis Adapter uses `socket.io#/*` channels for multi-instance fan-out. | Single-instance local emit works; offline push covers delivery. |
| **`presence:user:{userId}`** `[Phase 2]` | `String` | `"online"` | `45s` | Deferred to Phase 2; refreshed via socket ping inside active 1:1 threads only. | Omit presence indicator silently. |
| **`spontaneous:pune:{slug}:{userId}`** `[Phase 2]` | `String` (JSON) | `{"mood":"coffee","until":"..."}` | User pick (`1h–4h`) | Auto-expires `"I'm Free"` cards; instant `DEL` when user toggles off. | Spontaneous feature unavailable until Redis healthy. |
| **`locshare:session:{sessionId}`** `[Phase 3]` | `Hash` | `{"lat":18.53,"lng":73.89,"audience":[...]}` | User pick (`1h–4h`) | **Phase 3 Only:** Trusted-connection sharing; **Ghost Mode** triggers immediate `DEL` across active keys. | **Fail closed / Hidden** (never fall back to stale coordinates!). |

---

## 10. REST API Conventions

| Convention Area | Mandatory Standard |
| :--- | :--- |
| **Base Path & Versioning** | `/api/v1/*` URI versioning across all controllers. |
| **Resource Naming** | Plural `kebab-case` nouns (`/api/v1/activities`, `/api/v1/connection-requests`, `/api/v1/push-tokens`). State transitions use explicit sub-resource verbs (`POST /activities/:id/join`, `POST /activities/:id/cancel`). |
| **Correlation IDs** | Client sends optional `X-Request-Id` (UUID); backend middleware generates/echoes `X-Request-Id` response header and embeds `requestId` inside every JSON envelope and Pino log entry. |
| **Success Envelope** | `{ "success": true, "data": <object | array>, "meta": { "cursor": "...", "hasMore": false, "requestId": "req_01J..." } }` (`meta` omits `cursor`/`hasMore` on single-entity endpoints). |
| **Error Envelope** | `{ "success": false, "error": { "code": "ERROR_CODE", "message": "Human readable message", "details": [{ "field": "startTime", "message": "..." }], "requestId": "req_01J...", "timestamp": "2026-11-26T16:40:00.000Z" } }`. |
| **Pagination** | **Cursor-based pagination** (`?cursor=<base64url(created_at|score,id)>&limit=20`, clamped `1..50`) on Home, Explore, Messages, Notifications, My Activities, Connections, and Reports so live updates never duplicate/skip rows. |
| **Filtering & Sorting** | Consistent query keys on `Explore`: `q`, `categorySlug`, `dateWindow` (`any|today|tonight|tomorrow|weekend|custom`), `fromDate`, `toDate`, `neighborhoodId`, `radiusKm`, `costType` (`all|free|shared`), `vibe` (comma-sep), `matchInterests` (`bool`), `joinRule` (`all|open`), `sort` (`recommended|soonest|nearest|filling_fast`). |
| **HTTP Status Semantics** | `200 OK` (reads/actions), `201 Created` (new entities), `204 No Content` *(avoided when returning `{ success: true }` envelope — use `200 OK` consistently across JSON REST endpoints!)*, `400 Bad Request` (DTO syntax/validation), `401 Unauthorized` (bad/expired JWT), `403 Forbidden` (ownership/blocked/age/suspended), `404 Not Found` (also returned cleanly for blocked targets to avoid existence leaks!), `409 Conflict` (`ACTIVITY_FULL`, `EMAIL_EXISTS`, `ALREADY_REQUESTED`), `422 Unprocessable Entity` (`AGE_UNDER_18`, `PAST_START_TIME`, `RESIDENTIAL_VENUE_BLOCKED`), `429 Too Many Requests` (`RATE_LIMITED`, includes `Retry-After` header). |
| **Idempotency** | `POST /activities` supports optional `Idempotency-Key` header (stored `5m` in Redis) preventing duplicate event publishing on retries; `POST /conversations/:id/messages` requires UUID `clientMessageId` backed by DB unique index; `PUT /saved/:activityId` / `POST /saved/:activityId` and `/read` endpoints are naturally idempotent. |

---

## 11. Endpoint Specifications

All endpoints below require `Authorization: Bearer <accessToken>` unless explicitly marked `@Public()`. `actorId` always resolves strictly from validated JWT `sub`—never from client request bodies.

### 11.1 Authentication & Account Lifecycle (`AuthModule` + `UsersModule`)

| Method | Path | Purpose | Auth | Authorization | Request DTO Fields | Response Structure | Validation | Errors |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Register account + enforce `18+` DPDP gate + issue Email OTP | `@Public` | Rate-limited IP/email | `fullName`, `email`, `password`, `dob` (`YYYY-MM-DD`), `neighborhoodId`, `acceptedTerms` | `{ userId, emailMasked, verificationRequired: true, resendCooldownSec: 60 }` | Name `2–40`, email valid, pass `>=8`, age `>=18` calc in IST, `acceptedTerms === true` | `400`, `409 EMAIL_EXISTS`, `422 AGE_UNDER_18`, `429` |
| `POST` | `/api/v1/auth/verify-otp` | Verify 6-digit email OTP & activate session | `@Public` | Email + 5-attempt cap | `email`, `otp` (`6` digits), `deviceName?`, `platform` | `{ accessToken, refreshToken, expiresIn, user, nextRoute }` | Exact `^\d{6}$`, email normalized | `400 OTP_INVALID`, `410 OTP_EXPIRED`, `429 OTP_LOCKED` |
| `POST` | `/api/v1/auth/resend-otp` | Reissue email verification / recovery OTP | `@Public` | `60s` Redis cooldown | `email`, `purpose` (`VERIFY_EMAIL \| RESET_PASSWORD`) | `{ sent: true, cooldownSec: 60 }` (generic on `RESET_PASSWORD`) | Valid email & enum | `429 COOLDOWN_ACTIVE`, `503` |
| `POST` | `/api/v1/auth/login` | Authenticate email + password & issue token pair | `@Public` | IP/email rate limit; checks active status | `email`, `password`, `deviceName?`, `platform` | `{ accessToken, refreshToken, expiresIn, user, onboardingCompleted }` | Email valid, password non-empty | `401 INVALID_CREDENTIALS`, `403 EMAIL_UNVERIFIED / ACCOUNT_SUSPENDED`, `429` |
| `POST` | `/api/v1/auth/refresh` | Rotate refresh token & detect reuse theft | `@Public` | Valid unrevoked `refreshToken` | `refreshToken` | `{ accessToken, refreshToken, expiresIn }` | Non-empty string | `401 TOKEN_INVALID / TOKEN_REUSE_DETECTED` |
| `POST` | `/api/v1/auth/logout` | Revoke current refresh family, JTI & push token | JWT | Any authenticated user | `refreshToken`, `pushToken?` | `{ loggedOut: true }` | Valid UUID/token formats | `401` |
| `POST` | `/api/v1/auth/forgot-password` | Initiate 6-digit password reset OTP (no email enum leak) | `@Public` | Strict IP/email throttle | `email` | `{ message: "If matching account exists, code sent", cooldownSec: 60 }` | Valid email | `400`, `429` |
| `POST` | `/api/v1/auth/reset-password` | Verify recovery OTP, update password & revoke ALL sessions | `@Public` | Valid reset OTP | `email`, `otp`, `newPassword` | `{ passwordUpdated: true }` | Pass `>=8`, `^\d{6}$` | `400 OTP_INVALID`, `410 OTP_EXPIRED`, `429` |
| `POST` | `/api/v1/auth/change-password` | Authenticated password rotation (revokes other sessions) | JWT | Verified `me` | `currentPassword`, `newPassword` | `{ updated: true }` | `newPassword !== currentPassword`, `>=8` | `401 WRONG_PASSWORD`, `400` |
| `GET` | `/api/v1/auth/me` | Splash session bootstrap & onboarding/standing flags | JWT | Any authenticated user | — | `{ id, email, role, status, emailVerified, onboardingCompleted, neighborhoodId, lifetimeJoinsCount }` | — | `401`, `403 SUSPENDED` |
| `DELETE` | `/api/v1/users/me` | Self-serve DPDP erasure (soft-delete + 14d hard purge) | JWT | Verified `me` (`password` confirm; banned accounts must contact support) | `password`, `reason?` | `{ scheduledPurgeAt, cancelledHostedCount }` | `password` non-empty, `reason <= 240` (reason is not retained) | `401 WRONG_PASSWORD`, `403 ACCOUNT_BANNED` |

*(Session management note: `POST /auth/logout` revokes active session cleanly and `reset-password` revokes all active sessions; listing individual device sessions UI is `[Phase 2]` per PRD 14.2.)*

---

### 11.2 Profiles, Interests, Locations & Media (`ProfilesModule`, `InterestsModule`, `LocationModule`, `MediaModule`)

| Method | Path | Purpose | Auth | Authorization | Request DTO Fields | Response Structure | Validation | Errors |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/profiles/me` | Full own profile + progressive completion % | JWT | Self | — | Full Profile DTO (`email`, `profileCompletionPct`, `interests`, `preferences`, `stats`) | — | `401` |
| `PATCH` | `/api/v1/profiles/me` | Update basics, avatar, bio, neighborhood, radius, visibility | JWT | Self (`avatarAssetId` owned by `me`) | `displayName?`, `bio?`, `avatarAssetId?`, `neighborhoodId?`, `discoveryRadiusKm?`, `profileVisibility?` | Updated Own Profile DTO | `displayName 2–40`, `bio <= 180`, `radius IN (2,5,10,20)` | `400`, `403 ASSET_NOT_OWNED`, `404` |
| `PATCH` | `/api/v1/profiles/me/preferences` | Update optional social group size, comfort & availability prefs | JWT | Self | `preferredGroupSize?`, `comfortTags?[]`, `availabilitySlots?[]` | `{ preferredGroupSize, comfortTags, availabilitySlots, profileCompletionPct }` | Strict enum array allowlists | `400` |
| `PUT` | `/api/v1/profiles/me/interests` | Replace selected interests (Step 2 setup & Edit) | JWT | Self | `interestIds[]` | `{ interests: [...] }` | `length >= 3 && <= 10`, valid active IDs | `400 MIN_INTERESTS_3` |
| `POST` | `/api/v1/profiles/me/complete` | Finalize 4-step Onboarding once requirements met | JWT | Self | — | `{ onboardingCompleted: true, completedAt }` | Must already have `>= 3` interests & valid `neighborhoodId` | `422 ONBOARDING_REQUIREMENTS_UNMET` |
| `GET` | `/api/v1/profiles/:userId` | Public member card (`SCR-PPL-01`); respects blocks & privacy | JWT | Active user (`not blocked`) | — | Public Profile (`id, displayName, bio, avatarUrl, emailVerified, neighborhood, interests, sharedInterestIds, mutualActivitiesCount, mutualActivities[<=5], sharedCommunities[<=10], stats, connectionState: NONE\|PENDING_SENT\|PENDING_RECEIVED\|CONNECTED, connectionRequestId?, isLimited`); limited profile returns only initials/name and no neighborhood/avatar | Valid UUID; **strips email, DOB, GPS** | `404 PROFILE_UNAVAILABLE` (blocks & deletions return identical `404`!) |
| `GET` | `/api/v1/interests` | Master active interests taxonomy (cached in Redis) | JWT | Any authenticated user | — | `InterestDto[]` (`id, slug, name, iconName`) | — | `401` |
| `GET` | `/api/v1/locations/neighborhoods` | Pune canonical neighborhoods (`SCR-EXP-03` / `SCR-ONB-03`) | `@Public` | Open for Sign-Up form | `?city=pune` | `NeighborhoodDto[]` (`id, name, zone, centroidLat, centroidLng`) | Allowed `city = pune` | `400` |
| `POST` | `/api/v1/locations/resolve-neighborhood` | Map ephemeral foreground GPS -> nearest Pune neighborhood | JWT | Any authenticated user | `lat`, `lng` | `{ neighborhood, roundedDistanceKm }` | Lat/Lng in India/Pune box (`lat 18..19, lng 73..74.5`) **never logged/saved** | `422 OUTSIDE_LAUNCH_CITY` |
| `POST` | `/api/v1/media/presign` | Issue `120s` Cloudflare R2 `PUT` URL & `PENDING` asset row | JWT | Verified active user; rate-limited | `purpose` (`AVATAR \| ACTIVITY_COVER`), `mimeType`, `byteSize` | `{ assetId, uploadUrl, publicUrl, expiresAt }` | `mime IN (jpeg,png,webp)`, `byteSize <= 5MB` | `400`, `429` |
| `POST` | `/api/v1/media/confirm` | Verify uploaded magic bytes & EXIF strip before marking `ACTIVE` | JWT | Asset owner (`owner_user_id === me`) | `assetId`, `width?`, `height?` | `{ assetId, publicUrl, status: 'ACTIVE' }` | R2 `HeadObject` passes MIME/size; EXIF verified clean | `400 INVALID_IMAGE`, `403`, `404` |

---

### 11.3 Activities, Participation & Lifecycle (`ActivitiesModule`)

| Method | Path | Purpose | Auth | Authorization | Request DTO Fields | Response Structure | Validation | Errors |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/activities` | Create draft or publish new activity (`+` atomic Group Chat) | JWT | Verified email + `< 1` active if `<7d` acct + no hosting restriction | `status` (`DRAFT \| PUBLISHED`), `title`, `categoryId`, `description`, `joinRule`, `startTime`, `endTime?`, `neighborhoodId`, `venueName`, `venueAddress`, `lat`, `lng`, `meetingPointInstructions?`, `isPublicVenueConfirmed`, `maxParticipants`, `skillLevel`, `costType`, `costAmountInr?`, `costNote?`, `vibeTags?[]`, `guidelines?`, `coverAssetId?`, `communityId?` | Full Activity DTO (`joinedCount: 1`, `conversationId`) | Time `>= +30m` & `<= +60d`, `cap 2–30` (`50` if seed admin), residential block keyword filter, `isPublicVenueConfirmed === true` | `400`, `403 HOSTING_LIMIT_EXCEEDED`, `422 RESIDENTIAL_VENUE_DETECTED` |
| `GET` | `/api/v1/activities/me` | Tabbed `My Activities` (`SCR-PRO-02`) | JWT | Self | `?tab=upcoming\|created\|past&cursor&limit` | Cursor list of Activity Summary DTOs (includes `pendingRequestCount` for Host) | Strict enum `tab` | `400` |
| `GET` | `/api/v1/activities/:id` | Full Activity Detail (`SCR-ACT-01`) with 9-state viewer context | JWT | Active user (`not blocked`, not moderated hidden) | — | Activity Detail DTO (`viewerStatus`, `pendingRequest`, `conversationId?`, **`meetingPointInstructions` strictly NULL unless Host or `CONFIRMED`**) | Valid UUID | `404 ACTIVITY_UNAVAILABLE` |
| `PATCH` | `/api/v1/activities/:id` | Edit details, increase/adjust spots (`>= joinedCount`), schedule/venue | JWT | `HostOwnershipGuard` (`host_user_id === me`) | Partial `CreateActivityDto` + `confirmNotifyParticipants?: boolean` | Updated Activity DTO | Cannot reduce `maxParticipants < joinedCount`; changing time/venue when `joinedCount > 1` requires `confirmNotifyParticipants: true` | `403`, `409 CONFIRM_IMPACT_REQUIRED`, `422` |
| `POST` | `/api/v1/activities/:id/cancel` | Cancel upcoming/active plan + notify all attendees & archive chat | JWT | `HostOwnershipGuard` | `reason` (`WEATHER\|EMERGENCY\|VENUE_UNAVAILABLE\|LOW_TURNOUT`), `note?` | `{ status: 'CANCELLED', cancelledAt }` | Mandatory enum reason; triggers `<4h` reliability flag if `joined >= 3` | `403`, `409 ALREADY_ENDED` |
| `DELETE` | `/api/v1/activities/:id` | Delete **unpublished `DRAFT` only** (`PUBLISHED` must use `/cancel`) | JWT | `HostOwnershipGuard` | — | `{ deleted: true }` | `status === 'DRAFT'` | `409 MUST_CANCEL_PUBLISHED` |
| `POST` | `/api/v1/activities/:id/join` | Join Open plan atomically OR submit Approval Request | JWT | Verified, non-host, not blocked, `not HOST_REMOVED`, `<7d` acct `<= 3` active joins | `introNote?` (`<= 140` chars for approval) | `{ outcome: 'JOINED'\|'REQUEST_PENDING', spotsLeft, conversationId?, lifetimeJoinsCount }` | `introNote <= 140` | `403 BLOCKED / REMOVED`, `409 ACTIVITY_FULL / ALREADY_JOINED / PENDING_EXISTS` |
| `DELETE` | `/api/v1/activities/:id/requests/me` | Withdraw caller's own `PENDING` join request | JWT | Requester (`me`) | — | `{ withdrawn: true }` | Active `PENDING` request must exist | `404` |
| `DELETE` | `/api/v1/activities/:id/leave` | Leave confirmed spot (`role !== HOST`), free seat & revoke chat access | JWT | Confirmed participant (`me`) before `startTime` | `reason?` | `{ left: true, isLateCancel }` | Cannot leave if Host (`must /cancel`), must be `CONFIRMED` | `400 HOST_CANNOT_LEAVE`, `409 ALREADY_STARTED` |
| `GET` | `/api/v1/activities/:id/participants` | Confirmed participant list + Host-only pending requests queue (`SCR-ACT-02`) | JWT | Authenticated user (blocked users filtered quietly; pending visible **only** to Host) | — | `{ confirmed: ParticipantDto[], pendingRequests?: JoinRequestDto[] }` | Valid UUID | `404` |
| `POST` | `/api/v1/activities/:id/requests/:requestId/approve` | Host approves pending request (atomic spot lock + add to Activity Chat) | JWT | `HostOwnershipGuard` | — | `{ approved: true, joinedCount, status }` | Request must be `PENDING`; atomically verifies `joinedCount < maxParticipants` | `403`, `404`, `409 ACTIVITY_FULL` |
| `POST` | `/api/v1/activities/:id/requests/:requestId/reject` | Host declines pending request politely | JWT | `HostOwnershipGuard` | — | `{ rejected: true }` | Request `PENDING` | `403`, `404` |
| `DELETE` | `/api/v1/activities/:id/participants/:userId` | Host removes participant (`reason` mandatory) & revokes chat access | JWT | `HostOwnershipGuard` (`target !== host`) | `reason` (`DISRUPTIVE\|UNRESPONSIVE\|DUPLICATE\|OTHER`) | `{ removed: true, joinedCount }` | Valid reason enum | `400`, `403`, `404` |
| `POST` | `/api/v1/activities/:id/complete` | Host marks activity `COMPLETED` early + optional silent attendance marks | JWT | `HostOwnershipGuard` (`now >= startTime`) | `attendance?: [{ userId, status: 'ATTENDED'\|'NO_SHOW' }]` | `{ status: 'COMPLETED', completedAt }` | `now >= startTime`; only valid confirmed participant IDs | `409 TOO_EARLY_TO_COMPLETE` |
| `POST` | `/api/v1/activities/:id/feedback` | Participant private post-activity quality survey (`SCR-ACT-04`) | JWT | Confirmed attendee after completion | `didHappen`, `matchedDescription?`, `groupWelcoming?`, `privateComment?`, `safetyFlagged?` | `{ submitted: true }` | `comment <= 250`, one per participant (`UNIQUE`) | `403 NOT_ATTENDEE`, `409 ALREADY_SUBMITTED` |

*(Note: Prompt 05 also mentions `"List activities"` — covered seamlessly by `GET /discovery/home`, `GET /discovery/explore`, `GET /activities/me`, and `GET /communities/:id/activities` without redundant duplicate `/activities` list routes!)*

---

### 11.4 Discovery, Maps & Saved Bookmarks (`DiscoveryModule`)

| Method | Path | Purpose | Auth | Authorization | Request DTO / Query Params | Response Structure | Validation | Errors |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/discovery/home` | Rule-based personalized Home (`Today`, `Recommended`, `Nearby`, `Trending`, `Seed Communities`) | JWT | Active user (`blocks` & paused hidden) | `?neighborhoodId&lat&lng` (optional foreground coords never stored) | `{ categories, todayPlans, recommendedPlans, nearbyPlans, trendingPlans, seedCommunities, unreadNotificationsCount }` | Optional lat/lng valid bounds | `400` |
| `GET` | `/api/v1/discovery/explore` | Full keyword search, filters, sorting & cursor pagination (`SCR-EXP-01`) | JWT | Active user (`blocks` hidden) | `?q&categorySlug&dateWindow&fromDate&toDate&neighborhoodId&radiusKm&costType&vibe&matchInterests&joinRule&sort&lat&lng&cursor&limit` | Cursor list of `ExploreActivitySummaryDto` (`roundedDistanceKm`, `isSaved`, `isFull`) | `limit <= 50`, `q <= 80`, valid enum sort/filters | `400` |
| `GET` | `/api/v1/discovery/map` | Viewport bounding-box pins & zoom clusters (`SCR-EXP-02`) (`Search this area`) | JWT | Active user (`blocks` hidden) | `?north&south&east&west&zoom&q&categorySlug&neighborhoodId&dateWindow&fromDate&toDate&costType&vibe&matchInterests&joinRule` | `{ mode: 'PINS'\|'CLUSTERS', items: MapPinDto[]\|ClusterDto[], totalInBounds }` (capped `<= 200`, **never exposes user coords**) | `north > south`, `east > west`, max bbox span guard (`<= 2°`) | `400 BBOX_INVALID` |
| `GET` | `/api/v1/discovery/map/:activityId/preview` | Pin tap bottom sheet DTO (`MapPreviewCard`) | JWT | Active user (`not blocked`) | `?lat&lng` | `{ id, title, category, venueName, neighborhoodName, startTime, costLabel, joinedCount, maxParticipants, hostFirstName, roundedDistanceKm, coverUrl, viewerStatus, isSaved }` *(NO `meetingPointInstructions`)* | Valid UUID | `404` |
| `POST` | `/api/v1/saved/:activityId` | Bookmark activity (`SCR-SAV-01`) | JWT | Active user (`not blocked` from host) | — | `{ saved: true }` (idempotent `200`) | Visible, non-paused activity exists | `404 ACTIVITY_UNAVAILABLE` |
| `DELETE` | `/api/v1/saved/:activityId` | Remove bookmark | JWT | Self | — | `{ saved: false }` (idempotent `200`) | Valid UUID | `401` |
| `GET` | `/api/v1/saved` | List user's bookmarked plans, active upcoming first then ended plans | JWT | Self (`blocks` and paused plans hidden) | `?cursor&limit` | Cursor list of Saved Activity DTOs (`isSaved: true`, `viewerStatus`, `status`, `isFeedbackEligible`, `savedAt`) | `limit <= 50` | `401`, `400 INVALID_CURSOR` |

---

### 11.5 Connections (`ConnectionsModule`)

| Method | Path | Purpose | Auth | Authorization | Request DTO / Query Params | Response Structure | Validation | Errors |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/connections/requests` | Send Connection request (requires shared activity or community!) | JWT | Verified user (`not blocked`, not already connected, no active `cooldown_until`) | `recipientUserId`, `sourceActivityId?`, `sourceCommunityId?`, `introNote?` | `{ requestId, status: 'PENDING' }` | Either `sourceActivityId` or `sourceCommunityId` shared by both; `note <= 140`; rate-limit `20/24h` | `400`, `403 NO_SHARED_CONTEXT / BLOCKED`, `409 ALREADY_EXISTS`, `429` |
| `GET` | `/api/v1/connections/requests` | List `received` or `sent` pending requests (`SCR-PPL-02`) | JWT | Self; excludes either-direction blocks | `?direction=received\|sent&cursor&limit` | Cursor list with requester + recipient summaries, source activity/community IDs, `introNote`, `contextCaption` (`Met at <Plan>` / `Met in <Community>`), and `createdAt` | Valid enum `direction`; `limit <= 50` | `400` |
| `DELETE` | `/api/v1/connections/requests/:requestId` | Withdraw own outgoing request | JWT | `requester_id === me` | — | `{ withdrawn: true }` | Request `PENDING` | `403`, `404` |
| `POST` | `/api/v1/connections/requests/:requestId/accept` | Accept request -> atomic `user_connections` insert + optional notification | JWT | `recipient_id === me` (`not blocked`) | — | `{ connected: true, userAId, userBId }` | Request `PENDING` | `403`, `404` |
| `POST` | `/api/v1/connections/requests/:requestId/decline` | Politely decline request & set silent `30d` cooldown (`no negative sender alert`) | JWT | `recipient_id === me` | — | `{ declined: true }` | Request `PENDING` | `403`, `404` |
| `GET` | `/api/v1/connections` | List accepted mutual connections (`SCR-PPL-02`, `SCR-MSG-03`) | JWT | Self; excludes either-direction blocks | `?q&cursor&limit` | Cursor list of `ConnectionDto` (`userId, displayName, avatarUrl, neighborhood, mutualPlansCount, latestSharedPlanTitle`) | `q <= 60`; `limit <= 50` | `400` |
| `DELETE` | `/api/v1/connections/:connectionUserId` | Remove connection silently & lock `DIRECT` chat | JWT | Participant in `user_connections` | — | `{ removed: true }` | Connection exists | `404` |

*(MVP Scope Compliance: Prompt lists `"Discover people"`. Per PRD §14.8 & §20, standalone People Search / directory `GET /api/v1/people/discover` is **DEFERRED to `[Phase 2]`**; in MVP users find peers via `GET /activities/:id/participants` and `GET /communities/:id/members`.)*

---

### 11.6 Messaging (`MessagingModule`)

| Method | Path | Purpose | Auth | Authorization | Request DTO / Query Params | Response Structure | Validation | Errors |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/conversations/direct` | Get or create 1:1 thread cleanly | JWT | Mutual Connection exists (`user_connections`) & not blocked | `targetUserId` | `{ conversationId, type: 'DIRECT', status: 'ACTIVE' }` | Valid UUID `!== me` | `403 NOT_CONNECTED / BLOCKED_USER` |
| `GET` | `/api/v1/conversations` | Unified `Inbox` (`SCR-MSG-01`) with unread counts & latest snippets | JWT | Active `conversation_members`; blocked direct threads excluded | `?filter=all\|activity_group\|direct&q&cursor&limit` | `{ items: ConversationSummaryDto[], cursor, hasMore }` (`unreadCount`, `isMuted`, `mutedUntil`, `lastMessage`, `activityMeta`, `peerUser`) | `limit <= 50`; valid filter/cursor | `400` |
| `GET` | `/api/v1/conversations/:id` | One conversation summary for opening/deep-linking `SCR-MSG-02` | JWT | Active member; blocked direct threads excluded | — | `ConversationSummaryDto` | UUID; current membership | `404` |
| `GET` | `/api/v1/conversations/:id/messages` | Paginated history + `?afterMessageId=<msgId>` WS reconnect catch-up (masks blocked senders in group chats) | JWT | `ConversationMemberGuard` (active member; read-only/locked history permitted; revoked if `REMOVED`) | `?cursor&afterMessageId&limit` | `{ items: MessageDto[], cursor, hasMore }` (`id, kind, sender, body, createdAt, isHiddenBlockedUser`) | `limit <= 50`; cursor and `afterMessageId` are mutually exclusive | `403 NOT_MEMBER`, `404`, `400 INVALID_CURSOR` |
| `POST` | `/api/v1/conversations/:id/messages` | REST fallback send & offline retry using shared `MessagingService` | JWT | `ConversationMemberGuard` (`ACTIVE`, conversation `ACTIVE`, direct not blocked/without connection) | `body`, `clientMessageId` (UUID) | `MessageDto` plus `idempotent`; duplicate returns existing message with `200` and no second unread increment | `trim(body) 1–1000` chars plain text (HTML/control stripped), valid UUID | `400`, `403 CHAT_ARCHIVED / BLOCKED_USER / NOT_CONNECTED` |
| `POST` | `/api/v1/conversations/:id/read` | Reset `unread_count = 0` & advance `last_read_message_id` | JWT | Active conversation member | `lastReadMessageId` | `{ unreadCount: 0, lastReadAt }` | Valid UUID inside conversation | `403`, `404` |
| `PATCH` | `/api/v1/conversations/:id/mute` | Mute/unmute push pings (`8h \| 1w \| forever \| unmute`) | JWT | Active conversation member | `duration` (`8H\|1W\|FOREVER\|UNMUTE`) | `{ mutedUntil }` | Strict enum `duration` | `403`, `404` |

Conversation and message cursors retain PostgreSQL's six-digit fractional timestamp precision so pages remain stable when rows share a millisecond. `afterMessageId` returns strictly newer messages in chronological order. Group history masks both the body and sender details when the viewer has blocked the sender; a blocked direct conversation is unavailable.

---

### 11.7 Curated Communities (`CommunitiesModule`)

| Method | Path | Purpose | Auth | Authorization | Request DTO / Query Params | Response Structure | Validation | Errors |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/communities` | Discover Pune seed communities (`SCR-COM-01`, `mine` toggle) | JWT | Authenticated user | `?q&categorySlug&neighborhoodId&mine=true|false&cursor&limit` | Cursor list of `CommunitySummaryDto` (`isJoined`, `memberCount`); `mine=true` is queried uncached | `limit <= 50`, `q <= 80` | `400` |
| `GET` | `/api/v1/communities/:id` | Community landing details, rules, admin summary (`SCR-COM-02`) | JWT | Active user (`status = ACTIVE`) | — | `CommunityDetailDto` (`category`, `neighborhood`, `rulesText`, `memberCount`, `adminSummary`, `isJoined`, `notifyNewActivities`, `viewerRole`) | Valid UUID; paused/archived communities are hidden | `404` |
| `GET` | `/api/v1/communities/:id/activities` | Upcoming linked activities in this community | JWT | Active user (`blocks` filtered) | `?cursor&limit` | Cursor list of `ExploreActivitySummaryDto` | Valid UUID | `404` |
| `GET` | `/api/v1/communities/:id/members` | Community member directory (`Admin` first, bidirectional blocks excluded) | JWT | Authenticated user | `?cursor&limit` | Cursor list of `CommunityMemberDto` (`userId, displayName, avatarUrl, neighborhood, role, joinedAt, isViewer`) | Valid UUID; `limit <= 50` | `400`, `404` |
| `POST` | `/api/v1/communities/:id/join` | Instant join open MVP seed community | JWT | Verified user | — | `{ joined: true, memberCount }` (atomic counter increment, idempotent) | `join_policy === OPEN` | `403 EMAIL_UNVERIFIED`, `404`, `409 COMMUNITY_CLOSED` |
| `DELETE` | `/api/v1/communities/:id/leave` | Leave community (updates counter atomically) | JWT | Member (`role !== sole ADMIN`) | — | `{ joined: false, memberCount }` | Cannot orphan community without admin | `409 SOLE_ADMIN` |
| `DELETE` | `/api/v1/communities/:id/members/:userId` | Community Admin removes disruptive member | JWT | `CommunityAdminGuard` (`community_members.role = ADMIN` or Ops `MODERATOR/ADMIN`) | — | `{ removed: true }` | Target not self; last community admin is preserved | `400`, `403`, `404`, `409 SOLE_ADMIN` |

*(MVP Scope Compliance: Prompt Section 9 lists `"Create community"` & `"Approve requests"`. Per PRD §14.10 & APP_FLOW §14, MVP curates seed Pune communities via `POST /api/v1/admin/communities`; self-serve user `POST /communities` and `POST /communities/:id/requests/:reqId/approve` belong strictly to `[Phase 2]`.)*

---

### 11.8 Notifications & Push Devices (`NotificationsModule`)

| Method | Path | Purpose | Auth | Authorization | Request DTO / Query Params | Response Structure | Validation | Errors |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/notifications` | Cursor-paginated Notification Centre (`SCR-NOT-01`) | JWT | Self (`recipient_user_id === me`) | `?category=all\|activities\|requests\|communities&cursor&limit` | `{ items: Array<NotificationDto & { actorName: string | null }>, unreadCount, cursor, hasMore }` | Valid enum `category` | `400` |
| `POST` | `/api/v1/notifications/:id/read` | Mark single notification read | JWT | Owner (`recipient_user_id === me`) | — | `{ readAt }` (idempotent) | Valid UUID | `404` |
| `POST` | `/api/v1/notifications/read-all` | Mark all notifications read | JWT | Self | `?category?` | `{ updatedCount }` | Optional enum `category` | `400` |
| `GET` | `/api/v1/notifications/preferences` | Fetch notification channel & quiet-hours settings (`SCR-SET-02`) | JWT | Self | — | `NotificationPreferencesDto` | — | `401` |
| `PATCH` | `/api/v1/notifications/preferences` | Update notification preferences (`optimistic UI switch`) | JWT | Self | Boolean toggles (`pushReminders`, `pushJoinUpdates`, etc.), `quietHoursEnabled?` | Updated `NotificationPreferencesDto` | Strict booleans | `400` |
| `POST` | `/api/v1/notifications/device-tokens` | Register or refresh active Expo/FCM/APNs push token | JWT | Self (re-claims token if device changed account!) | `token`, `platform` (`IOS\|ANDROID`) | `{ registered: true }` | Non-empty `token <= 255`, valid platform | `400` |
| `DELETE` | `/api/v1/notifications/device-tokens/:token` | Unregister device push token cleanly | JWT | Owner (`user_id === me`) | — | `{ unregistered: true }` | Non-empty param | `404` |

---

### 11.9 Safety, Reporting & Lean MVP Moderation (`SafetyModule` + `ModerationModule`)

| Method | Path | Purpose | Auth | Authorization | Request DTO / Query Params | Response Structure | Validation | Errors |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/safety/reports` | Submit unified report (User/Activity/Message/Community) + snapshot + optional block | JWT | Verified user (`target exists`, rate-limit `5/1h`) | `targetType`, `targetId`, `reason`, `details?` (`<= 500`), `alsoBlockUser?` (`bool`) | `{ reportId, status: 'SUBMITTED', severityTier, autoBlocked, autoHiddenForReporter, autoPaused, message }` | Target not `me`; unique per `(reporter, target)` | `400`, `404`, `409 ALREADY_REPORTED`, `429` |
| `GET` | `/api/v1/safety/reports/me` | View reporter's submitted moderation statuses (`SCR-SAF-06`) | JWT | Self | `?cursor&limit` | `{ items: MyReportStatusDto[], nextCursor, hasMore }` without evidence or other reporters | `limit <= 50` | `401` |
| `POST` | `/api/v1/safety/blocks` | Immediately block user (`deletes connections, hides feeds/profiles, locks DMs`) | JWT | Authenticated user (`target !== me`) | `blockedUserId` | `{ blocked: true, blockedUserId, createdAt }` (idempotent) | Valid active target UUID | `400 SELF_BLOCK`, `404` |
| `DELETE` | `/api/v1/safety/blocks/:userId` | Unblock user (`does NOT auto-restore severed Connections`) | JWT | Blocker (`blocker_id === me`) | — | `{ unblocked: true, userId }` | Valid UUID | `404` |
| `GET` | `/api/v1/safety/blocks` | List blocked accounts (`SCR-SAF-04`) | JWT | Self | `?cursor&limit` | `{ userId, displayName, avatarInitials, blockedAt }[]` | `limit <= 50` | `401` |
| `GET` | `/api/v1/moderation/reports` | *(Ops MVP Triage)* Prioritized P0 -> P1 -> P2 moderation queue | JWT | `RolesGuard(MODERATOR, ADMIN)` | `?status&tier&cursor&limit` | `{ items: ReportDto[] (includes evidenceSnapshot), nextCursor, hasMore }` | Valid enums | `403` |
| `POST` | `/api/v1/moderation/reports/:id/resolve` | *(Ops MVP Triage)* Resolve report & log immutable moderation enforcement action | JWT | `RolesGuard(MODERATOR, ADMIN)` | `decision` (`WARNING\|HIDE_ACTIVITY\|CANCEL_ACTIVITY\|SUSPEND_USER\|BAN_USER\|DISMISS`), `reason`, `resolutionNoteForReporter`, `suspensionHours?` | `{ reportStatus, actionId }` | Mandatory `reason`, sets user/activity flags + revokes tokens atomically | `403`, `404` |
| `POST` | `/api/v1/admin/communities` | *(Ops Seed Tooling)* Create vetted Pune seed community & assign initial admin | JWT | `RolesGuard(ADMIN)` | `name, slug, categoryId, neighborhoodId?, coverAssetId?, description, rulesText, adminUserId` | `CommunityDetailDto`; atomically creates community, initial ADMIN membership and immutable `admin_audit_logs` row | Slug `^[a-z0-9-]+$`, name `3—80`, rules `20—1000`; unique slug | `403`, `404`, `409 ALREADY_EXISTS` |

---

## 12. Request and Response Examples

### Example 1: `POST /api/v1/auth/register` — Age Gate Failure (`422`) vs Valid (`201`)

```json
// Request
{
  "fullName": "Rohan Joshi",
  "email": "rohan.joshi@example.in",
  "password": "StrongPassword!26",
  "dob": "2010-05-14",
  "neighborhoodId": "9f2a10c4-4d83-4c1b-91e7-72f05f110002",
  "acceptedTerms": true
}

// Error Response (422 Unprocessable Entity — Zero Profile Stored)
{
  "success": false,
  "error": {
    "code": "AGE_UNDER_18",
    "message": "Extroly is available to members aged 18 and above under India's data protection guidelines.",
    "details": [{ "field": "dob", "message": "Minimum age requirement is 18 years." }],
    "requestId": "req_01JXYZ8A23K9",
    "timestamp": "2026-11-26T16:42:10.120Z"
  }
}
```

### Example 2: `GET /api/v1/discovery/map` — Viewport Pins (Exact Gate Omitted)

```json
// Response 200 OK
{
  "success": true,
  "data": {
    "mode": "PINS",
    "totalInBounds": 2,
    "items": [
      {
        "activityId": "c17e9040-1b2a-49de-b52c-100000000101",
        "title": "Sunrise Breathwork",
        "categorySlug": "wellness",
        "categoryIcon": "self_improvement",
        "neighborhoodName": "Koregaon Park",
        "venueName": "Osho Teerth Park",
        "venueLat": 18.5362,
        "venueLng": 73.8940,
        "startTime": "2026-11-28T01:00:00.000Z",
        "costLabel": "Free",
        "joinedCount": 6,
        "maxParticipants": 10,
        "spotsLeft": 4,
        "status": "PUBLISHED",
        "pinBadge": "Free · KP"
      }
    ]
  },
  "meta": {
    "requestId": "req_01JXYZ9B88M1"
  }
}
```

### Example 3: `POST /api/v1/activities/:id/join` — Atomic Success (`201`) vs Concurrent Full (`409`)

```json
// Success Response (201 Created)
{
  "success": true,
  "data": {
    "outcome": "JOINED",
    "joinedCount": 6,
    "maxParticipants": 6,
    "activityStatus": "FULL",
    "conversationId": "d80291aa-549c-4e0e-a7fa-999111222333",
    "meetingPointUnlocked": true,
    "meetingPointInstructions": "Wait outside Osho Teerth Park Bamboo Gate beside Lane 2 parking — I am in a blue cap.",
    "lifetimeJoinsCount": 2
  },
  "meta": { "requestId": "req_01JXYZAC11P4" }
}

// Concurrent Last-Spot Race Conflict Response (409 Conflict)
{
  "success": false,
  "error": {
    "code": "ACTIVITY_FULL",
    "message": "That last spot was just claimed by another member. Browse similar Pune plans instead!",
    "details": [],
    "requestId": "req_01JXYZAC12P5",
    "timestamp": "2026-11-26T16:45:02.410Z"
  }
}
```

### Example 4: `POST /api/v1/safety/reports` — Unified Report Submission

```json
// Request
{
  "targetType": "ACTIVITY",
  "targetId": "c17e9040-1b2a-49de-b52c-100000000999",
  "reason": "PRIVATE_RESIDENCE",
  "details": "Listing asks attendees to come inside a private apartment flat in Wakad.",
  "alsoBlockUser": true
}

// Response (201 Created)
{
  "success": true,
  "data": {
    "reportId": "f40812cc-7731-4189-801c-888222111444",
    "status": "SUBMITTED",
    "autoHiddenForReporter": true,
    "autoBlocked": true,
    "autoPaused": false,
    "message": "Your report was submitted for review."
  },
  "meta": { "requestId": "req_01JXYZBD77Q2" }
}
```

---

## 13. WebSocket Events (`Socket.IO /realtime`)

### 13.1 Scope & Transport Evaluation
Per [PRD Section 14.9](../product/PRD.md#149-module-i--messaging) and [TRD Section 11](TRD.md#11-real-time-architecture-socketio), Socket.IO powers **only active chat coordination rooms**:

| Candidate Event Domain | Decision for MVP | Architectural Rationale |
| :--- | :---: | :--- |
| **Conversation & Message Events** | **Active (`MVP`)** | Essential low-latency coordination (`message:send`, `message:new`, `message:ack`, `message:error`, `conversation:join`, `conversation:leave`, `conversation:system_event`). |
| **Read Sync (`Mark Read`)** | **Self-Unread Reset Only** | Individual peer `"Seen by Priya"` ticks are intentionally excluded (`PRD §14.9`). Client sends `conversation:read` (or `POST /conversations/:id/read`) solely to zero own unread counters across tabs cleanly. |
| **Typing Indicators** | **Optional Volatile (`Phase 1.5/MVP`)** | Lightweight ephemeral `typing:start` / `typing:stop` via `socket.to(conv).volatile.emit` (zero Redis/DB writes; throttled `1/2s`); omit if simplifying MVP UI. |
| **Activity & Join-Request Updates** | **REST + Push (`Not WS`)** | Infrequent background events use push notifications + TanStack Query invalidation, avoiding constant idle socket overhead outside Inbox/Chat. *(When inside an active Activity Chat room, join/leave/gate updates emit as `conversation:system_event`.)* |
| **Online Presence & Temp Live Location** | **Excluded (`Phase 2` / `Phase 3`)** | Online presence deferred to `[Phase 2]`; opt-in mutual-friend location sharing & Ghost Mode deferred to `[Phase 3]`. **Private user coordinates NEVER broadcast over public/activity rooms.** |

### 13.2 Complete Socket.IO Event Contract (`Namespace: /realtime`)
**Connection Auth (`WsJwtGuard`):** Client supplies short-lived access JWT via `socket.handshake.auth.token`. Server verifies signature, expiry, active session/account, and revoked (`auth:revoked:jti:{jti}`) status before handshake completion, binds `socket.data.userId = jwt.sub` (never trusts an event payload `userId`), and joins personal channel `user:{userId}`. Active sockets repeat the session check every `60s`; the private `ws:user_sockets:{userId}` set uses a `180s` TTL refreshed every `60s` for offline-push routing and is not exposed as online presence. `/realtime` allows `websocket` and `polling` and uses the same origin allowlist as HTTP. Socket.IO servers share rooms through the Redis Pub/Sub adapter.

| Event Name | Direction | Room / Scope | Payload | Auth & Authorization | Expected Response / Ack | Failure Handling |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **`conversation:join`** | `C -> S` | `conv:{conversationId}` | `{ conversationId }` | Verify active membership and read access (including read-only/locked history); bidirectional `user_blocks` denies a `DIRECT` room | Emits `conversation:join:ack` `{ joined: true, conversationId, roomStatus }` | Emits `conversation:error` (`FORBIDDEN_ROOM`); client stays in Inbox. |
| **`conversation:leave`** | `C -> S` | `conv:{conversationId}` | `{ conversationId }` | Derived from socket connection | Emits `conversation:leave:ack` `{ left: true, conversationId }` | Silent cleanup on disconnect. |
| **`message:send`** | `C -> S` | Joined `conv:{conversationId}` | `{ conversationId, clientMessageId, body }` | Verify active member, room `ACTIVE` (not `LOCKED`/`READ_ONLY`), direct not blocked/unconnected, `rl:ws_msg` (`<= 15/10s`) | Reuses PostgreSQL-first `MessagingService` -> emits **`message:ack`** `{ clientMessageId, messageId, status: 'SENT', createdAt }` to sender; persisted event sends `message:new` to active member personal rooms and queues `message.sent_for_offline_push` for offline recipients | Validation / `LOCKED` / rate limit -> emits **`message:error`** `{ clientMessageId, code, message }`; UI marks `! Failed — Retry` via REST fallback. |
| **`message:new`** | `S -> C` | Active member `user:{userId}` rooms | `{ id, conversationId, kind, sender: { id, displayName, avatarUrl }, body, clientMessageId, createdAt, isHiddenBlockedUser }` | Recipient list is re-read from active conversation members after persistence; blocked senders have body and sender masked per recipient | Client appends bubble deduplicating by `id` / `clientMessageId` | Missed while offline -> REST `?afterMessageId=<lastSeenId>` catch-up fetch on reconnect. |
| **`message:ack`** | `S -> C` | Sender socket | `{ clientMessageId, messageId, status: 'SENT', createdAt }` | Sending socket only | Replaces `"Sending"` spinner with `"Sent"` | Timeout triggers `! Failed`. |
| **`message:error`** | `S -> C` | Sender socket | `{ clientMessageId, code, message }` | Sending socket only | Transitions optimistic bubble to `! Failed — Tap to retry` | Preserves unsent text. |
| **`conversation:system_event`** | `S -> C` | `conv:{conversationId}` | `{ messageId, conversationId, eventType, body, activityUpdatedFields?, createdAt }` | `activity.system_chat` is emitted after the domain transaction that persisted its `SYSTEM` row; leavers/removals are ejected before broadcast | Renders centered `"Host updated gate"` pill or updates Inbox list | Persistent `SYSTEM` row in `messages` ensures offline catch-up works. |
| **`conversation:read`** | `C -> S` | Sender socket / `user:{id}` | `{ conversationId, lastReadMessageId }` | Verify active membership and direct block state | Updates `unread_count = 0` & echoes `{ unreadCount: 0 }` only to the user's own `user:{id}` channel | Client gracefully falls back to `POST /conversations/:id/read`; no peer `Seen` tick. |
| **`typing:start` / `stop`** *(Optional)* | `C -> S -> C` | Active, unblocked recipients' personal rooms (excluding sender) | `{ conversationId }` | Active writable member, rate limit `1 emit / 2s` per user | Recipients receive `{ conversationId, userId, displayName, isTyping }` as volatile events (client expires after `4s`) | Dropped silently if congested; zero error disruption. |

---

## 14. Validation Rules

Enforced symmetrically via mobile **Zod schemas** (`src/features/*/schemas/`) and backend NestJS **`ValidationPipe`** (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`):

| Entity / Field | Required (MVP) | Min / Max Bounds | Format, Enum & Uniqueness Rules | Business / Privacy Rejection Rules |
| :--- | :---: | :--- | :--- | :--- |
| **User Email (`users.email`)** | Yes | `5 – 255` chars | Valid RFC email trimmed & lowercased; `UNIQUE` among non-deleted | Disposable/malformed strings rejected (`400`); duplicate returns `409`. |
| **Password (`register/reset`)** | Yes | `8 – 72` chars | Must include `>= 1` letter and `>= 1` digit/symbol guidance (`min 8` hard floor; `72` max protects Argon2 CPU latency) | Cannot match current password on `/change-password`. |
| **Date of Birth (`dob`)** | Yes (at signup) | — | Valid ISO date `YYYY-MM-DD`, not in future | Calculated age in `Asia/Kolkata` `< 18` rejects immediately (`422 AGE_UNDER_18`). Never stored if `<18`. |
| **Display Name** | Yes | `2 – 40` chars | Trimmed single-spaced text; stripped HTML/control chars | Rejects whitespace-only strings or URLs/handles spam patterns (`http://`, `@handle`). |
| **Profile Bio** | No | `0 – 180` chars | Plain UTF-8 text (HTML tags & zero-width chars stripped) | Stripped cleanly if empty string. |
| **Interests (`user_interests`)** | Yes (Onb completion) | `3 – 10` items | Distinct valid UUIDs where `interests.is_active = TRUE` | Onboarding cannot complete with `< 3`. |
| **Activity Title** | Yes | `5 – 70` chars | Plain single-line string, trimmed | Cannot contain residential keywords or phone numbers (`regex` soft/hard flag). |
| **Activity Description** | Yes | `20 – 800` chars | Plain multi-line text (HTML sanitized) | Stripped of active URL phishing anchors in MVP or moderated if unsolicited links repeated. |
| **Activity Schedule** | Yes | Start `>= NOW() + 30m` & `<= NOW() + 60d`; End `> Start` & `<= Start + 12h` | UTC ISO-8601 strings; End defaults to `Start + 2h` | On `PATCH` after publish, if `joined > 1`, changing Start/End/Venue requires explicit `confirmNotifyParticipants: true`. |
| **Activity Capacity** | Yes | `2 – 30` (Peer) / `2 – 50` (Seed Admin) | Positive integer; Host counts as `1` | On `PATCH`, `maxParticipants >= current joinedCount`. |
| **Activity Location & Gate** | Yes (`Gate` Optional) | Venue Name `3 – 100`; Address `5 – 200`; Gate `0 – 160` | Valid Pune bounding box (`lat 18.0..19.0, lng 73.0..74.5` at launch), `isPublicVenueConfirmed === true` | Matches residential blocklist (`\b(flat\s*no|bhk|apartment|bungalow|my\s*(house|home|room|flat|pg)|hostel\s*room)\b`, case-insensitive) -> **`422 RESIDENTIAL_VENUE_DETECTED`**! |
| **Join Intro Note / Conn Note** | No | `0 – 140` chars | Plain sanitized text | Allowed solely on `APPROVAL_REQUIRED` / `connection_requests`. |
| **Chat Message Body** | Yes | `1 – 1,000` chars | Trimmed UTF-8 plain text + emojis (HTML stripped) | Empty/whitespace rejected `400`; `clientMessageId` must be valid v4/v7 UUID. |
| **Report Details & Reason** | `Reason` Yes; `Details` No | Details `0 – 500` chars | `reason` strict enum; valid existing `targetId` | Cannot report self (`400`); duplicate `(reporter, targetType, targetId)` blocked (`409`). |
| **Community (`Ops` / `[Phase 2]`)** | Yes | Name `3 – 80`; Desc `20 – 600`; Rules `20 – 1000` | Unique slug `^[a-z0-9-]+$` | Valid Pune `categoryId` required. |

---

## 15. Business Rules

1. **New-Account Anti-Spam Guardrails:** Users whose `users.created_at > NOW() - INTERVAL '7 days'` AND `user_profiles.attended_count == 0` are capped at hosting max **`1` active upcoming plan** and holding max **`3` active joined spots** simultaneously (`403 HOSTING_LIMIT_EXCEEDED` / `JOIN_LIMIT_EXCEEDED`).
2. **Accountability Without Public Shaming (Cancel & Leave Cutoffs):**
   - **Participant Leave:** Leaving `< 2 hours` before `start_time` sets `activity_participants.is_late_cancel = TRUE` (tracked internally; seat frees immediately for `FULL -> PUBLISHED` recovery).
   - **Host Cancellation:** Cancelling `< 4 hours` before `start_time` with `joined_count >= 3` (`>= 2` guests) increments `user_profiles.late_cancel_count_30d`. Hitting `>= 3` late cancellations in a rolling 30-day window sets `hosting_restricted_until = NOW() + INTERVAL '14 days'` and alerts Ops.
3. **Host Removal & Block Precedence:** If a Host removes a participant (`REMOVED`), that user cannot re-join the same activity (`403`) and loses Activity Chat access immediately; if User A blocks User B, a single transaction inserts `user_blocks`, deletes any `user_connections` row, cancels `PENDING` `connection_requests`, locks existing `DIRECT` chat (`status = 'LOCKED'`), and hides User A/B bidirectionally across all discovery/participant/profile queries.
4. **Automated Moderation Threshold (`>= 3` Reports):** Upon `POST /safety/reports`, count unique non-deleted reporters against `(targetType, targetId)`. When `targetType === 'ACTIVITY'` hits **`>= 3` unique credible reports**, automatically set `activities.moderation_paused = TRUE`, log `'AUTO_PAUSE_VISIBILITY'` in `moderation_actions`, hide from Feeds/Explore/Map immediately, and elevate ticket to P1 triage (`< 12–24h` SLA). Any `'OFFLINE_INCIDENT'` or `'SUSPECTED_UNDERAGE'` sets `severity_tier = 'P0'` (`< 2h` urgent SLA).
5. **DPDP Account Deletion Lifecycle (`14-Day` Window):** `DELETE /users/me` runs one ACID transaction: marks `users.status = 'DELETED'`, `deleted_at = NOW()`, `hard_purge_at = NOW() + 14 days`, revokes all `user_sessions` & `push_tokens`, blacklists the active JTI, sets `display_name = 'Deleted User'` and clears profile bio/avatar/location, cancels upcoming hosted activities (notifying guests), leaves joined upcoming activities and frees seats, and severs active connections/requests. After 14 days, a daily 03:00 Asia/Kolkata worker overwrites `email` (`deleted_<uuid>@purged.extroly.invalid`), replaces `password_hash` with `SCRUBBED`, nulls `dob_date`, anonymizes report/moderator actor references, and deletes orphaned R2 media before marking assets `PURGED`. Banned accounts cannot use self-deletion to bypass enforcement. The optional deletion reason is not stored.

---

## 16. Security and Privacy

| Security / Privacy Domain | Concrete Backend Enforcement Mechanism |
| :--- | :--- |
| **Password Hashing** | **Argon2id** (`argon2` native Node binding; min recommended `memoryCost >= 65536 KiB`, `timeCost >= 3`, `parallelism = 1` tuned for server budget), automatic timing-safe verify. |
| **Token Storage & Rotation** | `15m` signed JWT Access Token (`RS256` or `HS256` 256-bit secret; claims: `sub, jti, role, ver`) kept in client RAM; `30d` opaque random Refresh Token hashed (`SHA-256`) in `user_sessions`, stored on mobile in `expo-secure-store`. **Reuse of any rotated refresh token immediately revokes the entire `token_family_id`!** |
| **Guards & Ownership (IDOR)** | Global `JwtAuthGuard` (opt-out `@Public()` only) + `VerifiedEmailGuard` (blocks unverified writes) + `AccountStandingGuard` (blocks `SUSPENDED/BANNED/DELETED`) + `RolesGuard` (`ADMIN/MODERATOR`) + `HostOwnershipGuard` + `ConversationMemberGuard`. Never accept acting `userId` in request JSON. |
| **Tiered Redis Rate Limiting** | IP & account throttling via custom `RateLimitGuard`: Register `5/hr/IP`, Login `10/15m/email+IP`, OTP Verify `5/OTP` + Resend `60s`, Create Activity `5/day`, Report Submit `5/hr`, Connection Req `20/24h`, Message Send `15/10s`. |
| **SQL Injection & XSS Safety** | `100%` parameterized queries (Drizzle/Prisma/pg `$1..$n` binds including `ST_MakePoint($1, $2)` and `ST_MakeEnvelope`); strip HTML tags & zero-width unicode control characters from every text string at global transform pipe boundary. |
| **File Upload Validation (R2)** | Presign enforces MIME (`jpeg/png/webp`) + size (`<= 5 MB`) + unique UUID R2 key; Confirm executes `HeadObject` byte/MIME signature check + server/worker EXIF GPS tag verification/re-encoding **before** switching asset to `ACTIVE` and linking to `user_profiles` or `activities`. |
| **Private Profile & PII Masking** | Response serializer DTOs whitelist public attributes cleanly (`id, displayName, bio, avatarUrl, neighborhoodName, interests, stats`). `email`, `dob_date`, `late_cancel_count_30d`, `status_reason`, and exact distances never appear in peer responses. `SHARED_CONTEXT_ONLY` privacy flag hides full profile from peers lacking mutual activities/communities/connections. |
| **Block Enforcement at Data Layer** | Shared repository helper `excludeBlockedUsers(actorId, hostColumn)` injected into EVERY Home, Explore, Map, Participant, Connection, Profile, Community Member, and Chat query (`404` uniform error prevents probing whether blocked or deleted). |
| **Location Privacy** | Zero background GPS endpoints; zero persistent user-coordinate columns in PostgreSQL; ephemeral query coordinates omitted from Pino access logs via explicit redaction config (`redact: ['req.headers.authorization', '*.password', '*.otp', '*.email', '*.dob', '*.lat', '*.lng']`). |
| **Data Retention** | Soft-deleted user PII hard-purged after `14 days`; unconfirmed `PENDING` `media_assets` purged from R2 after `24 hours`; expired OTP/rate-limit Redis keys auto-evict via TTL; `moderation_actions` & `admin_audit_logs` retained long-term cleanly scrubbed of dead PII per legal audit allowance. |

---

## 17. Migration Strategy

### 17.1 Naming, Ordering & Safety Conventions
- **Migration Tooling Alignment (Pending Final `TRD ADR-004`):** Use explicit forward-only timestamped SQL migration files (`YYYYMMDDHHMMSS_short_snake_description.sql`) regardless of whether Drizzle (`drizzle-kit`) or Prisma (`prisma migrate`) manages execution, **excluding PostGIS internal catalog tables (`spatial_ref_sys`, `geometry_columns`, `geography_columns`) completely from ORM schema diffing**.
- **Strict Dependency Ordering (Grouped across sequential batches):**
  1. **Batch 01 (Extensions & Reference):** Enable `pgcrypto` + `postgis`, create `neighborhoods`, `activity_categories`, `interests`.
  2. **Batch 02 (Identity & Media):** Create `users`, `user_sessions`, `media_assets`, `user_profiles`, `user_interests`.
  3. **Batch 03 (Communities & Activities):** Create `communities`, `community_members`, `activities` (incl. PostGIS `GIST` indexes), `activity_participants`, `activity_join_requests`, `activity_feedback`, `saved_activities`.
  4. **Batch 04 (Social Graph & Messaging):** Create `connection_requests`, `user_connections`, `conversations`, `conversation_members`, `messages`.
  5. **Batch 05 (Notifications & Safety):** Create `notifications`, `notification_preferences`, `push_tokens`, `user_blocks`, `reports`, `moderation_actions`, `admin_audit_logs`.
- **Current additive migrations:** `0006_discovery_search_indexes.sql`, `0007_host_cancellation_history.sql`, and `0008_expo_push_receipts.sql` add search indexes and the internal delivery ledgers without changing the public notification contracts.
- **Foreign-Key & Production Migration Safety Rules:**
  - Always deploy additive schema changes cleanly (`NULL` first -> backfill -> `SET NOT NULL` across zero-downtime releases later).
  - Never issue bare `TRUNCATE` or implicit `CASCADE` drops inside production migrations; build large indexes using `CREATE INDEX CONCURRENTLY` once traffic scales beyond pilot.
  - **Rollback Expectations:** Forward-fix migrations preferred in production over destructive down-migrations (never drop PII/message columns during a hotfix rollback without explicit snapshot backup). During local dev/CI integration testing, clean schema reset replays full migrations + seeds deterministically from scratch in `< 3 seconds`.

---

## 18. Seed-Data Strategy

All seed datasets live under version-controlled idempotent seed scripts (`Upsert` by `slug` / deterministic UUIDs so running twice never duplicates rows), using **strictly fictional Pune personas and authentic public venues — zero real user PII**:

| Domain Seed Set | Target Synthetic Records (`Initial Launch Pilot — Pune`) | Realistic Example Values |
| :--- | :--- | :--- |
| **Neighborhoods (`12`)** | Pune eastern, western, and central startup/campus hubs | `Koregaon Park` (`18.5362, 73.8940`), `Kalyani Nagar`, `Viman Nagar`, `Baner` (`18.5590, 73.7868`), `Balewadi`, `Aundh`, `Kothrud` (`18.5074, 73.8077`), `Deccan Gymkhana` (`18.5158, 73.8414`), `Shivajinagar / FC Road`, `Wakad`, `Kharadi`, `Pashan`. |
| **Categories & Interests (`8` / `12`)** | Aligned 1:1 with UI/UX Brief circles & Step 2 pills | Categories: `Wellness`, `Cafes & Food`, `Sports & Turfs`, `Outdoors & Treks`, `Board Games`, `Art & Creative`, `Books & Cinema`, `Tech & Startups`. Interests mirror + `Running`, `Cycling`, `Photography`, `Music & Indie`. |
| **Fictional Users & Profiles (`10`)** | `8` regular/host Pune members + `1` Seed Community Admin + `1` Internal Ops Moderator (`password: DevSeedPass!26`) | `Aarav Mehta` (Baner, Verified Host), `Priya Deshmukh` (FC Road, Sketching), `Rohan Patil` (Koregaon Park, Running), `Meera Joshi` (Kothrud, Birding/Wellness), `Kabir Sharma`, `Ananya Kulkarni`, `Vikram More`, `Devika Nair`, plus Ops account (`moderator@extroly.local`). |
| **Curated Seed Communities (`5`)** | Verified anchor clubs ready on Home & `SCR-COM-01` | `KP Morning Runners` (`142` sample seed bio, Osho Teerth loop), `Pune Board Gamers` (Baner/Kothrud), `Pune Urban Sketchers` (FC Road), `Sahyadri Weekend Trekkers`, `Deccan Badminton Collective`. |
| **Sample Activities (`12–15`)** | Spanning `PUBLISHED` (`OPEN` & `APPROVAL_REQUIRED`), `FULL`, `COMPLETED`, `DRAFT`, `CANCELLED` across Pune zones | *Sunrise Breathwork at Osho Teerth Park* (`Free · 6/10`), *Filter Coffee & Sketch Walk at Vaishali Café, FC Road* (`₹150 · Approval Required`), *Badminton Doubles at Deccan Courts* (`₹220 · 5/6`), *Sunday Pashan Lake Birding Walk* (`Free · 8/12`). Exact gates seeded cleanly for join-unlock tests! |
| **Sample Connections, Threads & Notifications** | `4` mutual connections, `3` pending connection requests, `3` active Activity Group Chats (`with sample logistics`), `1` 1:1 Connection DM, `2` sample safety reports (`1 P1 Pending`, `1 Resolved`) | Allows full end-to-end UI rendering immediately after booting local server without typing data manually! |

---

## 19. Testing Requirements

All tests run cleanly against an **ephemeral PostgreSQL + PostGIS instance + Redis** (via `Supertest` HTTP client and real `socket.io-client` — never mocking SQL/PostGIS geometry with SQLite!).

| Test Domain | Positive Test Scenarios | Mandatory Negative / Edge-Case Tests |
| :--- | :--- | :--- |
| **1. Authentication & DPDP** | Register `18+` -> OTP valid -> JWT + SecureStore refresh rotation -> `/auth/me`; Forgot/Reset OTP revokes old sessions. | **DOB `< 18` returns `422 AGE_UNDER_18` with zero user/profile row written!** Reuse of rotated refresh token triggers `401` and revokes entire `token_family_id`; `5` wrong OTPs invalidates code; `60s` resend cooldown returns `429`; Suspended user blocked at `/login` (`403`). |
| **2. Authorization & IDOR** | Host edits/cancels own activity; Moderator resolves report; Community Admin links official plan. | Non-host `PATCH /activities/:id` or `POST .../approve` returns `403`; supplying foreign `avatarAssetId` returns `403 ASSET_NOT_OWNED`; client passing forged `userId` in body ignored (`whitelist/forbidNonWhitelisted` returns `400`). |
| **3. Activity Lifecycle & Permissions** | `DRAFT -> PUBLISHED` creates Host seat (`1/N`) + Group Chat; `FULL -> PUBLISHED` on Leave; `COMPLETED` unlocks feedback; Schedule edit with `>= 2` attendees dispatches `SYSTEM` message + notifications. | Publishing `< 30m` ahead or `> 60d` rejects `422`; Residential keywords (`"my flat in Wakad"`, `"2BHK"`) reject `422 RESIDENTIAL_VENUE_DETECTED`; reducing `maxParticipants < joinedCount` returns `422`; Host attempting `DELETE .../leave` gets `400`; Non-confirmed caller on `GET /activities/:id` receives `meetingPointInstructions: null`! |
| **4. Capacity Concurrency & Duplicates** | `10` sequential joins fill `10/10` spots and switch `status = 'FULL'` while auto-expiring `PENDING` requests. | **Parallel `Promise.all` Race Test:** Launch `5` simultaneous `POST /join` requests when `5/6` spots remain -> **strictly `1` receives `201 JOINED`, `4` receive `409 ACTIVITY_FULL`**, final `joined_count === 6`! Submitting two concurrent pending join requests returns `409 PENDING_EXISTS`. |
| **5. PostGIS & Map Discovery** | `ST_DWithin` Baner `5 km` query finds Baner/Aundh plans excluding Kharadi (`~16 km`); `ST_MakeEnvelope` returns valid viewport pins capped `<= 200`; `ST_SnapToGrid` aggregates zoom-out clusters; distance rounded to `0.5 km`. | Activity started `> 30m` ago excluded from Explore/Map; `moderation_paused = TRUE` excluded; Invalid inverted envelope (`south > north`) returns `400`; Verify ephemeral `lat/lng` query params never appear in server logs or DB rows. |
| **6. Connections & Profiles** | Co-attendees send Connection Request (`sourceActivityId` verified) -> Accept -> `user_connections` canonical `user_a < user_b` created -> unlocks `POST /conversations/direct`. | Requesting stranger with zero shared activity/community returns `403 NO_SHARED_CONTEXT`; re-requesting during 30d decline cooldown returns `409`; `GET /profiles/:id` never includes `email`, `dobDate`, or raw coordinates. |
| **7. Real-Time Messaging (`Socket.IO`)** | Connect with valid JWT -> `conversation:join` -> `message:send` -> `message:ack` -> peer receives `message:new` + DB persisted; WS reconnect + REST `?after=` catches missed messages. | Unauthenticated socket or revoked `jti` rejected cleanly; joining foreign conversation emits `FORBIDDEN_ROOM`; duplicate `clientMessageId` across Socket + REST fallback produces **strictly `1` DB message row**; sending to cancelled archived chat fails `CHAT_ARCHIVED`; exceeding `15 msgs / 10s` triggers `RATE_LIMITED`. |
| **8. Communities & Notifications** | Join/Leave open seed community increments/decrements `member_count`; Linking activity notifies opted-in members (respecting quiet-hours flag). | Self-serve user `POST /communities` absent (`404`); Sole admin leaving returns `409`; foreign user reading/marking someone else's notifications returns `404`. |
| **9. Safety, Blocking & Privacy** | User A blocks User B -> Connections deleted, `DIRECT` chat locked, User A's plans disappear from User B's Home/Explore/Map; Reporting stores immutable `evidence_snapshot`; `3` unique reports auto-pause activity (`moderation_paused = TRUE`). | Same user cannot submit `3` reports to game auto-hide (`UNIQUE` constraint returns `409`); Blocked user opening User A's profile or activity deep-link receives uniform `404` (never leaking `"you are blocked"`); `DELETE /users/me` anonymizes profile, cancels future hosted events, and hard-purge job erases `email`/`dob_date`. |

---

## 20. Open Decisions

All unresolved schema/API decisions map cleanly to [PRD Section 27](../product/PRD.md#27-open-questions-requiring-founder-decisions) and [TRD Section 19–20](TRD.md#19-architecture-decision-records-adrs):

| Ref ID | Open Decision | Schema / API Impact If Approved or Changed | Current Spec Default |
| :--- | :--- | :--- | :--- |
| **`TRD ADR-004`** | **ORM Choice: Drizzle ORM vs Prisma (`$queryRaw` for PostGIS) vs TypeORM** | Affects repository syntax & migration CLI generator (schema tables & PostGIS `GIST` SQL remain identical). | SQL-first migrations (`Drizzle` recommended for clean PostGIS composition). |
| **`TRD ADR-008 / 009`** | **Monorepo Shared Zod Contracts vs Split DTOs + Cloudflare R2 Confirmation** | Decides whether mobile & backend share one `packages/contracts` Zod workspace. | Shared contracts recommended; `media_assets` & presign contract assumes S3-compatible R2 SDK. |
| **`PRD #1`** | **Strict `18+` Age Gate vs Verifiable Parental Consent** | Allowing `< 18` requires a parental-consent table, guardian verification flow, and disabling recommendation scoring (`DPDP Sec 9`). | Strict `18+` gate in `POST /auth/register` (`422 AGE_UNDER_18`). |
| **`PRD #3`** | **Lean Seed Communities vs Full Self-Serve Community Creation / Posts / Chat in MVP** | Promoting self-serve to MVP activates `POST /communities`, `community_join_requests`, `community_posts`, and Community Chat conversations cleanly. | Lean curated seed communities via `POST /admin/communities` in MVP. |
| **`PRD #5`** | **Connections-Only 1:1 DMs vs Pre-Connection Host-to-Joiner Context DMs** | Allowing Host-to-Joiner pre-connection DMs adds an `ACTIVITY_INQUIRY` scoped `conversations.type` referencing `activity_id + pair` cleanly. | Strictly accepted `user_connections` for `DIRECT` threads in MVP. |
| **`PRD #6 & #7`** | **Invite-Only Private Activities & `"Women-Only"` Activity Tag** | Adds `activities.visibility` (`PUBLIC \| INVITE_ONLY`) + `invite_token` column and optional user gender-assertion policy for `"women_only"` tag eligibility. | `PUBLIC` discoverable plans only; `vibe_tags` placeholder ready if `women_only` approved. |
| **`PRD #8`** | **Host Post-Activity Attendance Marking (`Optional` vs `Required`) & `2h/4h` Cutoffs** | Changing whether `POST /activities/:id/complete` requires `attendance[]` payload + tuning `late_cancel` windows. | Optional silent attendance toggle; `2h` guest / `4h` host cutoff constants. |
