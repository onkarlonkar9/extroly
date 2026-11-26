# Development Prompt 20 — Mobile 4-Step Onboarding & Neighborhood Picker (`TASK-014`)

## 1. Role
Act as a Senior React Native Product UI Engineer crafting an intuitive `<2-minute` Pune onboarding flow and privacy-respectful permission/media handling.

## 2. Project Context
EXTROLY compresses the raw 9-step Stitch setup wizard into `4` fast mandatory steps (`SCR-ONB-01..04`) plus the reusable Pune Neighborhood Picker (`SCR-EXP-03`) and client EXIF-stripped image upload (`UI_UX_BRIEF §12.1–12.2`).

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§12.1 `SCR-ONB-01..04`, §12.2 `SCR-EXP-03`, §19 #5)
- `docs/product/APP_FLOW.md` (§4 Onboarding Journey)
- `docs/design/stitch_application_ui_redesign/` (`setup_about_you`, `setup_add_profile_photo`, `setup_choose_your_interests`, `setup_location_setup`, `setup_location_permission`, `setup_profile_preview`, `search_location`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-014`)

## 4. Objective
Implement `SCR-ONB-01..04`, `SCR-EXP-03` Neighborhood Picker Modal, reusable `PrePermissionModal`, and reusable `ImagePickerCropModal` (client crop + EXIF removal -> R2 presign/confirm upload).

## 5. Exact Scope
- `ImagePickerCropModal.tsx`: Camera/Gallery permission pre-prompt, square crop (`1024×1024` JPEG/WebP compression via `expo-image-manipulator` removing GPS EXIF tags cleanly), `POST /media/presign` -> direct `PUT` to `uploadUrl` -> `POST /media/confirm` with Retry UI.
- `PrePermissionModal.tsx`: Reusable educational rationale sheet before OS Foreground GPS (`"See nearby Pune plans — your exact address is never shared"`) or Push prompt later (`TASK-038`).
- `SCR-ONB-01`: Step 1 of 4 (`WizardStepBar` 25%), Display Name pre-filled, `96dp` editable Avatar (`Skip photo` works cleanly with `#E0E1F4` initials), Bio `0/180` + tap-to-append Pune chips (`+ New to Pune`, `+ Weekend trekker`, etc.).
- `SCR-ONB-02`: Step 2 of 4 (`50%`), multi-select Level-1 interests grid requiring `>= 3` (`Continue · 3 selected`, disabled below `3`).
- `SCR-ONB-03`: Step 3 of 4 (`75%`), Pune neighborhood chips + radius selector (`2/5/10/20 km`, default `5 km`) + optional `"Use current neighborhood"` triggering `PrePermissionModal` -> `expo-location` foreground call -> `POST /locations/resolve-neighborhood`, with calm inline fallback on OS permission denial.
- `SCR-ONB-04`: Step 4 of 4 (`100%`), Public Profile Preview proving email/DOB/GPS stay hidden, optional collapsible preferences accordion (`Group size`, `Comfort tags`, `Availability`), `"Finish & explore Pune"` calling `/complete` -> updates `authStore` -> enters Tab 1 `Home`.
- `SCR-EXP-03` (`NeighborhoodPickerSheet`): Reusable modal shared with `Home` & `Explore` locality pills!

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/(onboarding)/`, `src/shared/components/`, `authStore.ts`, `@extroly/contracts`, and `UI_UX_BRIEF §12.1`.

## 7. Files Expected to Create or Modify
- `apps/mobile/src/shared/components/ImagePickerCropModal.tsx`, `PrePermissionModal.tsx`, `NeighborhoodPickerSheet.tsx`
- `apps/mobile/app/(onboarding)/step-1.tsx`, `step-2.tsx`, `step-3.tsx`, `step-4.tsx`
- `apps/mobile/src/features/profile/api/profileApi.ts`, `hooks/useProfileQueries.ts`
- `apps/mobile/src/features/profile/__tests__/onboarding.test.tsx`

## 8. Implementation Requirements
- Keep onboarding steps strictly at `Step 1..4 of 4` (never render `"Step X of 9"` or `choose_your_language`!).
- Do NOT trigger Push notification OS dialog inside onboarding (`APP_FLOW §4` delays Push pre-prompt until first Activity Join/Publish).
- Clear onboarding route stack smoothly upon completion so Back on Home does not return to Step 4.

## 9. UI/UX Reference Requirements
Follow `UI_UX_BRIEF §12.1` (`SCR-ONB-01..04`) & `§12.2` (`SCR-EXP-03`) exact padding (`16dp`), `#8EE0FD` trust callout box, and `Space Mono` radius pills.

## 10. API and Database Requirements
Consumes `/media/presign`, `/media/confirm`, `/interests`, `/locations/*`, `/profiles/me`, `/profiles/me/interests`, `/profiles/me/preferences`, `/profiles/me/complete`.

## 11. Validation Rules
- `Display Name`: `2–40` chars required; `Interests`: `>= 3` required; `Neighborhood`: required.

## 12. Error Handling
Failed photo upload shows Retry or Skip without losing Name/Bio text; denied OS GPS permission displays calm `"No problem — using Baner, Pune"` message without nagging twice.

## 13. Testing Requirements
- **RNTL + MSW** integration suite testing: `<3` interests disables Step 2 CTA, photo upload failure keeps Step 1 operable via Skip, denied `expo-location` maintains selected manual Pune locality cleanly, and Step 4 completion advances route state to Home.

## 14. Acceptance Criteria
1. Full 4-step Onboarding finishes cleanly in `< 2 minutes` including image skip OR R2 upload.
2. Zero email, DOB, or GPS leaks inside Step 4 Public Preview card.
3. Reusable `SCR-EXP-03` Neighborhood Picker verified independently.

## 15. Definition of Done
RNTL/MSW suites pass `100%`, lint & TS pass cleanly; update `TASK-014` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT build the 9-step Stitch wizard or Aadhaar upload screens.
- Do NOT request OS background location (`ACCESS_BACKGROUND_LOCATION`).

## 17. Completion Report
Report created Onboarding + shared picker components, EXIF stripping client pipeline verified, test results, and `PROGRESS_LOG.md` update.
