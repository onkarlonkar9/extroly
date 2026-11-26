# Development Prompt 18 — Mobile Authentication Screens (`SCR-AUTH-01..07`) (`TASK-012`)

## 1. Role
Act as a Senior React Native Product UI Engineer crafting pixel-consistent, accessible onboarding and authentication flows.

## 2. Project Context
Users first experience EXTROLY's friendship-first, non-dating brand through Splash, 3 Welcome slides, Email Sign Up (`18+`), 6-digit OTP verification, Sign In, Password Recovery, and the India DPDP `18+` notice.

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§6 Brand Usage, §12.1 `SCR-AUTH-01..07`, §19 Consistency Audit, §21 Missing Design #5 `SCR-AUTH-07`)
- `docs/product/APP_FLOW.md` (§3 Authentication Journey, §19.1 Transitions)
- `docs/design/stitch_application_ui_redesign/` (`splash`, `welcome`, `sign_up`, `otp_verification`, `sign_in`, `forgot_password`, `reset_password`, `password_reset_success`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-012`)

## 4. Objective
Implement all `7` Auth screens (`SCR-AUTH-01` through `SCR-AUTH-07`), auth React Hook Form + Zod hooks, and RNTL test coverage strictly obeying `UI_UX_BRIEF` overrides over raw Stitch HTMLs.

## 5. Exact Scope
- `SCR-AUTH-01` (`splash`): Cobalt `#1D4ED8` full-bleed canvas, `80dp` white tile + inverted `ExtrolyBrandMark`, pulse ring (respecting `useReducedMotion()`), `EXTROLY` wordmark, bottom bar, timeout `Retry` card.
- `SCR-AUTH-02` (`welcome`): `3`-slide horizontal carousel (`Activity-First`, `Find Your People`, `Safe & Public`) using local `assets/illustrations/` artwork, pill dots, `"Get started"` + `"I already have an account"`.
- `SCR-AUTH-03` (`sign-up`): Illustrated teal hero -> overlapping `#FFFFFF` `28dp` sheet, `16dp` margins (fixing Stitch `px-5` drift), Full Name, **Email ONLY** (remove phone hint!), DOB `PickerField` + DPDP privacy caption, Pune Neighborhood picker, Password (show/hide), Terms/Privacy/Guidelines consent checkbox + modal viewer (**omit Google OAuth button `[Phase 2]`!**).
- `SCR-AUTH-04` (`verify-otp`): 6 individual `Space Mono 700` OTP input cells (`autofill="oneTimeCode"` & paste), `60s` countdown timer, attempt count feedback, `Change email`.
- `SCR-AUTH-05` (`sign-in`): Session-expired / suspension alert banner, Email, Password, `Forgot password?` link (no Google button).
- `SCR-AUTH-06` (`forgot-password`): Step 1 Email -> Step 2 6-digit OTP + new Password + requirements indicator -> Success confirmation -> Sign In.
- `SCR-AUTH-07` (`under-18`): New MVP DPDP notice screen (`#F6FAFE` backdrop, Ocean Teal shield icon, `"Extroly is 18+ only"`, clear confirmation no data was stored, Privacy Policy link).

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/(auth)/`, `src/shared/components/`, `src/shared/api/client.ts`, `authStore.ts`, `@extroly/contracts`, and Stitch auth HTMLs.

## 7. Files Expected to Create or Modify
- `apps/mobile/app/(auth)/index.tsx` (Splash), `welcome.tsx`, `sign-up.tsx`, `verify-otp.tsx`, `sign-in.tsx`, `forgot-password.tsx`, `under-18.tsx`
- `apps/mobile/src/features/auth/api/authApi.ts`, `hooks/useAuthMutations.ts`, `components/OtpInputRow.tsx`, `components/LegalSheet.tsx`
- `apps/mobile/src/features/auth/__tests__/auth-screens.test.tsx`

## 8. Implementation Requirements
- Wrap forms in `KeyboardAvoidingView` + `keyboardShouldPersistTaps="handled"` so typing never covers submit buttons.
- Preserve typed inputs (except sensitive password on critical clear) across network errors.
- Trigger `SCR-AUTH-07` immediately via `router.replace` if local DOB calc OR API returns `AGE_UNDER_18`, scrubbing registration state cleanly.

## 9. UI/UX Reference Requirements
Follow `UI_UX_BRIEF §12.1` **word-for-word** (specifically correcting Stitch `sign_up` phone hint, Google button, and `20px` padding drift).

## 10. API and Database Requirements
Consumes `/api/v1/auth/register`, `verify-otp`, `resend-otp`, `login`, `forgot-password`, `reset-password`, and `GET /locations/neighborhoods`.

## 11. Validation Rules
- Enforce `Zod` schemas from `@extroly/contracts` via React Hook Form.
- Submit buttons disabled smoothly (`#E4E9ED` fill) until required inputs & Terms checkbox valid.

## 12. Error Handling
Display distinct, accessible inline messages (`401 INVALID_CREDENTIALS`, `409 EMAIL_EXISTS` with `"Sign in instead?"`, `410 OTP_EXPIRED`, `429 RATE_LIMITED` countdown, and Offline `"Internet required"`).

## 13. Testing Requirements
- **RNTL + MSW** test suite testing: Sign Up valid -> OTP, DOB `< 18` -> `SCR-AUTH-07`, Sign In invalid `401` error banner preserving email, 6-digit OTP auto-submit + `Resend` 60s lock, and Reduced Motion disabling Splash animation.

## 14. Acceptance Criteria
1. All `7` Auth screens (`SCR-AUTH-01..07`) render cleanly at `320dp`, `390dp`, and `>= 600dp` widths with `>= 48dp` targets.
2. Zero Phase 2 Google/Phone buttons or unapproved copy present.
3. Live signup + OTP + login against running local NestJS backend works smoothly.

## 15. Definition of Done
RNTL/MSW tests pass `100%`, lint & TS clean; update `TASK-012` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT implement Onboarding Step 1–4 here (`TASK-014`).
- Do NOT modify backend `apps/api/`.

## 17. Completion Report
Report created Auth screens (`SCR-AUTH-01..07`), verified Stitch overrides applied, test counts, and `PROGRESS_LOG.md` update.
