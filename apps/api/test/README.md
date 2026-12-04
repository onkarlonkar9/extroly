# EXTROLY API Test Suite

Comprehensive testing infrastructure for the EXTROLY NestJS API.

## Quick Start

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Open HTML coverage report
npm run test:coverage:report

# Run only unit tests
npm run test:unit

# Run only integration tests
npm run test:integration

# Run only E2E tests
npm run test:e2e
```

---

## Test Structure

```
test/
├── utils/              # Test utilities
│   ├── db-cleanup.ts   # Database cleanup helpers
│   └── jwt-helpers.ts  # JWT token generation
├── factories/          # Test data factories
│   ├── user.factory.ts
│   ├── activity.factory.ts
│   └── index.ts
└── contracts/          # API contract tests
    └── activity-contracts.spec.ts
```

---

## Test Utilities

### Database Cleanup

Ensures clean state before each test:

```typescript
import { DatabaseCleanup } from '../utils/db-cleanup';

beforeEach(async () => {
  // Truncate all user data tables (keeps seed data)
  await DatabaseCleanup.deleteUserData(db);

  // OR truncate everything
  await DatabaseCleanup.truncateAll(db);

  // OR truncate specific tables
  await DatabaseCleanup.truncate(db, 'activities', 'users');
});
```

### JWT Helpers

Generate valid JWT tokens for authenticated endpoint testing:

```typescript
import { JwtHelpers } from '../utils/jwt-helpers';

// Create access token
const token = await JwtHelpers.createAccessToken(userId);

// Create Authorization header
const authHeader = await JwtHelpers.createAuthHeader(userId);

// Use in tests
await request(app)
  .get('/api/v1/activities')
  .set('Authorization', authHeader)
  .expect(200);
```

---

## Test Factories

Factories create realistic test data with sensible defaults.

### User Factory

Creates users with profiles:

```typescript
import { UserFactory } from '../factories';

// Create a user
const user = await UserFactory.create(db);

// Create with overrides
const admin = await UserFactory.create(db, {
  email: 'admin@extroly.com',
  displayName: 'Admin User',
});

// Create multiple users
const users = await UserFactory.createMany(db, 10);

// Create suspended user
const suspended = await UserFactory.createSuspended(db);

// Create deleted user
const deleted = await UserFactory.createDeleted(db);

// Create unverified user
const unverified = await UserFactory.createUnverified(db);

// Reset counter (for test isolation)
UserFactory.resetCounter();
```

**Features**:
- Auto-incremented emails (`user1@extroly.test`, `user2@extroly.test`, ...)
- Creates both `users` and `userProfiles` tables
- Returns combined object with user + profile
- Accepts ToS/Privacy by default

---

### Activity Factory

Creates activities with realistic Pune locations:

```typescript
import { ActivityFactory } from '../factories';

// Create an activity
const activity = await ActivityFactory.create(db, hostUserId);

// Create with overrides
const hiking = await ActivityFactory.create(db, hostUserId, {
  title: 'Morning Hike at Sinhagad',
  costAmountInr: 299,
  maxParticipants: 15,
});

// Create multiple activities
const activities = await ActivityFactory.createMany(db, hostUserId, 5);

// Create a draft activity
const draft = await ActivityFactory.createDraft(db, hostUserId);

// Create a free activity
const freeActivity = await ActivityFactory.createFree(db, hostUserId);

// Create a completed activity (in the past)
const completed = await ActivityFactory.createCompleted(db, hostUserId);

// Create a cancelled activity
const cancelled = await ActivityFactory.createCancelled(db, hostUserId);

// Create a full activity (at capacity)
const full = await ActivityFactory.createFull(db, hostUserId);

// Reset counter
ActivityFactory.resetCounter();
```

**Features**:
- 6 realistic Pune locations (Sinhagad Fort, Koregaon Park, Viman Nagar, Baner, Hinjewadi, Kothrud)
- Auto-incremented titles (`Test Activity 1`, `Test Activity 2`, ...)
- Defaults: 15 participants, ₹299 cost, 1 week in future, 2-hour duration
- Uses proper PostGIS `geography(Point, 4326)` type for `venueLocation`
- Helper methods for different states (draft, completed, cancelled, etc.)

---

## Contract Tests

Validate API responses match `@extroly/contracts` schemas:

```typescript
describe('GET /api/v1/activities/:id', () => {
  it('should return activity detail matching contract', async () => {
    const host = await UserFactory.create(db);
    const activity = await ActivityFactory.create(db, host.id);

    const response = await request(app)
      .get(`/api/v1/activities/${activity.id}`)
      .set('Authorization', authHeader)
      .expect(200);

    // Validate response structure
    expect(response.body).toHaveProperty('id', activity.id);
    expect(response.body).toHaveProperty('title', activity.title);
    expect(response.body).toHaveProperty('host');
    expect(response.body.host).toHaveProperty('id', host.id);
  });
});
```

**Purpose**: Prevents frontend/backend sync issues by validating API responses.

---

## Coverage Configuration

### Thresholds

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

### Excluded Files

- Test files (`*.spec.ts`, `*.e2e-spec.ts`, `*.int-spec.ts`)
- Entry point (`main.ts`)
- Module files (`*.module.ts`)
- Migrations (`migrations/**`)
- Seeds (`seeds/**`)
- CLI scripts (`*.cli.ts`)

### Reports

- **HTML**: `coverage/lcov-report/index.html` (open in browser)
- **LCOV**: `coverage/lcov.info` (for Codecov)
- **JSON Summary**: `coverage/coverage-summary.json`

---

## Writing Tests

### Test Lifecycle

```typescript
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/infrastructure/database/database.service';
import { DatabaseCleanup } from './utils/db-cleanup';
import { UserFactory, ActivityFactory } from './factories';

describe('Feature Tests', () => {
  let app: INestApplication;
  let db: DatabaseService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot({ env: process.env })],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
    db = moduleRef.get(DatabaseService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await DatabaseCleanup.deleteUserData(db.db);
    UserFactory.resetCounter();
    ActivityFactory.resetCounter();
  });

  it('should test something', async () => {
    // Arrange
    const user = await UserFactory.create(db.db);
    const activity = await ActivityFactory.create(db.db, user.id);

    // Act
    const response = await request(app.getHttpServer())
      .get(`/api/v1/activities/${activity.id}`)
      .set('Authorization', await JwtHelpers.createAuthHeader(user.id))
      .expect(200);

    // Assert
    expect(response.body.id).toBe(activity.id);
  });
});
```

---

## CI/CD Integration

GitHub Actions workflow (`.github/workflows/api-ci-cd.yml`):

- Runs `npm run test:coverage` on every PR
- Uploads coverage to Codecov
- Fails CI if coverage drops below thresholds
- Badge: `[![codecov](https://codecov.io/gh/org/repo/branch/main/graph/badge.svg)](https://codecov.io/gh/org/repo)`

---

## Troubleshooting

### "Cannot find module '@extroly/contracts'"

Ensure contracts are built before running tests:

```bash
npm run build:contracts
npm test
```

### "Database connection refused"

Ensure PostgreSQL is running:

```bash
# Docker Compose
docker compose up -d postgres

# Local PostgreSQL
sudo service postgresql start
```

### "Redis connection refused"

Ensure Redis is running:

```bash
# Docker Compose
docker compose up -d redis

# Local Redis
sudo service redis start
```

### "Jest out of memory"

Increase Node memory limit:

```bash
NODE_OPTIONS=--max-old-space-size=4096 npm test
```

### "Tests are flaky"

Ensure you're calling `DatabaseCleanup` and `Factory.resetCounter()` in `beforeEach`:

```typescript
beforeEach(async () => {
  await DatabaseCleanup.deleteUserData(db.db);
  UserFactory.resetCounter();
  ActivityFactory.resetCounter();
});
```

---

## Best Practices

1. **Isolate tests**: Use `beforeEach` to clean database and reset factories
2. **Use factories**: Avoid manual test data creation
3. **Test contracts**: Validate API responses match schemas
4. **Avoid brittle tests**: Don't assert exact error messages (they may change)
5. **Test behavior, not implementation**: Focus on what the API does, not how
6. **Use descriptive test names**: `it('should return 404 when activity not found')`
7. **Keep tests fast**: Mock external services, use transactions when possible
8. **Don't test libraries**: Trust that NestJS, Drizzle, etc. work

---

## Next Steps

- [ ] Add more contract tests for all endpoints
- [ ] Add integration tests for complex workflows (join activity, create + join, etc.)
- [ ] Add E2E tests for critical user journeys
- [ ] Add load tests with k6 (1000 concurrent users)
- [ ] Add mobile E2E tests with Maestro

---

For more details, see:
- Action #5 Proposal: `docs/operations/ACTION_5_PROPOSAL.md`
- Phase 1 Progress: `docs/operations/ACTION_5_PHASE_1_PROGRESS.md`
