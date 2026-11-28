# EXTROLY Mobile App (`@extroly/mobile`)

> **CRITICAL: Expo Development Build Required (Not Expo Go)**  
> Because EXTROLY embeds native Mapbox vector maps via `@rnmapbox/maps`, the app **cannot run inside standard Expo Go**. Always build and launch using an **Expo Development Build** (`expo-dev-client`).

## Prerequisites

- Copy `apps/mobile/.env.example` to `apps/mobile/.env`.
- Set public runtime variables (`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_WS_URL`, `EXPO_PUBLIC_MAPBOX_TOKEN`).
- Set `MAPBOX_DOWNLOADS_TOKEN` (`sk.*`) **without** an `EXPO_PUBLIC_` prefix so it stays out of client JavaScript and only authenticates native Gradle/CocoaPods downloads if needed.

## Common Commands

- Native prebuild (Android / iOS): `npx expo prebuild --clean`
- Start Dev Client bundler: `npm run start --workspace=@extroly/mobile`
- Build & run Android Dev Build: `npm run android --workspace=@extroly/mobile`
- Build & run iOS Dev Build (macOS): `npm run ios --workspace=@extroly/mobile`
- Typecheck & tests: `npm run typecheck --workspace=@extroly/mobile` / `npm run test --workspace=@extroly/mobile`

## Session & API Client (TASK-011)

- `src/shared/api/client.ts`: `apiClient` for `EXPO_PUBLIC_API_URL`. Sends a UUID `X-Request-Id` and `Authorization: Bearer <accessToken>`, unwraps `{ success, data }`, and throws `ApiClientError` (`status`, `code`, `details`, `requestId`, `retryAfterSec`; `status 0` + `NETWORK_ERROR`/`TIMEOUT` for transport failures).
- Token 401s (`TOKEN_INVALID`, `UNAUTHORIZED`) share one in-flight `POST /auth/refresh`, then each request is replayed once. Credential 401s (`WRONG_PASSWORD`, `INVALID_CREDENTIALS`) never refresh.
- A rejected refresh (400/401/403, including `TOKEN_REUSE_DETECTED`) deletes the SecureStore token, clears the query cache, and sets `sessionExpiredNotice`. Offline, timeout, and 5xx keep the session.
- Storage rules: the access token is in memory only (`useAuthStore`, no persist middleware); the refresh token is only in `expo-secure-store` (`extroly.refreshToken`). AsyncStorage holds only queries that opt in with `meta: { persist: true }`.
- `src/features/auth/session.ts`: `bootstrapSession()` (cold start), `establishSession(response)` (after login/OTP), `logout()`, `clearLocalSession()`.
- `app/_layout.tsx` routes by `useAuthStore().status` (`bootstrapping` → splash or Retry, `unauthenticated` → Welcome, `needs_verification` → OTP, `needs_onboarding` → onboarding, `authenticated` → tabs). Deep links matching `/(activities|chat|communities|connections|notifications)/…` are stashed and resumed after auth.
- Tests: `src/shared/api/__tests__/refresh-lock.test.ts` runs in the Node environment with MSW 2 (`msw/node` has no `react-native` export, and MSW 3 is ESM-only).
