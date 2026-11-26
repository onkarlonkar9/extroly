# Development Prompt 15 — Backend Media Upload Pipeline (R2 + EXIF) (`TASK-009`)

## 1. Role
Act as a Senior Backend Security & Storage Engineer specializing in S3-compatible Cloudflare R2 uploads and image privacy hygiene.

## 2. Project Context
EXTROLY stores profile avatars and custom activity covers on **Cloudflare R2** using short-lived direct client presigned `PUT` URLs (`120s`) so image binaries never choke the NestJS API server, while strictly validating magic bytes and stripping GPS EXIF metadata (`TRD §13`, `BACKEND_SCHEMA_API §4.3`).

## 3. Documents to Read First
- `docs/technical/TRD.md` (§13 Media Architecture, §14 #5)
- `docs/technical/BACKEND_SCHEMA_API.md` (§4.3 Table 4 `media_assets`, §11.2 Media endpoints, §16 File Upload Security)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-009`)

## 4. Objective
Implement `MediaModule` (`POST /api/v1/media/presign`, `POST /api/v1/media/confirm`, orphan cleanup job) supporting S3 SDK R2 presigning, magic-byte validation, EXIF GPS removal verification, and strict asset ownership enforcement.

## 5. Exact Scope
- `R2StorageAdapter` using `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` behind an injectable `StorageAdapter` interface (easy local/mock testing).
- `POST /api/v1/media/presign`: Validate `purpose` (`AVATAR | ACTIVITY_COVER`), `mimeType` (`image/jpeg | image/png | image/webp`), `byteSize` (`1..5,242,880`), check Redis per-user upload rate limit, generate unguessable `uploads/{purpose}/{userId}/{uuid}.{ext}` key, insert `PENDING` `media_assets`, return `{ assetId, uploadUrl, publicUrl, expiresAt }`.
- `POST /api/v1/media/confirm`: Verify `asset.owner_user_id === req.user.sub`, verify object exists in R2 via `HeadObject` & range magic-byte header inspection matching MIME, inspect/strip EXIF GPS metadata (re-encoding safely or stripping APP1 markers via `sharp` / pure Node buffer inspector and re-uploading clean bytes if GPS EXIF detected!), update `exif_stripped = TRUE`, `status = 'ACTIVE'`.
- Scheduled `@Cron` cleanup job deleting/marking `ORPHANED`/`PURGED` unconfirmed `PENDING` rows older than `24 hours`.

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/media/`, `config/env.config.ts`, `migrations/0002_identity_media.sql`, and `@extroly/contracts`.

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/media/media.module.ts`, `media.controller.ts`, `media.service.ts`
- `apps/api/src/modules/media/adapters/r2-storage.adapter.ts`
- `apps/api/src/modules/media/utils/exif-sanitizer.ts`
- `apps/api/src/modules/media/dto/presign-upload.dto.ts`, `confirm-upload.dto.ts`
- `apps/api/test/integration/media.spec.ts`

## 8. Implementation Requirements
- Never accept raw client URLs or local filesystem paths inside DTOs (SSRF prevention).
- Export `MediaService.assertOwnedActiveAsset(assetId, userId, purpose)` cleanly so `ProfilesModule` (`TASK-013`) and `ActivitiesModule` (`TASK-023`) prevent IDOR asset hijacking.

## 9. UI/UX Reference Requirements
Supports `SCR-ONB-01`, `SCR-PRO-03` (`1024×1024` avatar), and `SCR-CRT-01` (`1600×900` cover).

## 10. API and Database Requirements
Contracts match `BACKEND_SCHEMA_API §11.2`: `POST /media/presign`, `POST /media/confirm`. Mutates `media_assets`.

## 11. Validation Rules
- Reject non-image MIME (`image/svg+xml`, `application/pdf`, `text/html`) with `400`.
- Reject `byteSize <= 0` or `> 5 MB` with `400`.
- Reject spoofed `.jpg` containing non-JPEG/PNG/WebP magic bytes with `400 INVALID_IMAGE`.

## 12. Error Handling
Return `403 ASSET_NOT_OWNED` if caller confirms another user's `assetId`; `404` if object missing in R2.

## 13. Testing Requirements
- Integration tests (using real Postgres `media_assets` + mocked R2 adapter with real JPEG binary containing synthetic GPS EXIF tags): verify presign key structure, magic-byte spoofing rejection, foreign owner `403`, and automatic removal of EXIF GPS tags on confirm!

## 14. Acceptance Criteria
1. Presigned `PUT` expires in `120s` and uses non-guessable UUID path.
2. Spoofed MIME / oversized uploads fail reliably with `400`.
3. Confirmed active asset guarantees zero embedded EXIF GPS coordinates.

## 15. Definition of Done
Unit + integration suite green, strict TS & lint clean; update `TASK-009` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT write mobile camera/crop UI (`TASK-014`).
- Do NOT commit R2 access keys or Terraform bucket scripts.

## 17. Completion Report
Report implemented Media endpoints, EXIF sanitization mechanism verified against sample JPEG fixture, and test results.
