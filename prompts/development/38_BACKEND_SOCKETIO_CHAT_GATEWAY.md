# Development Prompt 38 — Backend Socket.IO Real-Time Chat Gateway (`TASK-032`)

## 1. Role
Act as a Senior NestJS Real-Time & WebSocket Engineer implementing authenticated Socket.IO `/realtime` gateways backed cleanly by Redis pub/sub and durable PostgreSQL persistence.

## 2. Project Context
Activity Group Chats & 1:1 Direct Chats rely on `/realtime` Socket.IO rooms (`conv:{conversationId}`) so pre-meetup logistics (*"At Osho bamboo gate now"*) sync in `< 250ms` while never dropping messages or exposing private rooms (`TRD §11`, `BACKEND_SCHEMA_API §13`).

## 3. Documents to Read First
- `docs/technical/TRD.md` (§11 Real-Time Architecture, §15 Target Latency)
- `docs/technical/BACKEND_SCHEMA_API.md` (§9 Redis WS Keys, §13 WebSocket Events)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-032`)

## 4. Objective
Implement `MessagingGateway` (`/realtime`), `WsJwtGuard` (JWT + Redis `jti` revocation check), Socket.IO Redis Adapter wiring, all `9` WS event contracts (`conversation:join/leave`, `message:send/new/ack/error`, `conversation:system_event`, `conversation:read`, optional throttled `typing:start/stop`), and `@OnEvent` bridge emitting `SYSTEM` chat events cleanly.

## 5. Exact Scope
- `WsJwtGuard` & `handleConnection`: Extract `socket.handshake.auth.token`, verify signature/expiration + Redis `auth:revoked:jti:{jti}` + `users.status === 'ACTIVE'`, set `socket.data.userId = sub` (**never trust client-sent `userId`**!), join `user:{userId}` personal room, track `ws:user_sockets:{userId}` Redis set (`180s` refresh heartbeat).
- Configure Socket.IO Redis Pub/Sub adapter (`@socket.io/redis-adapter`) in `main.ts` / IoAdapter cleanly so scaling works seamlessly.
- `conversation:join`: Authorize caller via `MessagingService.assertRoomAccess(convId, userId)` -> `socket.join('conv:' + convId)`.
- `conversation:leave`: Cleanly `socket.leave('conv:' + convId)`.
- `message:send`: Check Redis WS rate limit (`15 msgs / 10s`), delegate directly to `MessagingService.persistTextMessage(convId, socket.data.userId, body, clientMessageId)` -> emit `message:ack` to sender -> broadcast `message:new` to `conv:{convId}` -> enqueue async push event (`message.sent_for_offline_push`) post-persist!
- `conversation:read`: Update unread counter for `userId` and echo `unreadCount: 0` cleanly to `user:{userId}` (no peer `"Seen"` ticks!).
- `typing:start` / `typing:stop` *(MVP Optional)*: Rate limit `1 / 2s` per user, broadcast via `socket.to('conv:' + convId).volatile.emit`.
- Domain listeners (`@OnEvent('activity.system_chat')`) emitting `conversation:system_event` immediately when users join/leave or Host edits meetup details/cancels!

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/messaging/`, `main.ts`, `infrastructure/redis/`, and `activities/` event emitter payloads.

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/messaging/messaging.gateway.ts`, `guards/ws-jwt.guard.ts`, `adapters/redis-io.adapter.ts`
- `apps/api/src/modules/messaging/messaging.module.ts`, `apps/api/src/main.ts`
- `apps/api/test/integration/messaging-ws.spec.ts`

## 8. Implementation Requirements
- Allow both `websocket` and `polling` transports in CORS/Socket.IO config for mobile emulator compatibility behind proxies.
- On `message:send` failure (`LOCKED`, `RATE_LIMITED`, validation fail), emit structured `message:error` `{ clientMessageId, code, message }` to sender socket without throwing unhandled server crashes.

## 9. UI/UX Reference Requirements
Mask `blockedUser` message content if recipient inside `conv:{convId}` shares a block (`emit personalized` OR flag senderId so client collapses blocked user messages safely — **even cleaner:** check blocks on `conversation:join` for `DIRECT`, and in `ACTIVITY_GROUP` broadcast with `senderId` while connected client collapses blocked sender IDs per local block list cached in TanStack Query!).

## 10. API and Database Requirements
Exact event names & payloads (`domain:action` format) matching `BACKEND_SCHEMA_API §13.2`.

## 11. Validation Rules
Validate DTO payloads inside WS gateway (`body 1–1000` plain sanitized text, valid UUIDs `conversationId` & `clientMessageId`).

## 12. Error Handling
Reject invalid handshakes cleanly (`Unauthorized` error disconnecting socket immediately).

## 13. Testing Requirements
- Real `socket.io-client` + Redis + Postgres integration suite testing:
  1. Missing/expired/revoked-`jti` JWT rejected at connect handshake.
  2. Non-member attempting `conversation:join` receives `FORBIDDEN_ROOM` error and never receives broadcasts.
  3. Two sockets in room: User A `message:send` -> persists PG -> receives `message:ack`, User B receives `message:new` (`<150ms`), duplicate `clientMessageId` returns idempotent ack without double broadcast!
  4. Sending while muted/rate-limited `> 15/10s` triggers `RATE_LIMITED`.
  5. `HOST` cancelling or changing venue emits live `conversation:system_event` to connected attendees!

## 14. Acceptance Criteria
All Socket.IO contracts verified live against real Postgres+Redis + `socket.io-client` test harness.

## 15. Definition of Done
`messaging-ws.spec.ts` passes `100%`, lint & TS clean; update `TASK-032` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT push Home/Explore feed discovery onto WebSockets (`TRD §11.1`).
- Do NOT expose Online Presence (`[Phase 2]`) or Live Location WS rooms (`[Phase 3]`).

## 17. Completion Report
Report WS gateway events implemented, Redis adapter setup, `socket.io-client` test outputs, and `PROGRESS_LOG.md` update.
