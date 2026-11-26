# Development Prompt 37 — Backend Messaging REST & Shared Persistence Engine (`TASK-031`)

## 1. Role
Act as a Senior NestJS Messaging Systems Engineer implementing idempotent PostgreSQL-first chat APIs, ACL guards, and block isolation.

## 2. Project Context
Every message sent in EXTROLY—whether via Socket.IO (`TASK-032`) or REST offline retry fallback (`TASK-031`)—flows through one shared `MessagingService` persisting durably to PostgreSQL first with `(conversation_id, sender_id, client_message_id)` idempotency (`TRD §11.2`, `BACKEND_SCHEMA_API §4.6`).

## 3. Documents to Read First
- `docs/product/PRD.md` (§14.9 Messaging, §14.14 #11 Blocking)
- `docs/technical/TRD.md` (§11.1–11.2)
- `docs/technical/BACKEND_SCHEMA_API.md` (§4.6 Tables 16–18, §11.6 Endpoints)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-031`)

## 4. Objective
Implement `MessagingModule` REST endpoints (`POST /conversations/direct`, `GET /conversations`, `GET /conversations/:id/messages`, `POST /conversations/:id/messages`, `POST /conversations/:id/read`, `PATCH /conversations/:id/mute`), `ConversationMemberGuard`, and export `MessagingService` for `TASK-032` Socket.IO integration.

## 5. Exact Scope
- `ConversationMemberGuard`: Verifies active (`ACTIVE`) or archived-readable (`membership_status IN ('ACTIVE','LEFT')` when chat is `READ_ONLY`? **Wait: `APP_FLOW` & `TRD §11.2` grant active `ACTIVE` members access, while `REMOVED` or voluntarily `LEFT` loses active Group Chat write & active feed!** Wait check `BACKEND_SCHEMA_API §11.6`: `"ACTIVE or READ_ONLY history if cancelled/expired—revoked if REMOVED"` -> verify strictly `membership_status === 'ACTIVE'` for `GET`/`POST`, allowing `GET` read-only on `ACTIVITY_GROUP` when `conversation.status === 'READ_ONLY'` for non-removed members!).
- `POST /api/v1/conversations/direct`: Validates `user_connections` mutual connection exists AND zero `user_blocks`; upserts canonical `direct_pair_key` `("{min}:{max}")` + `conversation_members` rows idempotently returning `{ conversationId, status }`.
- `GET /api/v1/conversations`: Unified Inbox (`filter=all|activity_group|direct`, optional `?q`), returns `unreadCount`, `mutedUntil`, `lastMessage`, `activityMeta` / `peerUser` cleanly excluding blocked 1:1 conversations!
- `GET /api/v1/conversations/:id/messages`: Supports backwards `?cursor` pagination AND forwards `?afterMessageId` Socket reconnect catch-up! For `ACTIVITY_GROUP`, annotates messages whose `sender_id` has bidirectional `user_blocks` with `caller` as `isHiddenBlockedUser: true, body: null` (masking content server-side!).
- `POST /api/v1/conversations/:id/messages`: Single reusable transactional method `persistTextMessage(convId, senderId, body, clientMessageId)`: checks `conversation.status === 'ACTIVE'`, `ACTIVE` membership, zero blocks (in `DIRECT`), handles duplicate `(conversation_id, sender_id, client_message_id)` cleanly returning existing message (`200` / no double-increment!), updates `last_message_*` & other active members' `unread_count += 1`, resets caller `unread_count = 0`, emits post-commit `message.persisted` event!
- `POST /api/v1/conversations/:id/read` & `PATCH /api/v1/conversations/:id/mute` (`8H|1W|FOREVER|UNMUTE`).

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/messaging/`, `connections/connections-read.service.ts`, and `migrations/0004_connections_messaging.sql`.

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/messaging/messaging.module.ts`, `messaging.controller.ts`, `messaging.service.ts`, `guards/conversation-member.guard.ts`, `dto/*.dto.ts`
- `apps/api/test/integration/messaging-rest.spec.ts`

## 8. Implementation Requirements
- Check **PRD #5** (Connections-only 1:1 DMs): strictly enforce mutual `user_connections` inside `POST /conversations/direct` (`403 NOT_CONNECTED`) in MVP!
- Export `MessagingService` & `ConversationAuthService` cleanly for `MessagingGateway` (`TASK-032`).
- Strip HTML & control chars on message `body` (`1–1000` chars).

## 9. UI/UX Reference Requirements
Do **NOT** support image attachments (`message_attachments`) or peer per-message `"Seen"` status (`PRD §14.9`). Keep `isHiddenBlockedUser` flag clean for `SCR-MSG-02`'s Blocked-in-Group safety banner!

## 10. API and Database Requirements
All `6` endpoints match `BACKEND_SCHEMA_API §11.6`.

## 11. Validation Rules
- `body`: trimmed plain text `1–1000` chars; `clientMessageId`: valid UUID.
- Reject empty whitespace (`"   "`) with `400`.

## 12. Error Handling
Return `403 CHAT_ARCHIVED` when sending into `READ_ONLY`/`ARCHIVED`/`LOCKED` conversations; `403 NOT_CONNECTED` on non-connection direct thread attempts.

## 13. Testing Requirements
- Real Postgres+Redis `Supertest` suite covering:
  1. `POST /conversations/direct` fails `403 NOT_CONNECTED` for non-connections and succeeds idempotently for mutual connections.
  2. Double-sending identical `clientMessageId` stores **strictly `1` row** and increments recipient `unread_count` **strictly once**.
  3. Reconnect `?afterMessageId` sync returns strictly newer messages in chronological order.
  4. Blocked user's messages inside a shared Activity Group Chat return `isHiddenBlockedUser: true, body: null` to blocker.
  5. Removed participant (`REMOVED`) & cancelled archived chat (`READ_ONLY`) block new message writes `403`.

## 14. Acceptance Criteria
All `6` Messaging REST contracts pass security, idempotency, catch-up sync, and block-masking assertions.

## 15. Definition of Done
Integration suite passes `100%`, lint & TS clean; update `TASK-031` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT write Socket.IO gateway yet (`TASK-032`) or mobile chat UI (`TASK-033/034`).
- Do NOT add media upload in chat (`[Phase 2]`).

## 17. Completion Report
Report created Messaging REST services, idempotency & blocked-message masking proof, and `PROGRESS_LOG.md` update.
