# Development Prompt 14 — Remaining Schema Migrations & Pune Seed Data (`TASK-008`)

## 1. Role
Act as a Senior Database Architect & PostgreSQL/PostGIS Engineer completing EXTROLY's relational schema and realistic Pune launch fixtures.

## 2. Project Context
Phase 2 needs all remaining `19` tables (`Batch 03–05`) and an idempotent synthetic Pune seed CLI ready upfront so every upcoming backend & mobile phase (`Auth` through `Settings`) runs cleanly against realistic fictional Pune activities, communities, and users.

## 3. Documents to Read First
- `docs/technical/BACKEND_SCHEMA_API.md` (§4.4–4.9 Tables 9–27, §5 ER Diagram, §6 Relationships, §17 Migrations, §18 Seed-Data)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-008`, §10)

## 4. Objective
Author forward-only SQL migrations `0003`–`0005` completing all `27` tables, plus an idempotent TypeScript/SQL seed script generating synthetic fictional Pune datasets (zero real PII).

## 5. Exact Scope
- **`0003_communities_activities.sql`:** `communities`, `community_members`, `activities` (`GEOGRAPHY(Point, 4326)` + `GIST (venue_location)` + functional `GIST ((venue_location::geometry))` + reminder idempotency cols), `activity_participants`, `activity_join_requests` (`UNIQUE (activity_id, requester_user_id) WHERE status = 'PENDING'`), `activity_feedback`, `saved_activities`.
- **`0004_connections_messaging.sql`:** `connection_requests` (`LEAST/GREATEST` pending unique index), `user_connections` (`user_a_id < user_b_id` check), `conversations` (`ACTIVITY_GROUP`/`DIRECT` exclusive check), `conversation_members`, `messages` (`UNIQUE (conversation_id, sender_id, client_message_id) WHERE client_message_id IS NOT NULL`).
- **`0005_notifications_safety.sql`:** `notifications`, `notification_preferences`, `push_tokens`, `user_blocks` (`blocker_id <> blocked_id`), `reports` (`UNIQUE (reporter_user_id, target_type, target_id)`, immutable `JSONB` `evidence_snapshot`), `moderation_actions`, `admin_audit_logs`.
- **Idempotent Seed Script:** `12` Pune localities (`Koregaon Park`, `Baner`, `Deccan Gymkhana`, `Kothrud`, `Viman Nagar`, `Aundh`, `Shivajinagar`, `Wakad`, `Kharadi`, `Pashan`, `Kalyani Nagar`, `Balewadi`), `8` activity categories matching `UI_UX_BRIEF §15` cover keys, `12` interests, `10` synthetic users (`Aarav Mehta`, `Priya Deshmukh`, etc. + Seed Admin + Ops Moderator), `5` Pune seed communities, `12+` realistic Pune activities across lifecycle states (`PUBLISHED`, `APPROVAL_REQUIRED`, `FULL`, `COMPLETED`, `CANCELLED`, `DRAFT`), `4` connections, `3` group chats + `1` DM, and `2` sample safety reports.

## 6. Existing Files to Inspect
Inspect `apps/api/migrations/0001_*.sql`, `0002_*.sql`, and `apps/api/src/infrastructure/database/`.

## 7. Files Expected to Create or Modify
- `apps/api/migrations/0003_communities_activities.sql`
- `apps/api/migrations/0004_connections_messaging.sql`
- `apps/api/migrations/0005_notifications_safety.sql`
- `apps/api/src/infrastructure/database/seeds/run-seed.ts` (+ modular Pune seed data fixtures)
- `apps/api/test/integration/schema-constraints.spec.ts`

## 8. Implementation Requirements
- Seed script uses `ON CONFLICT ... DO UPDATE / DO NOTHING` with fixed deterministic UUIDs so running twice produces zero duplicates.
- Seed user passwords must use real Argon2id hashes (`DevSeedPass!26`), clearly logged for dev-only use cleanly outside prod!
- Verify ZERO real emails, phone numbers, or Aadhaar IDs appear in fixtures (`@extroly.local` / `@example.in` domains strictly).

## 9. UI/UX Reference Requirements
Category icons (`self_improvement`, `local_cafe`, `sports_tennis`, `forest`, etc.) & default cover keys (`cover_wellness`, `cover_cafes`) must align cleanly with `TASK-004`.

## 10. API and Database Requirements
Exact match to all `27` tables, constraints, and composite indexes specified in `BACKEND_SCHEMA_API §4 & §5`.

## 11. Validation Rules
Verify PostgreSQL `CHECK` constraints enforce: `joined_count >= 1 AND joined_count <= max_participants`, `end_time > start_time`, `user_a_id < user_b_id`, `blocker_id <> blocked_id`.

## 12. Error Handling
Fail loudly with explicit table context if seed runs against an un-migrated DB.

## 13. Testing Requirements
- Real Postgres+PostGIS integration suite verifying:
  1. All `27` tables exist cleanly after `0001..0005`.
  2. Double-run seed idempotency keeps exact record counts.
  3. Negative DB constraint tests fail appropriately on invalid `joined_count > max`, reversed `user_a_id > user_b_id`, duplicate pending `activity_join_requests`, duplicate `(conversation_id, sender_id, client_message_id)`, and duplicate `(reporter, target)` reports.

## 14. Acceptance Criteria
1. All `27` normalized tables migrate cleanly end-to-end.
2. Functional spatial `GIST` index `(venue_location::geometry)` verifies cleanly.
3. All negative constraint tests assert expected PostgreSQL integrity errors.

## 15. Definition of Done
Migrations + idempotent seeds + DB constraint integration suite green; update `TASK-008` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT write feature business services or REST controllers here (`TASK-010+`).
- Do NOT seed unapproved Phase 2/3 tables (`spontaneous`, `community_posts`, `bookings`).

## 17. Completion Report
Report `27` migrated tables, seeded Pune record counts, constraint verification pass results, and `PROGRESS_LOG.md` update.
