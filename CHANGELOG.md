# Changelog

All notable changes to EXTROLY are documented here. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- Activity recurrence (`NONE`/`DAILY`/`WEEKLY`/`BIWEEKLY`/`MONTHLY`) with occurrence count on create/update, surfaced in activity detail.
- Image optimization: oversized uploads are downscaled to a 2048px long edge at confirm time.
- Admin panel routes and moderation features (hide/cancel activities, suspend/ban users, bulk refund).
- Connection suggestions on activity detail.
- Safety check-ins with escalation cron.
- Semantic (full-text) activity search route.

### Fixed
- `admin-ops.spec.ts` mocks aligned to service signatures.
- `mobile-consistency-audit.spec.ts` allows trademarked Google brand colors in `GoogleMark.tsx`.