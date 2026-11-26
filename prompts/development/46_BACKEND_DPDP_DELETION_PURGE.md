# Development Prompt 46 — Backend DPDP Account Soft-Delete & 14-Day Hard-Purge (`TASK-040`)

## 1. Role
Act as a Senior Data Privacy & NestJS Transactions Engineer implementing India DPDP Act 2023 & Apple App Store compliant account erasure.

## 2. Project Context
Users requesting deletion inside Settings (`SCR-SET-04`) must have their account **soft-deleted & anonymized immediately** (cancelling upcoming hosted plans with participant notifications, freeing joined spots cleanly, revoking tokens), followed by a **14-day hard-purge** erasing PII (`email`, `dob_date`, `password_hash`, `bio`, R2 media) while retaining scrubbed moderation/safety audit trails (`PRD §14.14 #15`, `TRD §7.4`, `BACKEND_SCHEMA_API §15 #5`).

## 3. Documents to Read First
- `docs/product/PRD.md` (§14.14 Rule #15, §22.1 DPDP Act)
- `docs/technical/TRD.md` (§7.4 Soft Deletion, Retention & DPDP Compliance)
- `docs/technical/BACKEND_SCHEMA_API.md` (§4.2 Table 1 `users`, §11.1 `DELETE /users/me`, §15 #5, §16 Data Retention)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-040`)

## 4. Objective
Implement `AccountDeletionService` (`DELETE /api/v1/users/me`) and scheduled `@Cron` `HardPurgeService` performing immediate transactional anonymization + cascade cleanups and 14-day permanent PII scrubbing.

## 5. Exact Scope
- `DELETE /api/v1/users/me` inside `UsersController` (`UsersModule`):
  - Requires verified current password (`Argon2id.verify` -> `401 WRONG_PASSWORD` if incorrect).
  - Runs ACID DB transaction:
    1. Marks `users.status = 'DELETED'`, `deleted_at = NOW()`, `hard_purge_at = NOW() + INTERVAL '14 days'`.
    2. Revokes all `user_sessions` (`revoked_at = NOW()`, `revoke_reason = 'DELETED'`) & deletes `push_tokens`.
    3. Resets `user_profiles`: `display_name = 'Deleted User'`, `bio = NULL`, `avatar_asset_id = NULL`. Marks owned `media_assets` `'ORPHANED'`.
    4. Queries caller's active upcoming hosted plans (`PUBLISHED | FULL | IN_PROGRESS`): sets `status = 'CANCELLED'`, `cancellation_reason = 'HOST_ACCOUNT_DELETED'`, expires `PENDING` requests, marks Group Chats `READ_ONLY`.
    5. Queries caller's upcoming confirmed participations (`role = 'PARTICIPANT'`): marks `status = 'LEFT'`, decrements `activities.joined_count` (`reopening FULL -> PUBLISHED` cleanly!), removes from `conversation_members`.
    6. Deletes active `user_connections` & withdraws `PENDING` `connection_requests`, locks existing 1:1 `DIRECT` chats.
  - Post-commit: flags active access token `jti` in Redis `auth:revoked:jti:*` + emits `activity.cancelled` async event for affected guests!
  - Returns `{ scheduledPurgeAt, cancelledHostedCount }`.
- `HardPurgeService` (`@Cron('0 3 * * *')` daily IST off-peak + exported runnable service method for integration tests):
  - Finds `users WHERE status = 'DELETED' AND hard_purge_at <= NOW()`.
  - Replaces `email` cleanly with deterministic non-PII sentinel `deleted_<uuid>@purged.extroly.invalid`, overwrites `password_hash = 'SCRUBBED'`, sets `dob_date = NULL`, triggers R2 storage deletion (`StorageAdapter.deleteObject`) for marked `'ORPHANED'` `media_assets` -> updates status `'PURGED'`, nullifies old `notifications` payloads if containing PII!

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/users/`, `auth/token.service.ts`, `activities/`, `messaging/`, `media/`, and `migrations/0002_*.sql`.

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/users/users.module.ts`, `users.controller.ts`, `account-deletion.service.ts`, `hard-purge.service.ts`, `dto/delete-account.dto.ts`
- `apps/api/src/modules/media/media.service.ts` (add internal R2 delete helper for purged assets)
- `apps/api/test/integration/account-deletion-dpdp.spec.ts`

## 8. Implementation Requirements
- Keep FK integrity intact on historical `messages` (`sender_id` remains linked cleanly showing `'Deleted User'` or `NULL` without breaking past activity group histories!) and `moderation_actions` / `reports`.
- Preserve `BANNED` email lock prevention: do not allow actively `'BANNED'` users to abuse `DELETE /users/me` to escape bans cleanly (return `403` on banned self-delete -> must go through support!).

## 9. UI/UX Reference Requirements
Matches `SCR-SET-04` Delete Account warning copy cleanly (`scheduledPurgeAt`, `cancelledHostedCount`).

## 10. API and Database Requirements
Exact contract `DELETE /api/v1/users/me` (`BACKEND_SCHEMA_API §11.1`).

## 11. Validation Rules
Require non-empty `password`; optional `reason <= 240` chars (save anonymized statistical exit count only, zero PII!).

## 12. Error Handling
Wrong password rejects `401 WRONG_PASSWORD` leaving all rows completely untouched.

## 13. Testing Requirements
- Real Postgres+Redis integration suite (`account-deletion-dpdp.spec.ts`):
  1. Wrong password rejects `401` with `0` mutations.
  2. Valid delete sets `display_name = 'Deleted User'`, cancels upcoming hosted activity (`notification` emitted), leaves joined `FULL` activity releasing spot cleanly to `PUBLISHED`, revokes sessions + JTI immediately.
  3. Simulating `hard_purge_at <= NOW()` and invoking `HardPurgeService.runPurge()` scrubs `email`, `dob_date = NULL`, `password_hash = 'SCRUBBED'`, and calls R2 delete adapter on orphaned avatars cleanly!
  4. Verify historical chat messages & `moderation_actions` stay structurally unbroken after purge.

## 14. Acceptance Criteria
Complete immediate soft-delete cascade + 14-day PII hard-purge verified under real Postgres FKs.

## 15. Definition of Done
DPDP integration tests pass `100%`, lint & TS clean; update `TASK-040` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT implement `SCR-SET-04` mobile screens here (`TASK-043`).

## 17. Completion Report
Report deletion cascade & purge worker details, FK preservation proof, mocked R2 cleanup verification, and test results.
