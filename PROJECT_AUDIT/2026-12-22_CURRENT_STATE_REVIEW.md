# EXTROLY current-state project review

**Review date:** 22 December 2026  
**Scope:** Mobile UI and navigation, API, database, admin console, environment and deployment configuration, test inventory, product docs, and competitor positioning.  
**Method:** Repository-wide inventory and static review of application, database, configuration, product and design docs, plus deeper source traces of authentication, payments, deployment, and navigation. This was not a line-by-line review of every source file. Follow-on work has updated OAuth signup and Render configuration/documentation in the workspace. No tests, builds, migrations, or deployments were run. Findings should be verified before release.

## Executive view

EXTROLY has a substantial implementation: an Expo/React Native app, a modular NestJS API, a PostgreSQL/PostGIS data model, Redis-backed services, a Vite operations console, shared Zod contracts, and a large set of user and moderator flows. The codebase is much further along than several older audit documents describe.

The product has enough features for a Pune pilot. The next investment should go to launch safety and measuring whether people actually attend plans and return. The payment lifecycle and credential exposure remain unresolved. OAuth and Render changes in the workspace still need verification:

1. Google signup could bypass the date-of-birth and explicit consent path used by email signup; the code has since been updated, pending verification.
2. Checkout verification, provider-backed refunds, and guarded UPI payouts are implemented in source. Paid bookings remain disabled until pending-seat reservations and late-payment handling are complete.
3. The Render blueprint and deployment guide have been updated to match production validation; a clean deployment is still unverified.
4. A tracked test environment file was staged for deletion and contains a credential-shaped Redis token. If it is genuine, revoke it; removing the file from the current tree does not remove it from Git history. An earlier deployment guide also contained database and JWT credential-shaped values; rotate them if they were active.

There is also a clear navigation conflict: product documents specify Inbox as tab four, while the running app shows Groups there and routes that tab to the community directory.

## Repository map

- Mobile: Expo SDK 58, React Native, Expo Router, native Mapbox, native Google sign-in, app state and query caching. The app contains authentication, onboarding, activity discovery/creation, maps, chat, communities, profiles, safety, settings, spontaneous plans, bookings, and host tools.
- API: NestJS modular monolith with 22 feature modules, REST and Socket.IO, PostgreSQL/PostGIS, Redis, media storage, email, moderation and admin operations.
- Database: 55 Drizzle table declarations and 18 forward migrations. Includes identity, social, activity, spatial, messaging, safety, consent, payment, and operations data.
- Admin: React/Vite internal console for users, reports, moderation, verification, host trust, operations, and aggregate analytics.
- Contracts: shared TypeScript/Zod schemas and API types used across apps.
- Visible source inventory: 208 mobile source files, 214 API source files, 16 admin source files, and 14 contract source files. The API test tree has 37 files, mobile has 14 test/spec files, and admin has none. These are file counts, not a measure of test coverage or passing status.

## Existing strengths

- Authentication uses Argon2 password hashes, short-lived access tokens, rotating refresh sessions, and refresh-token replay detection.
- The API has centralized validation, role guards, structured logging with redaction, and explicit production environment checks.
- Activity participation and account deletion use database transactions; account deletion has a scheduled hard-purge path.
- Media uploads are presigned, ownership checked, size/MIME checked, and images are re-encoded to strip metadata before public use.
- Safety, blocking, reporting, moderation, push notifications, realtime chat, and spatial discovery have real API and mobile implementations.
- The test tree includes API integration/e2e coverage for age-gate email signup, token replay, block isolation, account deletion, chat delivery, and PII logging. These strengths do not cover the OAuth-consent and live payment gaps called out below.

## Findings by priority

### P0 — Google signup age and consent parity (implemented; verify)

**Status:** Implemented in source; not yet run through tests or a device signup.

Email registration checks that the user accepted the terms/privacy notice and safety guidelines before submission. The separate Google button did not depend on those controls. On the API, a newly created OAuth account got current timestamps for terms and privacy acceptance, but no date of birth and no versioned legal-consent record.

That created inconsistent account state and allowed a new Google account to skip the app’s intended 18+ gate. Signup mode now collects DOB and required checkboxes before account creation, sends these facts to the API, and writes the versioned consent record in the same transaction. Existing-account sign-in remains separate. Verify with focused API tests and a device signup before release.

Evidence: mobile signup screen; Google OAuth service and account repository.

### P0 if exposed to live users — Paid checkout, refunds, and payouts are not production safe

The checkout path has since been hardened: confirmation now requires the submitted order ID to match the order stored on the booking, verifies the signature against that stored ID, and fetches Razorpay payment status, order ID, amount, and currency before fulfillment. Production paid bookings now default to disabled while the remaining money lifecycle is completed.

The webhook now requires its secret, verifies the original request bytes, fetches the captured payment from Razorpay, and uses the same transaction as checkout confirmation so participants and activity chat are updated consistently. Duplicate confirmation does not apply those effects twice. Pending orders still do not reserve seats, so a late captured payment can encounter a capacity change; native checkout also remains a manual payment-ID/signature fallback.

Refunds now go through Razorpay and remain pending until the provider reports processing. Emergency safety refunds use the same provider-backed path, and local booking state records pending and failed outcomes. Payout accounts are reset to unverified, an admin can verify UPI destinations, and settlement requires an actual entered UTR after transfer. Bank payouts remain unavailable because the app stores only partial bank details. Existing paid bookings previously marked refunded by local-only code are migrated to `REFUND_REQUESTED` / `UNVERIFIED` for manual reconciliation; no provider refund is inferred for those historical rows.

Razorpay’s integration guidance says to calculate payment verification with the order ID retrieved from the server and separately verify payment status; webhook signatures use the raw request body. See [Razorpay payment verification](https://razorpay.com/docs/payments/payment-gateway/quick-integration/integration-steps/) and [Razorpay webhook guidance](https://razorpay.com/docs/webhooks/).

Recommendation: keep paid experiences behind the disabled production feature flag until pending seats are reserved, late-payment handling safely refunds or reconciles, native checkout is supported, and payout details are verified before settlement. Provider-backed refund retries now use stable booking-scoped receipts; use sandbox verification for replay, mismatched order, amount, duplicate webhook, capacity race, refund failure, and retry before enabling live paid bookings.

### P0 — Render production setup needs a clean deployment check

The previous Render blueprint set EMAIL_PROVIDER to console, which the production environment validator rejects. The updated blueprint selects Resend and declares its API key, sender address, Google OAuth client IDs, CORS origins, and required R2 settings. It generates JWT secrets, runs migrations before API startup, and uses the API readiness endpoint as its health check.

Provide the production dependency values through Render, then verify migration and health-check behavior with a clean deployment. For existing services, newly added sync-false variables must be added in the Render dashboard.

Evidence: render.yaml and apps/api/src/config/env.config.ts.

### P0 — Credential-shaped token in Git history

The current Git status shows a staged deletion of apps/api/.env.test. Its tracked versions contain hosted database and Redis URLs with embedded passwords, a non-placeholder Upstash Redis REST token, and non-placeholder JWT secrets. Earlier revisions also contain a Neon connection string and JWT secrets in the Render quick-start, plus a private Mapbox downloads token in the mobile env example. These current-file values have been replaced with placeholders, and `.gitignore` now excludes all `.env.*` files except explicitly named examples; the staged deletion remains untouched. Treat the historical values as exposed if they were active: rotate the database credentials, Redis credentials, JWT signing secrets, and Mapbox downloads token. A local scan found five reachable historical revisions of apps/api/.env.test and older commits of the other affected files. No credential values are reproduced here.

The actual apps/mobile/.env file remains ignored and untouched. The local apps/api/.env file is ignored; its JWT access and refresh secrets have since been independently regenerated without printing their values. Updating local secrets does not change Render or remove historical blobs. A history rewrite remains a separate destructive operation that needs coordination with other clones and any active branches.

Keep actual environment files ignored, use placeholders in example files, and add a secret scan to CI.

### P1 — Restore product-approved Inbox navigation or update the product decision

The PRD and app-flow document specify Home, Explore, Create, Inbox, Profile. The app's five-tab bar displays Groups as the fourth item and opens the community directory; a separate Inbox route exists but is not in the primary tab bar. Current navigation tests assert Groups, which means tests now reinforce the implementation rather than the documented product decision.

For an activity-led friendship app, unread activity chats and direct messages are core follow-through after joining a plan. Restore Inbox in tab four and keep Groups discoverable from Explore/Home/Profile, or explicitly approve a product change and update the PRD, app flow, design index, and tests together.

Evidence: docs/product/PRD.md section 21, docs/product/APP_FLOW.md, mobile tabs layout, and BottomTabBar.

### P1 — Admin refresh tokens are stored in browser storage

The admin client stores access and refresh tokens in localStorage or sessionStorage. A script injection bug can read these tokens, including the longer-lived refresh token. Review a same-site secure-cookie/BFF session design, or reduce the scope and lifetime of browser-stored credentials. Add admin authorization and session-expiry tests when choosing the design.

Evidence: apps/admin/src/lib/api.ts.

### P1 — Proxy-aware rate limits are not configured in bootstrap

The rate-limit guard keys requests using request.ip. The API README says Express trust proxy must be configured behind a proxy, but the shared bootstrap does not configure it. On a hosted reverse-proxy deployment, the service may see the proxy address for many users and rate-limit them together. Set the trust boundary according to the hosting provider and test both forwarded client addresses and spoofed forwarding headers.

Evidence: apps/api/src/bootstrap.ts, apps/api/src/common/guards/rate-limit.guard.ts, and apps/api/README.md.

### P1 — No behavioral discovery-to-repeat funnel is visible in the app

The admin console has aggregate operational analytics and a database-derived account/profile/participation summary. A search of app/API code did not find a product event pipeline for activity detail views or a reliable cohort funnel through confirmed join, attendance, and repeat attendance. Without those steps it will be hard to tell whether UI changes improve the product loop.

Start with a minimal, privacy-conscious first-party event model and a small dashboard for signup → profile ready → view plan → join → attend → return within 30 days. Avoid capturing message contents or precise user-location history for this funnel.

### P1 — Native mobile requires a development build and still needs device verification

Mapbox and native Google sign-in require an Extroly development build. Expo Go cannot load these native modules. Metro starts the JavaScript bundle, but does not update native libraries already compiled into the installed APK. The progress log still lists live Maestro and device-level accessibility/performance checks as outstanding.

Make the dev-client requirement prominent in onboarding for contributors, provide a repeatable build/install script, and run Android and iOS smoke flows against the actual native build. Include Google sign-in, consent/age gate, activity join/chat, blocked-user/report, and account deletion.

Evidence: mobile README, app config, TRD and docs/planning/PROGRESS_LOG.md TASK-045/TASK-046.

### P2 — Older audit documents contradict current code

The December 5 audit reports missing database migrations, map, messaging, communities, and safety work that is now present in the tree. A strategic document from December 3 says the map and messaging are not started, while the current app/API have these modules and flows. The implementation tracker even has a December 2024 update date. These documents should be marked historical or replaced with a current verified tracker so people do not repeat completed work.

### P2 — Admin quality gates lag behind the rest of the project

There are no admin test files, and no checked-in CI workflow was found. The repository has typecheck/lint/test commands, but without CI there is no consistent merge gate. Add admin component/API-client tests and run typecheck, lint, test, and build in CI. Keep native device workflows as a separate Android/iOS release gate.

## Product and competitor comparison

| Product | What it does well | Implication for EXTROLY |
|---|---|---|
| [Vouch Social](https://vouchsocial.in/make-friends) | Direct India/Pune friendship competitor; starts with friends-of-friends and a friend’s vouch, and requires verified phone numbers. | Trust and social proof are core parts of discovery. EXTROLY can differentiate with activity-first discovery and safer public plans, then add vouch/host trust if pilot data shows it helps. |
| [Bumble BFF](https://bumble.com/newsroom/en_US/bff-groups-discovery) | One-to-one discovery, searchable interest groups, messaging and event planning. | Groups are a proven discovery surface. Keep group discovery attached to real activity schedules and participation rather than building a broad social feed first. |
| [Meetup](https://www.meetup.com/) | Local groups, recurring interests and organizer-led events. | Reliable recurring hosts and calendars create repeat behavior. A focused Pune series for book clubs, walks, board games or sport could build stronger habit than more filters. |
| [Playo](https://playo.co/about) | Sports community, finding players, venue discovery and booking. | A category-specific player/venue loop can be very concrete. EXTROLY should let sport be one strong category without becoming a venue-booking directory. |
| [District](https://www.district.in/) | Large-scale discovery and transactions for outings, events and activities across India. | It competes for event inventory and booking intent, not primarily for friendships. EXTROLY should win on who attends, host reliability, small-group comfort and repeat circles. |

The clearest position is: **find a small, safe local plan to join; meet people through doing something together; return to the same circle.** Vouch is the closest direct competitor in Pune. The others are useful comparisons for group discovery, event supply, or sports operations.

## Recommended next development

### First: launch-readiness batch

1. Verify OAuth signup parity for DOB and explicit/versioned consent.
2. Remove or disable the paid flow in production until provider lifecycle is complete.
3. Verify the updated Render production environment with a clean deployment.
4. Rotate the tracked Redis credential if genuine and add secret scanning.
5. Align the tab bar with the approved Inbox decision.
6. Add targeted regression tests, CI gates, and native-device smoke runs.

### Then: pilot the core loop in a few Pune neighborhoods

The PRD already recommends starting in 3–4 neighborhoods with recurring anchor plans. Follow that constraint before adding more broad feature areas. Seed reliable weekly activities and a small host cohort, then track the full join-to-attendance-to-repeat path.

Once the pilot has data, test these feature bets:

- **Repeat-circle series:** a host can now start a fresh draft from a completed plan with its previous details and a future weekly time; the host must confirm the venue is still public. A full series model with attendee following and recurring notifications remains a later feature.
- **First-meet confidence card:** standardize what participants want to know before joining—public venue, exact meeting instructions after confirmation, cost, pace/skill level, host history and group size.
- **Attendance-based trust:** use check-in/host completion to distinguish a reliable host from a profile with only self-entered claims. Keep the signals explainable and appealable.
- **Waitlist and cancellation automation:** improve the existing lifecycle with clear claim windows and timely push messages, measured by recovered seats and no-show rate.

## Review limitations and workspace state

This was a static code/document review. I did not run tests, builds, migrations, deployments, or the app on a device. The existing staged .env.test deletion was preserved. Payment and consent findings should be reproduced with focused tests before release decisions.
