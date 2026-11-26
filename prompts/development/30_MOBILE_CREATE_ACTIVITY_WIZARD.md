# Development Prompt 30 — Mobile 3-Step Create Activity Wizard (`SCR-CRT-01..04`) (`TASK-024`)

## 1. Role
Act as a Senior React Native Product UI Engineer crafting an effortless `<90s` Activity Creation Wizard with local draft safety, public-venue enforcement, and accurate host spot counting.

## 2. Project Context
Tapping the central `Create (+)` button in `BottomTabBar` launches EXTROLY's 3-step guided creation stack + Preview (`SCR-CRT-01..04`), explicitly fixing Stitch `preview_activity`'s `0/6 going` bug to **`1/<N> going`** (`UI_UX_BRIEF §12.3 & §19 #6`).

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§12.3 `SCR-CRT-01..04`, §19 #6)
- `docs/product/APP_FLOW.md` (§8 Activity Creation Journey)
- `docs/design/stitch_application_ui_redesign/` (`create_step_1_details`, `create_step_2_schedule`, `create_step_3_participation`, `preview_activity`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-024`)

## 4. Objective
Build `useCreateActivityDraftStore` (Zustand single local draft) + `SCR-CRT-01..04` wizard routes (`step-1`, `step-2`, `step-3`, `preview`), including default bundled Category Covers, mini Mapbox venue pin picker, inline residential safety warning, and idempotent Publish confirmation.

## 5. Exact Scope
- `useCreateActivityDraftStore`: Holds single unsaved draft across Steps 1–3 cleanly (supports optional query-param pre-fill when launched from Explore empty state `"Start this plan yourself"`!), plus stable `idempotencyKey` generated per publish draft!
- `app/activities/create/step-1.tsx` (`SCR-CRT-01`): `WizardStepBar` (`Step 1 of 3`), Close `×` -> `"Discard or keep draft?"`, Cover preview auto-rendering bundled Category Cover + optional custom upload (`ImagePickerCropModal`), Title (`5–70`), Category chips, Join Rule radio cards (`Open to all` vs `Approval required`), Description (`20–800`), Vibe tags (`Beginner friendly`, `Alcohol-free`, `Pet friendly`).
- `step-2.tsx` (`SCR-CRT-02`): Date picker (`today..+60d`), Start Time (`>= +30m`) & End Time (`default +2h`), persistent `#FEF3C7` **Public-Venue Safety Callout** + inline residential detector warning, Neighborhood picker + Public Venue Name/Address + compact interactive Mapbox Pin Picker modal/inline sheet, optional Meetup Gate Note (`<= 160` chars, captioned `"Hidden until joined"`).
- `step-3.tsx` (`SCR-CRT-03`): Capacity stepper `2–30` (`"Host counts as 1"` + quick presets `4, 6, 8, 12`), Skill Level pills, Cost Info toggle (`Free` vs `Shared / Venue Split` with `"Extroly does not process payments"` disclosure), optional Guidelines (`<= 300`), and optional Community Association picker (when user admins/belongs to eligible seed community).
- `preview.tsx` (`SCR-CRT-04`): `"Preview Mode — Not live yet"` banner, accurate `1/<max> going` chip, `"Edit"` step-jump links, `"Publish plan"` -> `POST /activities` -> Success Confirmation Modal (`"Your plan is live in Pune!"` -> `View Plan` / `My Activities`).

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/activities/create/`, `src/shared/components/`, `ImagePickerCropModal`, `@rnmapbox/maps` setup, and Stitch `create_step_*` + `preview_activity`.

## 7. Files Expected to Create or Modify
- `apps/mobile/src/features/activities/store/createDraftStore.ts`
- `apps/mobile/app/activities/create/step-1.tsx`, `step-2.tsx`, `step-3.tsx`, `preview.tsx`, `_layout.tsx`
- `apps/mobile/src/features/activities/components/VenuePinPickerModal.tsx`, `CapacityStepper.tsx`, `PublishSuccessSheet.tsx`
- `apps/mobile/src/features/activities/__tests__/create-wizard.test.tsx`

## 8. Implementation Requirements
- Put interactive Mapbox pin drag cleanly inside `VenuePinPickerModal` so `ScrollView` never fights map pan gestures on Android/iOS!
- Hardware Back steps smoothly `preview -> step-3 -> step-2 -> step-1` without erasing inputs.
- Preserve entire draft on `HOSTING_LIMIT_EXCEEDED` (`403`) or offline errors.

## 9. UI/UX Reference Requirements
Enforce `UI_UX_BRIEF §12.3` (`SCR-CRT-01..04`): **MUST show `1/<max> going` on `SCR-CRT-04` Preview**, fixing Stitch `0/6` error cleanly; ignore `create_activity/code.html` redundant template hub.

## 10. API and Database Requirements
Consumes `POST /api/v1/activities` (sending `Idempotency-Key` header!) + `/media/presign`, `/confirm`.

## 11. Validation Rules
Enforce shared `@extroly/contracts` validation bounds live on every step (`Next` disables or highlights failing field on submit without clearing text).

## 12. Error Handling
Trigger `#BA1A1A` inline field helper when residential regex detects private address (`Step 2`); prevent publish offline with `"Draft saved locally — connect to internet to publish"`.

## 13. Testing Requirements
- **RNTL + MSW** test suite verifying: Explore empty pre-fill loads Step 1 title/category cleanly, residential text warns inline in Step 2, Step 3 capacity `2–30` bounds, Preview shows `1/6 going` (host counted), and failed Publish keeps draft intact.

## 14. Acceptance Criteria
1. All `4` Create screens flow smoothly end-to-end creating live Pune plans + Group Chats in Postgres.
2. Public-venue rules and `1/N` host spot count strictly honored.
3. Map pin picker never traps vertical scroll.

## 15. Definition of Done
RNTL/MSW suite green, Dev Build manual publish test verified; update `TASK-024` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT implement paid ticketing/pricing flows (`[Phase 3]`) or Host Edit/Cancel (`TASK-025`).

## 17. Completion Report
Report created Wizard & Map Pin Picker modules, verified `1/N` preview fix, RNTL test summary, and `PROGRESS_LOG.md` update.
