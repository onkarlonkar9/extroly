# Deploy the EXTROLY API on Render

The root-level render.yaml defines the Node web service. It builds the API workspace, runs the
forward-only database migrator, starts the API, and checks readiness at
/api/v1/health/ready.

## 1. Provision dependencies

Provide PostgreSQL with PostGIS, Redis, and a Cloudflare R2 bucket. The API expects these
services to be reachable from Render. The blueprint does not create these dependencies.

## 2. Create or sync the Blueprint

In Render, create a Blueprint from this repository and select the root render.yaml. The service
uses Node, npm ci, and the API workspace build. The production email provider is Resend.

During first Blueprint creation, Render prompts for each variable marked sync: false:

| Variable | Value to provide |
|---|---|
| DATABASE_URL | PostgreSQL connection URL for the production database with PostGIS enabled |
| REDIS_URL | Production Redis connection URL |
| EMAIL_API_KEY | Resend API key |
| EMAIL_FROM | Sender address verified with Resend |
| CORS_ORIGINS | Comma-separated exact origins for deployed browser clients, including the admin console |
| GOOGLE_OAUTH_CLIENT_IDS | Comma-separated Google OAuth client IDs accepted by the API |
| R2_ACCOUNT_ID | Cloudflare account ID |
| R2_BUCKET_NAME | Existing R2 bucket name |
| R2_ACCESS_KEY_ID | R2 access key ID |
| R2_SECRET_ACCESS_KEY | R2 secret access key |
| R2_PUBLIC_BASE_URL | Public base URL for the R2 media bucket |

The Blueprint generates fresh JWT access and refresh secrets. Keep those generated values in
Render and do not copy them into source files.

If the service already exists, Render does not prompt again for newly added sync: false
variables. Add any missing values in the service's Environment page before deploying.

Paid bookings are disabled by default with PAID_BOOKINGS_ENABLED=false. Keep this disabled
until pending-seat reservations, late-payment reconciliation, and native checkout support are
complete. Refunds use Razorpay and payouts require an admin-verified UPI destination plus a real
transfer UTR. To use Razorpay in a later release, configure the key ID, key secret, and the
separate webhook secret together; the API rejects incomplete live credentials.

## 3. Deploy and check readiness

The start command applies pending migrations before launching the API. The migration runner
uses a PostgreSQL advisory lock, records checksums, and skips migrations already applied.
Do not edit an applied migration; add a new numbered migration instead.

After deployment, check:

- /api/v1/health for process liveness.
- /api/v1/health/ready for PostgreSQL, PostGIS, and Redis readiness.

The readiness check intentionally returns an error if a dependency is unavailable. Check the
Render service logs for migration output and named dependency checks; do not paste secret
values into logs, issues, or support messages.

The current Blueprint uses a free web service, where Render does not support a pre-deploy
command. Migrations therefore run in the start command before the API process. If the service
is moved to paid compute or scaled to multiple instances, move migration execution to a
pre-deploy command and keep the API start command limited to starting the server.

## Security note

An earlier revision of this guide and a tracked test environment file contained
credential-shaped values. Treat any values that were ever active as exposed: rotate the
database password, JWT secrets, and Redis token. Removing a value from the current file does
not remove it from Git history; coordinate a history scrub if the repository or its history
was shared.
