# EXTROLY Full Product and Engineering Audit

**Review date:** 22 December 2026  
**Planning policy:** `planning=deep`, `context_depth=dependency`, `verification_depth=static`, `delegation=none`; reason codes: `full-repository`, `cross-stack`, `product-and-revenue`.  
**Goal:** identify what to keep, what blocks a safe launch, where the product loses to competing products, and what to build next to grow repeat real-world participation and revenue.

## How to read this audit

This review inventories every mobile route file, admin route, API module/controller, database declaration, and SQL migration. It combines those inventories with source inspection of the main user journeys, payments, analytics, auth, notification, safety, and deployment boundaries, plus repository-wide searches for placeholders, hard-coded UI colors, CI, and test coverage.

It is a static repository audit. I did not run the app, tests, typecheck, lint, builds, migrations, or a deployment. I also did not inspect every statement of every source file manually; the route/module inventory is exhaustive, while deeper review is concentrated on high-impact flows and cross-cutting code. Live provider credentials, production data, Android/iOS behavior, accessibility with assistive technology, and actual competitor usage cannot be proven from source.

## Executive assessment

Extroly is a broad, real implementation, not a prototype. The repository has authentication, local discovery, activity creation and participation, map discovery, chat, communities, safety/moderation, host tools, paid-experience code, an operations console, and a shared Postgres/PostGIS model.

The largest product risk is focus. The product has many features but its strongest promise is one loop: **find a local plan, feel safe joining, attend, and come back with the same people**. The largest engineering risks are the unverified production money lifecycle, exposed credential history, misleading growth metrics, and missing durable measurement of attendance and repeat behavior. Adding AI before those are fixed would make activity harder to measure, not more competitive.

### Immediate release blockers

1. **Keep paid bookings disabled in production.** `PAID_BOOKINGS_ENABLED` defaults to `false`. The source review found hardened Razorpay confirmation and provider-backed refund paths, but pending bookings do not reserve seats and late captured payments still need safe reconciliation. Native payment confirmation is not a complete provider-driven flow. Do not count this as a revenue channel until the lifecycle is verified end to end.
2. **Resolve historical secrets.** The working tree has a staged deletion for `apps/api/.env.test`; tracked historical versions contain credential-shaped Redis/database/JWT material. A deletion from the current tree does not remove it from Git history. Revoke any value that was live, rotate affected credentials, and scan history before making the repository public or sharing it.
3. **Verify production deployment and native builds.** Render configuration is present, but a clean live migration and health check were not verified in this audit. Google sign-in and Mapbox require the Extroly development build; Metro bundling in Expo Go is not evidence that native modules are installed.
4. **Repair measurement before growth spending.** Admin metrics currently label all-time database counts as an activation funnel and count future/cancelled plans in a “7d active meetups” metric. There is no behavioral event path from plan view to join, attendance, and repeat attendance.

## Repository inventory

| Area | Source evidence |
|---|---|
| Mobile | 87 Expo Router `.tsx` files: 82 page routes plus 5 layouts. Native app uses Expo SDK 58, React Native 0.88, Expo Router, TanStack Query, Zustand, Mapbox, Google native sign-in, and a custom theme. |
| API | 22 NestJS modules, 28 controllers, and 197 HTTP route decorators. REST and Socket.IO share the Nest API. |
| Database | 55 Drizzle `pgTable` declarations across six schema files and 18 forward SQL migrations. Postgres/PostGIS and Redis are core dependencies. |
| Admin | 24 browser routes including login, implemented in 8 page source files. React/Vite, shared contracts, API client, operational dashboards. |
| Contracts | Shared enums, DTOs, error codes, and Zod schemas for the app/API boundary. |
| Automated coverage inventory | 37 API test files, 14 mobile test files, 10 Maestro flow files, and no admin test files. Maestro files are present; execution was not verified. |
| CI/deployment | Render and Docker configuration exist. No checked-in GitHub workflow was found in the repository inventory. |

The root README and `docs/technical/BACKEND_SCHEMA_API.md` describe an older 27-table/79-route scope. That no longer matches 55 table declarations and 197 API route decorators. The product flow document also calls out 47 canonical screens, while the current app contains 82 page route files. These counts use different definitions, but the docs need a current source-of-truth inventory.

## Product and competitor comparison

The public sources below were checked on 22 December 2026. They document product capabilities, not market share, retention, or Pune demand.

| Product | Observed product strength | Extroly gap or opportunity |
|---|---|---|
| [Vouch Social](https://vouchsocial.in/) | Friend-of-friend discovery, personal vouches, verified phone numbers, and hosted hangouts; its public site lists Pune. | Extroly has activity hosts, attendance history, email verification, and user verification, but the identity schema has no phone field or SMS verification flow. Compete on safe activity intent and trustworthy host history; test phone verification only if local users say it reduces concern. |
| [Bumble BFF](https://support.bumblebff.com/hc/en-us/articles/33949872719773-Using-the-Discover-page) | People and interest-group discovery; group spaces can organize events and shared calendars. | Extroly has people discovery, communities, posts, invites, and activity plans. It lacks a first-class recurring series/calendar that follows a circle across events. Keep actual plans central rather than building a broad feed. |
| [Timeleft](https://timeleft.com/how-it-works/) | Recurring curated social experiences, small-group matching, public venues, and event chat. | Extroly is peer-hosted and open-choice. It does not offer an operator-curated “show up and meet a small group” product. Test a manually curated weekly dinner/walk in one neighborhood before building automated compatibility matching. |
| [Meetup](https://help.meetup.com/hc/en-us/articles/40507261509645-Can-I-organize-a-Meetup-group-for-free) | Local interest groups and recurring organizer-led events. Eligible first-time organizers can start on a limited Starter offer. | Extroly has community and host tools, but no actual series/follow-calendar workflow. A quick “Host it again” draft has been added in source; it is not a full series system. |
| [Partiful](https://partiful.com/) | Low-friction invitation pages, RSVP tracking, guest visibility, comments, and shared photos. | Extroly now creates plan-linked invite codes and reports their redemption in source. A deployed web fallback, verified app links, share-send/open tracking, and channel-level attribution are still missing. |
| [Playo](https://playo.co/about) | Sports player discovery, venues, bookings, and activity management. | Extroly has sports plans and player discovery, but does not provide sports venue inventory/booking. Keep venue integration as a partner option, not a prerequisite for the friendship loop. |
| [District](https://www.district.in/) | Broad going-out discovery and booking across dining and events in India. | Extroly cannot win on catalog breadth. Its advantage should be the social context, small groups, host reliability, and repeat circles around a plan. |
| [Strava](https://support.strava.com/en-us/articles/15401736-how-do-group-challenges-work-on-strava) | Club identity and shared group challenges with visible progress. | Extroly does not have a shared activity/challenge progression loop. Add lightweight circle milestones only after event attendance and repeat attendance are measured; avoid fitness-style gamification as a substitute for real participation. |

**Recommended position:** “Find a small, welcoming Pune plan to join. Meet through doing something together. Return to the same circle.” Do not compete with dating apps on profile volume or ticketing apps on inventory breadth.

## Page-by-page mobile route inventory

The app has 82 page routes. The names below use dynamic IDs as route parameters; they are not separate routes for every ID.

| Journey | Routes inventoried | Audit focus |
|---|---|---|
| Auth | `/(auth)/forgot-password`, `/(auth)`, `/(auth)/reset-password`, `/(auth)/sign-in`, `/(auth)/sign-up`, `/(auth)/under-18`, `/(auth)/verify-otp`, `/(auth)/welcome` | Email OTP, Google native/web branches, age/legal consent parity, recovery and account-state routing. Google native flow needs a development build and real OAuth console settings. |
| Onboarding | `/(onboarding)/about-you`, `/(onboarding)/interests`, `/(onboarding)/neighborhood`, `/(onboarding)/preview` | Profile completeness, interest and neighborhood setup, permission timing, and completion event definitions. |
| Main tabs | `/(tabs)`, `/(tabs)/explore`, `/(tabs)/create-trigger`, `/(tabs)/inbox`, `/(tabs)/profile` | Tab 4 is now Inbox per the PRD. Communities remain reachable from `/communities`; the old Groups tab route redirects there. |
| Activity creation | `/activities/create`, `/activities/create/preview`, `/activities/create/step-1`, `/activities/create/step-2`, `/activities/create/step-3` | Draft recovery, date/venue validation, public venue confirmation, cost clarity, capacity, join rule, and final publish. No recurring series. |
| Activity management | `/activities/:id`, `/activities/:id/check-in`, `/activities/:id/directions`, `/activities/:id/edit`, `/activities/:id/participants`, `/activities/:id/recap`, `/activities/:id/review` | Join/leave/waitlist, check-in, host roster, private location reveal, feedback, cancellation and invite flow. Waitlist promotion does not emit a clear notification to the promoted user. |
| Bookings | `/bookings`, `/bookings/:id` | Paid booking and refund UX exists, but backend production gate remains off pending lifecycle completion. |
| Messaging | `/chat/:threadId`, `/chat/:threadId/details`, `/chat/new`, `/(tabs)/inbox` | Realtime delivery, retry state, membership safety, blocking, unread state, and discoverability. Inbox is the fourth primary tab with an unread badge. |
| Collections | `/collections`, `/collections/:id` | Saved plan collections and empty/edit states. |
| Communities | `/communities`, `/communities/:id`, `/communities/create`, `/communities/edit` | Directory, joins, management, posts, moderation, and activity connection. The directory is separate from Inbox so chat coordination stays easy to reach. |
| Connections | `/connections` | Search, connection lifecycle, and profile entry. |
| Experience discovery | `/experiences`, `/experiences/:id` | Paid experience browsing and detail; transaction safety and inventory must be complete before public rollout. |
| Categories | `/explore/categories` | Category discovery and navigation to filtered plans. |
| Host tools | `/host/:hostId`, `/host/dashboard`, `/host/earnings`, `/host/experiences/create`, `/host/guests/:activityId`, `/host/payout-settings`, `/host/schedules` | Host application, experience creation, guest check-in, earnings and payout details. Payout controls are intentionally guarded; confirm KYC/data minimization and provider settlement before launch. |
| Invites | `/invites`, `/invites/:code`, `/invites/rewards` | Referral sharing, redemption, rewards, and attribution. No complete acquisition channel reporting is visible. |
| Notifications | `/notifications`, `/notifications/reminder/:activityId` | Push/inbox reminders, deep links, preferences, and post-promotion notification behavior. |
| People | `/people/search`, `/people/:userId` | Search, profile, connect, report, and block. Phone verification and vouch graph are absent. |
| Profile | `/profile/edit`, `/profile/my-activities`, `/profile/reviews` | Profile quality, upcoming/created/past plans, reviews and repeat actions. |
| Safety | `/safety`, `/safety/blocked-users`, `/safety/emergency`, `/safety/meet-safely`, `/safety/moderation-status`, `/safety/report` | Safety information, reporting, blocking, emergency resources, moderation tracking, and privacy. Actual end-to-end response operations need production evidence. |
| Saved | `/saved` | Saved-plan return loop and empty state. |
| Settings | `/settings`, `/settings/about`, `/settings/active-sessions`, `/settings/appearance`, `/settings/change-password`, `/settings/delete-account`, `/settings/help`, `/settings/notifications`, `/settings/privacy`, `/settings/support` | Privacy, sessions, account lifecycle, accessibility, theme, support and consent. Appearance option taps save the theme immediately, then still show a Save button; clarify the interaction. |
| Spontaneous plans | `/spontaneous`, `/spontaneous/quick-plan` | Opt-in availability, expiry, neighborhood disclosure, quick plan creation, and safety. This should remain subordinate to core scheduled plans until retention is proven. |
| Verification | `/verification` | Member/host verification submission and status. Review data minimization and how verification signals are explained to users. |

### UI and design system

**Strengths:** a shared theme provider, light and dark palettes, centralized typography/spacing/radii/motion, accessibility-oriented hit targets, reduced-motion support, screen-level test IDs, loading/empty/error components, and contrast tests are present. The codebase is mostly token-driven; repository search found few ad hoc color declarations outside the token system.

**Gaps to address:**

- **Completed in source:** Align Tab 4 to the PRD's Inbox decision; keep Communities as a distinct destination and preserve legacy inbox/groups links with redirects.
- Replace the activity Share text-only action with an actual deep link, web fallback, and attribution. This is a direct invitation growth loop.
- Audit long-form text, font scaling, talkback focus order, screen-reader announcements, and reduced motion on real Android/iOS devices; source-level test IDs cannot prove usability.
- Add a full content and translation review for English/Marathi/Hindi before city expansion; user-entered plan text is not a substitute for localized interface content.
- Review `AppearanceSettingsScreen`: selecting a theme currently persists immediately while a separate Save action remains.
- Reconcile design docs that say light-only with working dark/system preference support.
- Add privacy-safe empty states and “first plan near you” acquisition paths for new neighborhoods where inventory is low.

## Backend, database, and operations audit

| Area | Implemented | Main gap / next work |
|---|---|---|
| Auth and users | Email/password, OTP verification/recovery, Google OAuth, refresh rotation/replay detection, DOB/consent, account deletion and scheduled purge. | No phone/SMS identity path. Validate age/consent parity and production OAuth configuration on both platforms. Admin browser refresh tokens remain in local/session storage. |
| Profiles/interests/locations | Profiles, interest setup, neighborhood selection, map/discovery support. | Measure profile completion to first attended plan, not only onboarding timestamps. Avoid adding precise background location for growth. |
| Activities | Create/edit/cancel, approval joins, capacity constraints, waitlist, invitations, check-in, feedback, activity chat, scheduled lifecycle. | Waitlist promotion currently confirms the next person directly but does not emit an obvious user notification or time-limited claim. Add transactional promotion + notification/outbox + claim deadline. Full recurring series and follow are absent. |
| Discovery and saved plans | Feed, map, category, people, saved plans/collections. | No server-side activity-view-to-join funnel. Text-only share action loses the discovery surface. |
| Messaging | REST/Socket.IO, Redis adapter, membership state, retries/read receipts and block checks. | Verify in multi-instance production and test reconnect/replay. Check logs remain low-PII in production. |
| Notifications | Push/inbox, preference controls, scheduled reminders, Expo push receipt processing. | Notification delivery needs outcome metrics; waitlist promotion is a current missed event. Durable outbox should protect critical notifications from process loss after database commit. |
| Communities/social | Communities, membership, posts, likes/comments, connections, invites, profile discovery. | Clarify whether community discovery is primary navigation or contextual. Add group recurring calendar and lightweight host/member follow only after evidence. |
| Safety/moderation | Reports, blocks, moderation queue, verification, emergency flows, audit logs, host trust. | Staffing/escalation SLAs and report-resolution outcomes are operational, not proven by code. Keep human review for enforcement and AI assistance. |
| Paid experiences | Razorpay order/signature/provider verification, webhook, refund statuses, payout controls, booking and host screens. | Production paid flag defaults off. No pending-seat hold/late payment reconciliation; device checkout and live provider paths need sandbox and then controlled production verification. |
| Admin analytics | Growth, activity, bookings/revenue pages and operations. | Current KPI definitions overstate activity/funnel health; add attendance-based cohorts, 30-day repeat, host retention, waitlist recovery, and paid contribution margin. |
| Environment/deploy | Typed env validation, Render blueprint, health routes, R2/email/Redis configuration docs. | No confirmed clean live deployment in this audit. Configure proxy trust before using IP rate limits behind Render. `EMAIL_PROVIDER=smtp` is accepted by schema but the sender throws that SMTP is not implemented; either remove the option or implement it. |
| CI and quality | Jest, mobile tests, Maestro flows, TypeScript/lint scripts. | No workflow runs on PRs; admin has no test files. Create CI gates and native smoke release gates. |

### Specific analytics defects found in the initial review

Follow-up implementation now adds rolling 30-day attendance and repeat-attendance metrics with
explicit attendance coverage, plus plan-linked invite-code redemption and later confirmed-seat
aggregates. Plan views and campaign/channel attribution remain unmeasured.

Source reviewed: `apps/api/src/modules/admin/admin-ops.service.ts` and `apps/admin/src/pages/AnalyticsPages.tsx`.

- `weeklyActiveMeetups` counts every non-deleted activity whose start is after seven days ago. It has no `start_time <= NOW()` upper bound or status condition, so future, draft, cancelled, and other plan states can be counted as “7d Active Meetups.”
- Average fill uses `joined_count / max_participants` across all non-deleted activities. It is not actual attendance and includes states that should be separated from completed, upcoming, cancelled, and draft plans.
- Growth “Activated Members” uses the current number of distinct users with a `CONFIRMED` participant row. It is not a strict first-join cohort and says nothing about whether the person attended.
- No plan-view event, first attended plan, 30-day second attendance, or host repeat publication is available. Confirmed-seat attribution is available after activity invite redemption, but it does not prove the invite caused the join and has no campaign/channel dimension.

Correct metric definitions before making product or acquisition decisions based on this dashboard.

## Feature gaps ranked by expected value

| Priority | Feature / upgrade | Why it matters | Build notes |
|---|---|---|---|
| P0 | Secrets hygiene, release gates, payment lifecycle | Protects user data and prevents financial harm. | Rotate history-exposed secrets, add automated secret scanning, add CI, verify current Render configuration, finish paid booking state machine. |
| P1 | Event share links and referral attribution | Turns every plan into a distribution unit and makes invites measurable. | **Implemented in source:** activity shares create target-activity invite records; redemptions are attributable to the inviter and plan, and the public invite preview omits exact venue details. Native HTTPS routing is configured; publish Android/iOS association files for `extroly.in`, then verify app links and add install/open attribution. |
| P1 | Correct growth/attendance analytics | Shows where real-world value is lost. | **Implemented in source:** rolling 30-day attendance cohorts show marking coverage; activity-invite code conversion, later confirmed seats, and awarded referral credits have defined metrics. Still add plan-view and time-to-join reporting; treat temporal invite attribution as association, not proof of causation. Avoid capturing chat content or precise location history. |
| P1 | Waitlist promotion notification and claim window | Prevents a promoted user missing a seat and reduces host coordination. | Add durable notification/outbox, visible deadline, accept/decline; atomically re-promote after expiry. Do not silently confirm someone who cannot attend. |
| P1 | Recurring plan series and circle follow | Builds habit and reduces host publishing friction. | Series entity, schedule rules, follow/unfollow, calendar export, occurrence-level capacity/cancellation, host pause controls. Ship after repeat CTA validates demand. |
| P1 | Neighborhood host supply program | A two-sided social marketplace fails when a user opens a quiet feed. | Operator CRM for host leads, weekly supply goals, anchor formats, waitlist and attendance cohort reports. This is partly operations, not an AI feature. |
| P2 | First-meet confidence and attendance trust | Helps a new member decide and gives trust signals based on behavior. | Explainable host history, actual attendance counts, public venue/cost/pace, safety steps. Add appeals and decay for trust signals; do not use opaque safety scores. |
| P2 | Phone verification / vouch experiment | Closer to Pune competitor trust expectations. | User research first; privacy impact and SMS cost; optional trusted vouches may fit better than mandatory contact upload. Do not import contacts by default. |
| P2 | Calendar and invite UX | BFF/Partiful demonstrate that event planning and invite utility matter. | Add-to-calendar, RSVP share page, guest list preview with privacy controls, reminders, post-event group continuity. |
| P2 | Paid organizer and partner tools | Monetizes proven organizer value without charging every attendee for basic discovery. | Host analytics, recurring series management, verified settlement, venue sponsorship/referrals; disclose promoted placements. |
| P3 | AI host copilot | Reduces host setup work. | Draft title/description, safety checklist, accessibility/cost prompts. Host approves all generated text; no auto-publishing. |
| P3 | AI supply assistant | Helps operations identify empty neighborhood/time/category slots. | Use aggregated counts only; recommend human host outreach and weekly templates. Avoid individual “loneliness” or sensitive trait inference. |
| P3 | Moderator copilot | Can reduce manual report triage. | Summarize non-sensitive case metadata and cluster duplicates; human moderator makes every decision; keep appeal and audit trail. |

### Plan share deployment dependency

The mobile source now resolves the existing `https://extroly.in/invite/:code` URLs to a preview route, and the native config declares HTTPS app-link handling. For links from messaging apps to open the installed app or load the browser preview, `extroly.in` must serve the web route and these association files:

- `/.well-known/assetlinks.json` with `com.extroly.app` and the Android signing certificate SHA-256 fingerprints.
- `/.well-known/apple-app-site-association` with the Apple Team ID app identifier and `/invite/*` path.

Those signing identities and a web deployment target are not present in this repo, so app-link verification cannot be completed from source changes alone. The invite preview currently shows inviter identity and activity title, without venue details.

## Revenue reality check

Separate GMV from Extroly’s recognized platform revenue. Illustrative arithmetic for paid seats:

| Average ticket | Take rate | Fee revenue per seat | Seats/year for ₹1 crore platform revenue | Seats/day |
|---:|---:|---:|---:|---:|
| ₹800 | 5% | ₹40 | 250,000 | 685 |
| ₹800 | 10% | ₹80 | 125,000 | 343 |
| ₹1,000 | 10% | ₹100 | 100,000 | 274 |

₹1 crore GMV at an ₹800 average ticket is 12,500 paid seats a year, around 34 per day. The table excludes GST, provider costs, refunds, discounts, acquisition, support, host payouts, and tax. It is not a forecast. A credible ₹1 crore platform-revenue path likely needs a mix of paid experiences, host/venue partnerships, repeat demand, and optional organizer tools. First prove paid fulfillment and contribution margin in a limited category.

## Build sequence

### Stage 0 — Make the current product safe to pilot

1. Rotate and scan historical credentials; clean up secret-bearing docs/test fixtures.
2. Add CI for contracts/API/mobile/admin and run the current native Maestro smoke flows on an installed Android build. Add iOS before public launch.
3. Finish transactional payment seat holds, late-payment refund/reconciliation, provider-backed checkout, refund retry, payout verification and sandbox scenarios. Keep the production flag false until complete.
4. **Completed in source:** Use Cloudflare's client IP for Render rate limits and keep admin tokens in page memory; live deployment behavior still needs verification.
5. **Completed in source:** Adopt Inbox as the canonical fourth tab, wire the unread badge and retap-to-top behavior, and align navigation specs.

### Stage 1 — Instrument and grow one Pune loop

1. **Implemented in source:** add attended and repeat-attendance cohorts for a rolling 30-day window; show participant attendance-mark coverage to qualify the rate.
2. **Implemented in source:** add plan-linked invite codes, privacy-safe invite previews, aggregate redemption and later confirmed-join conversion, and awarded referral-credit totals. Deploy the web fallback and domain association files, then add plan-view and campaign/channel attribution.
3. Run 3–4 neighborhoods with a small host cohort and repeat weekly anchor plans. Interview joiners, no-shows, hosts, and women who viewed but did not join.
4. Add waitlist claim deadlines and reliable promotion messages; report recovered seats and subsequent attendance.

### Stage 2 — Turn one-off success into circles

1. Validate the completed-plan **Host it again** draft introduced in source.
2. Add series, follow, calendar, pause and occurrence management.
3. Add first-meet confidence details and trustworthy attendance-based host history.
4. Add operator tools for supply, support, and community partners.

### Stage 3 — Monetize and automate carefully

1. Run paid experience pilots with a few verified hosts and manually reconcile settlement.
2. Expand payment features only after positive contribution margin and reliable refunds.
3. Add organizer SaaS/partner packages only where there is proven recurring value.
4. Add opt-in, human-reviewed AI assistance for host setup and moderation after privacy review.

## Complete route and module appendices

### API module inventory

`activities`, `admin`, `auth`, `bookings`, `collections`, `communities`, `connections`, `discovery`, `health`, `interests`, `invites`, `locations`, `media`, `messaging`, `moderation`, `notifications`, `profiles`, `reviews`, `safety`, `spontaneous`, `users`, and `verification`.

### Admin route inventory

`/login`, `/`, `/reports`, `/reports/:id`, `/incidents`, `/users`, `/users/suspensions`, `/users/banned`, `/users/:userId`, `/activities`, `/activities/:id/moderate`, `/communities`, `/reviews`, `/analytics`, `/analytics/activities`, `/analytics/growth`, `/analytics/bookings`, `/analytics/revenue`, `/hosts`, `/verifications/users`, `/verifications/hosts/:id`, `/notifications`, `/audit-logs`, and `/settings`.

### Database schema domains

The six Drizzle schema files cover identity/sessions/media/profiles/interests; neighborhood/category references; activities/communities/participants/requests/feedback/saves/cancellations; connections/conversations/messages; notifications/push/block/report/moderation/audit; and Phase 2/3 OAuth, spontaneous availability, invitations/referrals, collections, community content, verifications, payouts/bookings/reviews, legal consent, support, and host experience sessions.

## Decisions and limitations

- The ₹1 crore definition remains open: annual platform revenue, annual GMV, or cumulative revenue. The scenarios above make the difference explicit.
- The current source has uncommitted changes from earlier work. This audit did not reset, stage, or discard them.
- No application behavior, provider account, database state, deployment, or device interaction was tested in this review.
- Competitor product claims are sourced from current public product/help pages; public pages do not establish retention, market share, or Extroly’s local product-market fit.
