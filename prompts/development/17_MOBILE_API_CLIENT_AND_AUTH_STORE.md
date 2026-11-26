# Development Prompt 17 — Mobile API Client, Refresh Lock & Auth Route Gate (`TASK-011`)

## 1. Role
Act as a Senior Mobile Infrastructure Engineer building secure session hydration, HTTP single-flight refresh queues, offline TanStack Query persistence, and protected Expo Router navigation.

## 2. Project Context
EXTROLY enforces a strict split between client UI/auth metadata (Zustand), secrets (`expo-secure-store`), and server data (TanStack Query), ensuring concurrent `401` calls never spam refresh rotation and fail safely (`TRD §5.3–5.5`).

## 3. Documents to Read First
- `docs/technical/TRD.md` (§5.3 State Management Rules, §5.4 API Client, §5.5 Offline & Deep Linking, §9.2)
- `docs/product/APP_FLOW.md` (§2.2 Root Auth Gate, §3 Auth Flow)
- `docs/technical/BACKEND_SCHEMA_API.md` (§10 REST Envelopes)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-011`)

## 4. Objective
Implement mobile `apiClient` with correlation IDs and **single-flight 401 refresh lock**, Zustand auth & connectivity stores backed by `expo-secure-store`, TanStack Query offline cache hydration, and Expo Router auth/onboarding protection in `app/_layout.tsx`.

## 5. Exact Scope
- `src/shared/api/client.ts`: Base `EXPO_PUBLIC_API_URL`, injects `X-Request-Id` UUID & `Authorization: Bearer <accessToken>` from Zustand RAM state, parses `ApiErrorResponse` into typed `ApiClientError`, queues concurrent `401` failures behind ONE single-flight `/auth/refresh` promise rotating `SecureStore` refresh token before replaying queued requests!
- If refresh fails / `TOKEN_REUSE_DETECTED` -> clears `expo-secure-store`, clears `queryClient.clear()`, sets Zustand `sessionExpiredNotice: true`, redirects to Sign In cleanly.
- `src/features/auth/store/authStore.ts`: `status: 'bootstrapping' | 'unauthenticated' | 'needs_verification' | 'needs_onboarding' | 'authenticated'`, `accessToken` (RAM only — never persisted via Zustand middleware!), `userMeta`, `pendingDeepLinkPath`, bootstrap action calling `SecureStore.getItemAsync` -> `/auth/refresh` -> `/auth/me`.
- `src/shared/store/networkStore.ts` (`@react-native-community/netinfo` listener + offline banner state) & Query onlineManager wiring + AsyncStorage safe read-only query dehydration (never persisting JWTs!).
- Update `apps/mobile/app/_layout.tsx` to protect `(auth)`, `(onboarding)`, `(tabs)` route groups + stash & resume deep links post-login + render global `OfflineStatusBanner` & `ToastBanner`.

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/_layout.tsx`, `apps/mobile/src/shared/`, `packages/contracts/`, and Auth DTO contracts in `BACKEND_SCHEMA_API §11.1`.

## 7. Files Expected to Create or Modify
- `apps/mobile/src/shared/api/client.ts`, `queryClient.ts`, `types.ts`
- `apps/mobile/src/features/auth/store/authStore.ts`
- `apps/mobile/src/shared/store/networkStore.ts`, `toastStore.ts`
- `apps/mobile/app/_layout.tsx`
- `apps/mobile/src/shared/api/__tests__/refresh-lock.test.ts`

## 8. Implementation Requirements
- Refresh tokens MUST reside exclusively in `expo-secure-store` (never `AsyncStorage` or `MMKV`).
- Server entities MUST stay strictly inside TanStack Query (`never duplicate feeds/lists into Zustand`).
- Verify pending deep-link routes against strict allowlist regex before executing `router.replace`.

## 9. UI/UX Reference Requirements
Show non-blocking `OfflineStatusBanner` cleanly below top safe area when `isConnected === false`.

## 10. API and Database Requirements
Consumes `/api/v1/auth/refresh` & `/api/v1/auth/me` matching canonical `ApiSuccessResponse` / `ApiErrorResponse`.

## 11. Validation Rules
Validate deep-link targets before storing (`^\/(activities|chat|communities|connections|notifications)`).

## 12. Error Handling
Expose `bootstrapError` retry path on splash timeout rather than logging users out prematurely during momentary offline boots (`if cached refresh token exists offline, show Retry or cached readonly state appropriately per bootstrap rules`).

## 13. Testing Requirements
- Jest + **MSW (Mock Service Worker)** integration tests proving:
  1. `5` simultaneous `401` requests execute `/auth/refresh` **strictly once** and all `5` resolve `200` on replay.
  2. Failed `/auth/refresh` clears SecureStore & QueryCache and sets `"Session expired"` state.
  3. Unauthenticated deep link saves target and resumes post-auth.

## 14. Acceptance Criteria
1. Single-flight refresh lock handles concurrent `401` bursts cleanly without refresh-reuse race!
2. Zero sensitive tokens stored in Zustand persistence or AsyncStorage.
3. Auth route gate enforces Splash -> Unauth / OTP / Onboarding / Home transitions deterministically.

## 15. Definition of Done
Jest + MSW tests green, `tsc --noEmit` & lint pass; update `TASK-011` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT write visual login/signup screens here (`TASK-012`).
- Do NOT modify backend `apps/api/` files.

## 17. Completion Report
Report created API/store modules, verified single-flight refresh lock behavior, MSW test pass counts, and `PROGRESS_LOG.md` update.
