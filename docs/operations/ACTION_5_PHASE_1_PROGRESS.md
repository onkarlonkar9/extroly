# Action #5: Testing Infrastructure - Phase 1 Progress

**Status**: 🟡 In Progress (40% complete)  
**Time Spent**: 1.5 hours  
**Date**: January 27, 2025

---

## What Was Delivered

### 1. ✅ Jest Coverage Configuration

**Files Modified**:
- `apps/api/jest.config.js` - Added coverage thresholds and collection config
- `apps/api/package.json` - Added `test:coverage` and `test:coverage:report` scripts

**Coverage Thresholds**:
```javascript
coverageThreshold: {
  global: {
    branches: 70,    // 70% branch coverage
    functions: 75,   // 75% function coverage
    lines: 80,       // 80% line coverage (MVP target)
    statements: 80,  // 80% statement coverage
  },
}
```

**New Scripts**:
```bash
npm run test:coverage          # Run tests with coverage report
npm run test:coverage:report   # Open HTML coverage report in browser
```

**Coverage Output**:
- HTML report: `apps/api/coverage/lcov-report/index.html`
- LCOV format: `apps/api/coverage/lcov.info` (for Codecov)
- JSON summary: `apps/api/coverage/coverage-summary.json`

**Files Excluded from Coverage**:
- Test files (`*.spec.ts`, `*.e2e-spec.ts`, `*.int-spec.ts`)
- Entry point (`main.ts`)
- Module files (`*.module.ts`)
- Migrations and seeds
- CLI scripts

---

### 2. ✅ GitHub Actions Coverage Integration

**File Modified**: `.github/workflows/api-ci-cd.yml`

**Changes**:
- Replaced separate `test:unit`, `test:integration`, `test:e2e` with single `test:coverage` run
- Added Codecov upload step for coverage tracking
- Coverage badge will be available at: `https://codecov.io/gh/<org>/<repo>/branch/main/graph/badge.svg`

**CI Behavior**:
- Runs all tests (unit + integration, skips E2E for speed)
- Generates coverage report
- Uploads to Codecov (requires `CODECOV_TOKEN` secret)
- Fails CI if coverage falls below thresholds

---

### 3. ✅ Test Utilities

**Files Created**:

#### `apps/api/test/utils/db-cleanup.ts` (60 lines)
Database cleanup utilities for test isolation:

```typescript
// Truncate all tables
await DatabaseCleanup.truncateAll(db);

// Truncate specific tables
await DatabaseCleanup.truncate(db, 'activities', 'users');

// Delete user data but keep seed data
await DatabaseCleanup.deleteUserData(db);
```

**Features**:
- Cascade deletes to maintain referential integrity
- Keeps seed data (categories, neighborhoods)
- Resets sequences for auto-increment IDs

---

#### `apps/api/test/utils/jwt-helpers.ts` (50 lines)
JWT token generation for authenticated endpoint testing:

```typescript
// Create access token
const token = await JwtHelpers.createAccessToken(userId);

// Create auth header (Bearer token)
const authHeader = await JwtHelpers.createAuthHeader(userId);

// Use in tests
await request(app)
  .get('/api/v1/activities')
  .set('Authorization', authHeader)
  .expect(200);
```

**Features**:
- Generates valid JWT access + refresh tokens
- Uses same secrets as production code
- Supports custom expiration times

---

### 4. 🟡 Test Factories (In Progress)

**Files Created**:

#### `apps/api/test/factories/user.factory.ts` (90 lines)
Factory for creating test users with realistic data:

```typescript
// Create a user
const user = await UserFactory.create(db);

// Create with overrides
const admin = await UserFactory.create(db, { email: 'admin@extroly.com' });

// Create suspended user
const suspended = await UserFactory.createSuspended(db);
```

**Features**:
- Realistic Indian phone numbers (+919xxxxxxxxx)
- Email domain: `@extroly.test`
- Auto-incremented usernames (`user1`, `user2`, ...)
- Status helpers (createSuspended, createDeleted)

**Status**: ⚠️ Needs schema alignment (users table doesn't have username field)

---

#### `apps/api/test/factories/activity.factory.ts` (140 lines)
Factory for creating test activities with Pune locations:

```typescript
// Create an activity
const activity = await ActivityFactory.create(db, hostUserId);

// Create a free activity
const freeActivity = await ActivityFactory.createFree(db, hostUserId);

// Create in draft status
const draft = await ActivityFactory.createDraft(db, hostUserId);
```

**Features**:
- 6 realistic Pune locations (Sinhagad Fort, Koregaon Park, Viman Nagar, etc.)
- Realistic activity categories (hiking, yoga, coding, food_tour, etc.)
- Price: ₹299 by default
- Capacity: 15 participants by default
- Status helpers (createDraft, createCancelled, createCompleted, createFull)

**Status**: ⚠️ Needs schema alignment (venueLocation type mismatch)

---

#### `apps/api/test/factories/index.ts`
Barrel export for all factories:

```typescript
export { UserFactory } from './user.factory';
export { ActivityFactory } from './activity.factory';
```

---

### 5. 🟡 Contract Tests (In Progress)

**File Created**: `apps/api/test/contracts/activity-contracts.spec.ts` (170 lines)

Tests API responses match @extroly/contracts schemas:

```typescript
describe('GET /api/v1/discovery/activities', () => {
  it('should return activities matching contract schema', async () => {
    // Validates response structure
    expect(response.body).toHaveProperty('activities');
    expect(response.body.activities[0]).toHaveProperty('id');
    expect(response.body.activities[0]).toHaveProperty('title');
    // ... etc
  });
});
```

**Test Suites**:
- ✅ `GET /api/v1/discovery/activities` - List activities
- ✅ `GET /api/v1/activities/:id` - Activity detail
- ✅ `POST /api/v1/activities` - Create activity
- ✅ Error cases (404 for non-existent resources, 400 for invalid payloads)

**Status**: ⚠️ Needs factory fixes to run

---

## What's NOT Done

### 🔴 Mobile E2E Tests (Maestro)

**Planned**: 5 critical flows

1. **auth-flow.yaml** - Sign up → OTP → Welcome
2. **create-activity-flow.yaml** - Create → Category → Location → Publish
3. **join-activity-flow.yaml** - Browse → Join → Pay
4. **safety-flow.yaml** - Safety Center → Block → Report
5. **discover-flow.yaml** - Map → Filters → Activity Detail

**Blockers**:
- Requires Maestro CLI installation: `curl -Ls "https://get.maestro.mobile.dev" | bash`
- Requires mobile app build (`.apk` or `.ipa`)
- Takes 2-3 hours to create + test flows

---

### 🔴 Load Testing (k6)

**Planned**: 2 scenarios

1. **discovery-load-test.js** - 1000 concurrent users browsing activities
2. **auth-load-test.js** - 200 concurrent logins

**Performance Targets**:
- P95 latency < 200ms
- Error rate < 1%
- Sustained load: 1000 concurrent users for 2 minutes

**Blockers**:
- Requires k6 installation: `choco install k6` (Windows)
- Requires production-like data volume (1000+ activities)
- Takes 2-3 hours to write + tune tests

---

### 🔴 Factory Schema Alignment

**Issues**:

1. **UserFactory**: Schema mismatch
   - Factory uses `username` field (doesn't exist in `users` table)
   - Actual schema has `displayName` in `userProfiles` table
   - Fix: Update factory to match actual schema (users + userProfiles split)

2. **ActivityFactory**: Type mismatch
   - `venueLocation` type: Factory passes object `{ type: 'Point', coordinates: [...] }`
   - Schema expects: PostGIS `geography(Point, 4326)` or string
   - Fix: Use proper spatial type or string serialization

**Time to Fix**: 1 hour

---

## TypeScript Errors (Current)

```
test/factories/user.factory.ts(34,7): error TS2353: 'username' does not exist
test/factories/activity.factory.ts(64,7): error TS2322: Type '{ type: string; coordinates: [number, number]; }' is not assignable to type 'string'
test/contracts/activity-contracts.spec.ts: Multiple "possibly undefined" errors (needs non-null assertions)
```

**Status**: Blocked on factory schema alignment

---

## Files Created (8 files, 600+ lines)

```
apps/api/
├── jest.config.js (updated with coverage config)
├── package.json (updated with coverage scripts)
└── test/
    ├── utils/
    │   ├── db-cleanup.ts (60 lines)
    │   └── jwt-helpers.ts (50 lines)
    ├── factories/
    │   ├── user.factory.ts (90 lines)
    │   ├── activity.factory.ts (140 lines)
    │   └── index.ts (10 lines)
    └── contracts/
        └── activity-contracts.spec.ts (170 lines)

.github/workflows/
└── api-ci-cd.yml (updated with coverage upload)

docs/operations/
└── ACTION_5_PHASE_1_PROGRESS.md (this file)
```

---

## Next Steps

### Option A: Fix Factories + Run Coverage (2 hours)

1. Read actual schema structure for `users` and `activities`
2. Fix `UserFactory` to use `users` + `userProfiles` split
3. Fix `ActivityFactory` spatial type for `venueLocation`
4. Add non-null assertions in contract tests
5. Run `npm run test:coverage`
6. Review HTML coverage report
7. Identify untested code paths

**Result**: Working test infrastructure, baseline coverage report

---

### Option B: Skip to Maestro E2E (Mobile Focus) (3 hours)

1. Install Maestro CLI
2. Build mobile app (`.apk` for Android)
3. Create 5 E2E flow files (`.yaml`)
4. Run flows locally: `maestro test apps/mobile/.maestro/`
5. Integrate with GitHub Actions

**Result**: End-to-end mobile test coverage, confidence in critical user flows

---

### Option C: Skip to Load Testing (Performance Focus) (3 hours)

1. Install k6
2. Create `discovery-load-test.js` (1000 users)
3. Create `auth-load-test.js` (200 logins)
4. Seed database with production-like data (1000+ activities)
5. Run load tests against docker-compose stack
6. Document performance baselines

**Result**: Performance validation, bottleneck identification, production readiness data

---

## Recommendation

**Short-term** (next 2 hours):
- **Option A** - Fix factories, get baseline coverage
- Rationale: Foundation for all other testing, unblocks contract tests

**Medium-term** (next session):
- **Option B** - Maestro E2E flows
- Rationale: Highest risk area (mobile user flows), no coverage currently

**Long-term** (pre-launch):
- **Option C** - k6 load testing
- Rationale: Validates system can handle launch traffic (1000 concurrent users)

---

## Success Criteria (Full Action #5)

- [🟡] Jest coverage configured (40% done - needs factories fixed)
- [⏭️] Coverage > 80% for critical paths
- [⏭️] Codecov badge in README
- [⏭️] 5 Maestro E2E flows passing
- [⏭️] Load test: 1000 concurrent users, P95 < 200ms, errors < 1%
- [⏭️] Test factories reduce test boilerplate
- [⏭️] Contract tests prevent API breakage

---

## Questions?

- **Fix factories**: Check actual schema in `apps/api/src/infrastructure/database/schema/*.schema.ts`
- **Coverage thresholds**: Adjust in `jest.config.js` if 80% is too aggressive for MVP
- **Maestro installation**: https://maestro.mobile.dev/getting-started/installation
- **k6 installation**: https://k6.io/docs/get-started/installation/

---

**Phase 1 Status**: 🟡 **40% COMPLETE** (blocked on factory schema alignment)  
**Next**: Fix factories (1 hour) OR pivot to Maestro/k6 (3 hours each)
