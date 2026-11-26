# Development Prompt 19 — Backend Profiles, Interests & Neighborhood APIs (`TASK-013`)

## 1. Role
Act as a Senior NestJS Backend Developer specializing in privacy-preserving user profiles, Redis taxonomy caching, and PostGIS geolocation lookups.

## 2. Project Context
Onboarding Steps 1–4, Profile Hub, and Public Profile views rely on `LocationModule`, `InterestsModule`, and `ProfilesModule` while strictly masking PII (`email`, `dob_date`, raw GPS) from peers and honoring bidirectional blocks (`PRD §14.3, §19`, `BACKEND_SCHEMA_API §11.2`).

## 3. Documents to Read First
- `docs/product/PRD.md` (§14.3 Profile Setup, §14.14 Rules #2 & #13)
- `docs/technical/BACKEND_SCHEMA_API.md` (§4.2 Table 3 `neighborhoods`, §4.3 Tables 5–7, §9 Redis, §11.2 Endpoints, §16 Privacy)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-013`)

## 4. Objective
Implement `LocationModule`, `InterestsModule`, and `ProfilesModule` providing the Pune neighborhood catalog, zero-log GPS centroid resolution, cached master interests, own profile/preferences/interests CRUD, onboarding completion (`>= 3` interests), and block/privacy-filtered public profiles.

## 5. Exact Scope
- **LocationModule (`@Public` read + JWT resolve):**
  - `GET /api/v1/locations/neighborhoods?city=pune`: Redis cache (`cache:v1:neighborhoods:pune`, `3600s` TTL).
  - `POST /api/v1/locations/resolve-neighborhood`: Accepts `{ lat, lng }` inside Pune/India bounds (`lat 18..19, lng 73..74.5`), queries nearest `neighborhoods.centroid` using PostGIS `ST_Distance` rounded `0.5 km` — **NEVER persists or logs `lat, lng`!**
- **InterestsModule:**
  - `GET /api/v1/interests`: Redis cache (`cache:v1:taxonomy:v1`, `3600s` TTL) returning active Level-1 interests.
- **ProfilesModule:**
  - `GET /api/v1/profiles/me` (profile completion percentage `40–100%` heuristic + interests + preferences + stats).
  - `PATCH /api/v1/profiles/me` (updates displayName, bio, `avatarAssetId` via `MediaService.assertOwnedActiveAsset`, `neighborhoodId`, radius, `profileVisibility`).
  - `PATCH /api/v1/profiles/me/preferences` (`preferredGroupSize`, `comfortTags[]`, `availabilitySlots[]`).
  - `PUT /api/v1/profiles/me/interests` (`3–10` validated UUIDs).
  - `POST /api/v1/profiles/me/complete` (validates `>= 3` interests & valid `neighborhoodId`, sets `onboarding_completed_at`).
  - `GET /api/v1/profiles/:userId`: Enforces bidirectional `user_blocks` (returning identical `404 PROFILE_UNAVAILABLE`!), computes `sharedInterestIds` with viewer, checks `profile_visibility === 'SHARED_CONTEXT_ONLY'` returning `isLimited: true` view if no shared activity/community/connection exists, and strictly serializes public fields (`never email, dob_date, late_cancel_count_30d, hosting_restricted_until`).

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/profiles/`, `interests/`, `locations/`, `media/media.service.ts`, and `migrations/0001_0002`.

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/locations/*` (`locations.module.ts`, `locations.controller.ts`, `locations.service.ts`, `dto/*`)
- `apps/api/src/modules/interests/*`
- `apps/api/src/modules/profiles/*`
- `apps/api/test/integration/profiles-locations.spec.ts`

## 8. Implementation Requirements
- Expose `ProfilesService` / `LocationsService` exports cleanly for `DiscoveryModule` (`TASK-016`) and `ActivitiesModule` (`TASK-019`).
- Serialize public profiles via explicit DTO allowlist mapper (never return raw ORM entity!).

## 9. UI/UX Reference Requirements
Ensure `profileCompletionPct` progresses meaningfully from `40%` (mandatory basics done) -> `100%` (avatar + bio + group size + comfort tags + availability) matching `SCR-PRO-01` & `SCR-ONB-04`.

## 10. API and Database Requirements
All `9` REST endpoints match `BACKEND_SCHEMA_API §11.2`. Enforce `discovery_radius_km IN (2, 5, 10, 20)`.

## 11. Validation Rules
- `PUT /interests` rejects `<3` or `>10` items (`400 MIN_INTERESTS_3`).
- `resolve-neighborhood` returns `422 OUTSIDE_LAUNCH_CITY` outside Pune geofence.

## 12. Error Handling
Foreign `avatarAssetId` returns `403 ASSET_NOT_OWNED`; blocked/deleted target returns uniform `404 PROFILE_UNAVAILABLE`.

## 13. Testing Requirements
- Real Postgres+PostGIS & Redis `Supertest` suite testing:
  1. `/complete` failing with `< 3` interests and passing with `>= 3`.
  2. GPS centroid resolution matching `Baner` coordinates cleanly & confirming zero `lat/lng` stored or logged.
  3. `GET /profiles/:id` response keys **strictly lack** `email`, `dob`, `passwordHash`; blocked viewer gets `404`; `SHARED_CONTEXT_ONLY` returns limited card to strangers.
  4. Foreign `avatarAssetId` rejected `403`.

## 14. Acceptance Criteria
All `9` endpoints execute accurately against Postgres+PostGIS & Redis; privacy & block checks verified zero-leak.

## 15. Definition of Done
`Supertest` integration tests pass `100%`, lint & TS clean; update `TASK-013` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT expose Aadhaar/KYC fields (`[Phase 3]`).
- Do NOT write mobile onboarding screens (`TASK-014`).

## 17. Completion Report
Report created modules/endpoints, verified Redis caching & PostGIS centroid check, DTO PII audit results, and `PROGRESS_LOG.md` update.
