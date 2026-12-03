# EXTROLY Mobile E2E Suite (Maestro)

Canonical end-to-end Maestro journeys covering the 5 critical user journeys in [IMPLEMENTATION_PLAN.md](file:///c:/Users/onkar/extroly/docs/planning/IMPLEMENTATION_PLAN.md) (`TASK-045`) against Android/iOS dev builds (`appId: com.extroly.app`).

## Journeys

| Flow                                                                                                                 | Journey                                                                   | Key Assertions                                                                                                                                             |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [01_auth_onboarding.yaml](file:///c:/Users/onkar/extroly/apps/mobile/.maestro/01_auth_onboarding.yaml)               | Sign-up -> `<18` IST gate -> Email OTP -> 4-step Onboarding               | Rejects under-18 DOB immediately, completes OTP, enforces 3–10 interests and no gender collection, lands on `screen-SCR-HOME-01`                           |
| [02_discovery_map_join.yaml](file:///c:/Users/onkar/extroly/apps/mobile/.maestro/02_discovery_map_join.yaml)         | Sign-in -> Explore Filter/Sort -> Map Toggle -> Deep Link Join            | Filters/sorts Explore, toggles map/list, deep-links `extroly://activities/:id`, keeps private gate locked pre-join, confirms Meet Safely checklist -> Chat |
| [03_create_approve_cancel.yaml](file:///c:/Users/onkar/extroly/apps/mobile/.maestro/03_create_approve_cancel.yaml)   | Create Plan -> Residential Guard -> Publish -> Requests -> Edit -> Cancel | Blocks `"My flat 402"` residential keyword, publishes `"Vaishali Restaurant"` (`1/6 going`), tests host approve/edit/cancel -> read-only chat state        |
| [04_chat_retry_connections.yaml](file:///c:/Users/onkar/extroly/apps/mobile/.maestro/04_chat_retry_connections.yaml) | Inbox -> Activity Chat -> Offline Recovery -> Profile Connect -> DM       | Sends message, toggles offline state & retry affordance, opens attendee `screen-SCR-PPL-01` and sends contextual connection request                        |
| [05_safety_block_delete.yaml](file:///c:/Users/onkar/extroly/apps/mobile/.maestro/05_safety_block_delete.yaml)       | Safety Centre -> Offline Helplines -> Block User -> DPDP Delete Account   | Verifies `112`/`100`/`1091`/`108` offline, verifies bidirectional block (`user-unavailable`), executes `SCR-SET-04` deletion & barred re-login             |

## Prerequisites (Local Device / Emulator)

1. Start Postgres/PostGIS + Redis and reset/seed the local database before each destructive run:
   ```bash
   npm run db:migrate --workspace=@extroly/api
   npm run db:seed --workspace=@extroly/api
   npm run dev:api
   ```
2. Install Maestro CLI (`https://maestro.mobile.dev`) and boot an Android emulator (`com.extroly.app` dev build via `npx expo run:android`).
3. Supply runtime environment overrides when running against your seeded database:
   - `MAESTRO_OTP_CODE`: Local dev/test OTP captured from your configured test inbox hook (EXTROLY's `ConsoleEmailSender` intentionally redacts OTP codes from API logs; never weaken production OTP rules).
   - `MAESTRO_ACTIVITY_ID`: An active OPEN Pune activity UUID from your seeded DB.
   - `MAESTRO_THREAD_ID`: An active seeded conversation UUID (`aarav.mehta@extroly.local`).
   - `OTHER_PERSON_ID`: A non-blocked seeded user UUID (e.g. `priya.deshmukh@extroly.local`) for Journey 05 block verification.

## Execution

```bash
maestro test apps/mobile/.maestro/ \
  -e MAESTRO_OTP_CODE=123456 \
  -e MAESTRO_ACTIVITY_ID=<uuid> \
  -e MAESTRO_THREAD_ID=<uuid> \
  -e OTHER_PERSON_ID=<uuid>
```

> **Note:** Maestro CLI and `adb` emulator runtime were not installed in the verification host environment, so these flows were validated statically against actual React Native screen `testID`s, labels, and deep links alongside Jest/RNTL tests rather than executed live against an attached emulator.
