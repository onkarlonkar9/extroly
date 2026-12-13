# Integration Test Database Setup

## Current Status

The project uses **Neon serverless Postgres** in production and development. For integration tests, we have two options:

## Option 1: Use Neon Test Branch (RECOMMENDED)

Neon supports database branching - create a test branch from your main database:

```bash
# Install Neon CLI (if not already installed)
npm install -g neonctl

# Login to Neon
neonctl auth

# List your projects
neonctl projects list

# Create a test branch
neonctl branches create --name test-branch --parent main

# Get the connection string for the test branch
neonctl connection-string test-branch
```

Then set the TEST_DATABASE_URL in your environment:

```bash
export TEST_DATABASE_URL="postgresql://[USER]:[PASSWORD]@[HOST]/[DATABASE]?sslmode=require"
```

**Benefits:**
- ✅ Isolated from development data
- ✅ Fast branch creation (copy-on-write)
- ✅ Can reset branch easily
- ✅ No local Docker needed
- ✅ Matches production environment

## Option 2: Use Docker PostgreSQL Locally

Follow the README instructions:

```bash
# Start PostgreSQL with PostGIS
docker run -d --name extroly-postgis -p 5432:5432 \
  -e POSTGRES_USER=extroly \
  -e POSTGRES_PASSWORD=extroly_dev_pass \
  -e POSTGRES_DB=extroly_dev \
  -v extroly-pgdata:/var/lib/postgresql \
  postgis/postgis:18-3.6

# Create test database
docker exec extroly-postgis psql -U extroly -d extroly_dev -c "CREATE DATABASE extroly_test"

# Start Redis
docker run -d --name extroly-redis -p 6379:6379 redis:8-alpine
```

Then use the default TEST_DATABASE_URL:
```bash
export TEST_DATABASE_URL="postgresql://extroly:extroly_dev_pass@localhost:5432/extroly_test"
export TEST_REDIS_URL="redis://localhost:6379"
```

**Benefits:**
- ✅ Full control over database
- ✅ Works offline
- ✅ Fast for local development

**Drawbacks:**
- ❌ Requires Docker Desktop
- ❌ Uses disk space
- ❌ Need to manage containers

## Option 3: Use Main Database with Test Schema (NOT RECOMMENDED)

For quick testing only, you can run tests against the main database using a separate schema. However, this is not recommended for regular use.

## Current Setup

The integration tests are configured to use:
- **TEST_DATABASE_URL**: `postgresql://extroly:extroly_dev_pass@localhost:5432/extroly_test` (default)
- **TEST_REDIS_URL**: `redis://localhost:6379` (default)

## Running Integration Tests

Once the test database is set up:

```bash
# Run all integration tests
npm run test:integration --workspace=@extroly/api

# Run specific integration test
npm run jest --workspace=@extroly/api -- activities-participation.int-spec.ts

# Run with environment override
TEST_DATABASE_URL="your-neon-test-url" npm run test:integration --workspace=@extroly/api
```

## Safety Features

Integration tests have safety checks:
- ✅ Refuse to run against databases not ending in `_test`
- ✅ Drop schema before each test suite (fresh state)
- ✅ Only delete Redis keys under `extroly:test:*` prefix
- ✅ Transactions rolled back after each test

## Next Steps

1. **Choose your approach** (Neon branch recommended)
2. **Set up the test database**
3. **Run migrations** on test database
4. **Run integration tests**

## Troubleshooting

**"Cannot reach the integration test database"**
- Check TEST_DATABASE_URL is set correctly
- Verify database server is running
- Check firewall/network access
- Verify credentials are correct

**"Refusing to reset database: not _test"**
- Database name must end with `_test`
- Safety feature to prevent accidental data loss
- Rename database or create new one with `_test` suffix

**"Module not found" errors**
- Run `npm install` in workspace
- Check jest.config.js module resolution
- Verify ES module compatibility

## For CI/CD

In CI/CD pipelines, use Neon branches:

```yaml
- name: Create test database
  run: |
    neonctl branches create --name ci-test-${{ github.run_id }}
    export TEST_DATABASE_URL=$(neonctl connection-string ci-test-${{ github.run_id }})

- name: Run migrations
  run: npm run db:migrate --workspace=@extroly/api

- name: Run tests
  run: npm run test:integration --workspace=@extroly/api

- name: Cleanup
  if: always()
  run: neonctl branches delete ci-test-${{ github.run_id }}
```

This creates an isolated test database for each CI run.
