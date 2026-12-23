# Exposed credential rotation runbook

This runbook contains no credential values. Rotate credentials in their provider dashboards, update every consumer, and only then consider rewriting Git history.

**Completed locally:** `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` were replaced with separate random values in the ignored `apps/api/.env`. Production Render values have not been changed because no Render connection is active in this session.

## 1. Rotate the Neon database password

1. Sign in to the Neon Console and select the project and branch that match the exposed connection string.
2. Open **Postgres database → Roles**, reset the password for each exposed login role, and copy the new connection string from **Connect**.
3. Update `DATABASE_URL` in Render and every other active secret store. Update the local `apps/api/.env` yourself; this file is ignored and was not read or changed here.
4. Deploy the API with the new value and check its health and database connection logs. Neon says password reset invalidates the old password on the next connection; existing pooled sessions may remain until disconnected or the compute restarts.

Neon’s current [credential rotation guidance](https://neon.com/docs/security/security-overview#rotate-credentials) describes role reset, consumer updates, and disconnecting existing sessions.

## 2. Rotate Redis credentials

1. Identify the hosted Redis provider from the old `REDIS_URL` and historical Upstash token. The current API connects with `REDIS_URL`; `UPSTASH_REDIS_REST_TOKEN` is declared in config but has no source-code consumer.
2. If the Upstash REST token is still active, revoke it. Upstash documents resetting the database password as revoking its standard and read-only tokens. If it was an ACL-user token, revoke or replace that ACL user’s token separately.
3. Set the replacement connection URL/token in the active Render service and any other consumers. Expect a brief Redis reconnect if resetting the database password.
4. Deploy and confirm Redis health before removing old values from any remaining secret store.

See [Upstash REST token guidance](https://upstash.com/docs/redis/features/restapi).

## 3. Rotate JWT signing secrets

Generate two independent values locally. Do not paste them into chat or commit them:

```powershell
$bytes = New-Object byte[] 48
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
[Convert]::ToBase64String($bytes)
$rng.Dispose()
```

Run it once for `JWT_ACCESS_SECRET` and again for `JWT_REFRESH_SECRET`. Replace both values in Render and local `apps/api/.env`, then deploy. This invalidates existing access and refresh tokens, so users will need to sign in again.

## 4. Rotate the private Mapbox downloads token

1. In the Mapbox Developer Console, create a new **secret** token with only the `Downloads:Read` scope needed for native SDK installation.
2. Update `MAPBOX_DOWNLOADS_TOKEN` in the ignored `apps/mobile/.env` and in whichever build secret store creates native builds.
3. Build and verify the app can resolve its native Mapbox dependencies, then delete the old token from the Mapbox console.

The [Mapbox token guide](https://docs.mapbox.com/help/getting-started/access-tokens/) explains secret token scopes; [token management](https://docs.mapbox.com/accounts/guides/tokens/) describes create, replace, and delete rotation.

## 5. Validate and clean history

1. Confirm the API is healthy, database and Redis connections work, and a native build can resolve Mapbox dependencies.
2. Confirm no live secret remains in tracked files. The current working tree has placeholders in the affected examples; ignored `.env` files were left untouched.
3. Rewriting history is separate and destructive. It changes commit IDs and requires coordinating branches, forks, open work, and the remote before a force-push. Do not start that step until the credentials above are rotated and the repository owner explicitly approves the rewrite.

The staged deletion of `apps/api/.env.test` was already present and remains staged. That deletion does not remove the file from historical commits.
