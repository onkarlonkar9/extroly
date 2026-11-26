# Development Prompt 43 — Backend Notifications, Push Dispatch & Scheduled Reminders (`TASK-037`)

## 1. Role
Act as a Senior NestJS Event-Driven Backend Engineer implementing reliable notification pipelines, timezone-aware quiet hours, and idempotent pre-meetup reminders.

## 2. Project Context
Timely alerts (`Join requests/approvals`, `Schedule/Venue edits`, `Cancellations`, `T-24h` & `T-2h` reminders, `T+2h` feedback prompt, `Connections`, `Muted-aware Chat pushes`) directly drive Pune real-world attendance and prevent flaking (`PRD §14.11 & §25`).

## 3. Documents to Read First
- `docs/product/PRD.md` (§14.11 Notifications, §16 AC-5)
- `docs/technical/TRD.md` (§6.2 #11, §11.1)
- `docs/technical/BACKEND_SCHEMA_API.md` (§4.8 Tables 21–23, §11.8 Endpoints, §15 Rules)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-037`)

## 4. Objective
Implement `NotificationsModule` (`7` REST endpoints, Expo Push adapter with stale-token cleanup, `23:00–07:00 IST` quiet hours, `@OnEvent` domain listeners across all activity/connection/chat/community triggers, and idempotent `T-24h`, `T-2h`, `T+2h` Scheduler workers).

## 5. Exact Scope
- `NotificationsController` & `NotificationsService`:
  - `GET /api/v1/notifications` (`category=all|activities|requests|communities`, cursor + total `unreadCount`).
  - `POST /api/v1/notifications/:id/read` (owner check + idempotent), `POST /read-all`.
  - `GET / PATCH /api/v1/notifications/preferences` (`push_*`, `email_cancellations_alerts`, `quietHoursEnabled`).
  - `POST /api/v1/notifications/device-tokens` (re-associates token cleanly if device changes user account!), `DELETE /device-tokens/:token`.
- `PushDispatcherService`: Injectable `ExpoPushAdapter` (using `expo-server-sdk` or REST API behind interface for clean testing), respects user category preferences AND **`Asia/Kolkata` (`IST`) Quiet Hours (`23:00–07:00`)** holding non-urgent pings while **bypassing quiet hours strictly for `ACTIVITY_CANCELLED` / urgent `SCHEDULE_UPDATED` / Safety**! Automatically marks `push_tokens.is_active = FALSE` on `DeviceNotRegistered`.
- `NotificationEventListener`: Subscribes cleanly to `@OnEvent` events from `ActivitiesService`, `ConnectionsService`, `MessagingGateway`, and `ModerationService` (respecting `conversation_members.muted_until` on chat pushes & omitting connected active WS socket hints if applicable cleanly!).
- `ReminderSchedulerService`: `@Cron('*/5 * * * *')` querying due upcoming `PUBLISHED/FULL` plans at `T-24h`, `T-2h` & completed plans at `T+2h`, checking `reminder_24h_sent_at IS NULL` / `reminder_2h_sent_at IS NULL` / `feedback_prompt_sent_at IS NULL` and updating atomically so **zero duplicate reminders** ever dispatch!

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/notifications/`, `activities/`, `connections/`, `messaging/`, `migrations/0003_0005`.

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/notifications/*` (`notifications.module.ts`, `controller.ts`, `service.ts`, `push-dispatcher.service.ts`, `event-listener.ts`, `reminder-scheduler.service.ts`, `adapters/expo-push.adapter.ts`, `dto/*.dto.ts`)
- `apps/api/test/integration/notifications-reminders.spec.ts`

## 8. Implementation Requirements
- Remember **`Connection Declined`** must emit **ZERO** notifications (`APP_FLOW §12`, `PRD §14.8`)!
- Format `deep_link_path` deterministically (`/activities/${id}`, `/activities/${id}/participants?tab=requests`, `/notifications/reminder/${id}`, `/chat/${convId}`, `/connections?tab=received`).
- Verify IST clock boundaries accurately in unit tests (`UTC+05:30`).

## 9. UI/UX Reference Requirements
Support filter tabs (`All | Activities | Requests | Communities`) cleanly matching `SCR-NOT-01` & `SCR-SET-02`.

## 10. API and Database Requirements
Exact contracts for all `7` endpoints in `BACKEND_SCHEMA_API §11.8` (`notifications`, `notification_preferences`, `push_tokens`).

## 11. Validation Rules
Validate device token length `1–255` & `platform IN ('IOS','ANDROID')`.

## 12. Error Handling
Expo Push gateway failure logs safely without throwing inside async domain event handlers (`fire-and-isolate`).

## 13. Testing Requirements
- Real Postgres + mocked Expo Push suite verifying:
  1. `ReminderSchedulerService` run twice at `T-2h` sends **strictly 1** notification per guest (`reminder_2h_sent_at` prevents duplicates).
  2. During `23:30 IST`, regular `COMMUNITY_ACTIVITY` push is suppressed by `quiet_hours_enabled = TRUE`, while `ACTIVITY_CANCELLED` dispatches immediately + logs critical email hook!
  3. `DeviceNotRegistered` receipt deactivates `push_tokens.is_active = FALSE` automatically.
  4. Muted conversation (`muted_until > NOW()`) suppresses new chat push notification.
  5. Device token re-registration cleanly transfers ownership between accounts on same test phone.

## 14. Acceptance Criteria
All `7` notification APIs, quiet-hour math, muted chat suppression, and idempotent reminder schedulers pass cleanly.

## 15. Definition of Done
Integration tests green, lint & TS clean; update `TASK-037` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT send marketing/streak blasts or `"I'm Free"` pushes (`[Phase 2]`).

## 17. Completion Report
Report notification listeners & scheduler crons implemented, IST quiet-hours test output, token cleanup verification, and `PROGRESS_LOG.md` update.
