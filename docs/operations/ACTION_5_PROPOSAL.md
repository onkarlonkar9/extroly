# Action #5: Testing Infrastructure

**Status**: 📋 Proposed (Ready to Start)  
**Estimated Time**: 2-3 days  
**Priority**: High (pre-launch requirement)

---

## Overview

Build comprehensive testing infrastructure to ensure code quality, prevent regressions, and prepare for production launch. Currently have basic Jest setup but missing coverage reports, E2E automation, and load testing.

---

## What Will Be Built

### 1. Test Coverage Reports (4 hours)

**Setup Jest Coverage:**

```json
// apps/api/package.json
{
  "scripts": {
    "test:coverage": "npm run jest -- --coverage --collectCoverageFrom='src/**/*.ts'",
    "test:coverage:report": "npm run test:coverage && open coverage/lcov-report/index.html"
  },
  "jest": {
    "coverageThreshold": {
      "global": {
        "branches": 70,
        "functions": 75,
        "lines": 80,
        "statements": 80
      }
    }
  }
}
```

**Add GitHub Actions Coverage:**

```yaml
# .github/workflows/api-ci-cd.yml (add to test job)
- name: Run tests with coverage
  run: npm run test:coverage
  
- name: Upload coverage to Codecov
  uses: codecov/codecov-action@v4
  with:
    files: ./apps/api/coverage/lcov.info
    flags: api
```

**Deliverables:**
- ✅ Coverage reports in HTML + JSON
- ✅ GitHub Actions integration
- ✅ Coverage badge in README.md
- ✅ Minimum 80% line coverage enforced

---

### 2. E2E Test Framework with Maestro (8 hours)

**Why Maestro?**
- Mobile-first (better than Detox for React Native/Expo)
- YAML-based flows (easy to maintain)
- Cloud testing on real devices
- Free tier: 100 test runs/month

**Setup:**

```bash
# Install Maestro CLI
curl -Ls "https://get.maestro.mobile.dev" | bash

# Initialize
cd apps/mobile
maestro init
```

**Critical Flows to Test:**

```yaml
# apps/mobile/.maestro/auth-flow.yaml
appId: com.extroly.app
---
- launchApp
- tapOn: "Get Started"
- inputText: "test@extroly.com"
- tapOn: "Continue with Email"
- waitForAnimationToEnd
- inputText: "123456" # Mock OTP in test mode
- tapOn: "Verify"
- assertVisible: "Welcome to EXTROLY"
- assertVisible: "Complete Your Profile"

# apps/mobile/.maestro/create-activity-flow.yaml
appId: com.extroly.app
---
- launchApp
- tapOn: "Create"
- inputText: "Test Hiking Trip"
- tapOn: "Category"
- tapOn: "Outdoor & Adventure"
- inputText: "Sunday morning hike at Sinhagad Fort"
- tapOn: "Location"
- inputText: "Sinhagad Fort"
- tapOn: "Sinhagad Fort, Maharashtra"
- tapOn: "Date"
- tapOn: "Tomorrow"
- inputText: "10:00 AM"
- tapOn: "Publish Activity"
- assertVisible: "Activity Published!"

# apps/mobile/.maestro/join-activity-flow.yaml
appId: com.extroly.app
---
- launchApp
- tapOn:
    id: "home-tab"
- swipeUp
- tapOn:
    text: "Hiking"
- tapOn: "Join Activity"
- assertVisible: "Payment Required"
- tapOn: "Pay ₹299"
# Mock payment gateway in test mode
- assertVisible: "Successfully Joined!"
- assertVisible: "Chat with group"

# apps/mobile/.maestro/safety-flow.yaml
appId: com.extroly.app
---
- launchApp
- tapOn: "Profile"
- tapOn: "Safety Center"
- assertVisible: "Meet Safely Guide"
- assertVisible: "Emergency Helplines"
- tapOn: "Blocked Users"
- assertVisible: "No blocked users"
- back
- tapOn: "Meet Safely Guide"
- assertVisible: "Before the Meetup"
- assertVisible: "During the Activity"
```

**Run Tests:**

```bash
# Local
maestro test apps/mobile/.maestro/

# GitHub Actions (add to workflow)
- uses: mobile-dev-inc/action-maestro-cloud@v1
  with:
    api-key: ${{ secrets.MAESTRO_CLOUD_API_KEY }}
    app-file: apps/mobile/build/app-release.apk
    flows: apps/mobile/.maestro/
```

**Deliverables:**
- ✅ 5 critical E2E flows automated
- ✅ Runs in GitHub Actions on every PR
- ✅ Maestro Cloud integration (optional)
- ✅ Test reports in CI logs

---

### 3. Load Testing with k6 (6 hours)

**Setup:**

```bash
# Install k6
# Windows: choco install k6
# or download from: https://k6.io/docs/get-started/installation/
```

**Load Test Scenarios:**

```javascript
// apps/api/load-tests/discovery-load-test.js

import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '1m', target: 100 },   // Ramp up to 100 users
    { duration: '3m', target: 100 },   // Stay at 100 users
    { duration: '1m', target: 500 },   // Spike to 500 users
    { duration: '2m', target: 500 },   // Stay at 500 users
    { duration: '1m', target: 1000 },  // Peak load: 1000 users
    { duration: '2m', target: 1000 },  // Sustain 1000 users
    { duration: '2m', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<200'], // 95% requests under 200ms
    http_req_failed: ['rate<0.01'],   // Less than 1% errors
  },
};

const BASE_URL = __ENV.API_URL || 'http://localhost:3000';

export default function () {
  // GET /discovery/activities (most common endpoint)
  const res = http.get(`${BASE_URL}/api/v1/discovery/activities`, {
    headers: {
      'Authorization': `Bearer ${__ENV.TEST_JWT_TOKEN}`,
    },
  });

  check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 200ms': (r) => r.timings.duration < 200,
    'has activities': (r) => JSON.parse(r.body).activities.length > 0,
  });

  sleep(1); // 1 second think time
}

// apps/api/load-tests/auth-load-test.js

export const options = {
  stages: [
    { duration: '2m', target: 200 },  // Login spike (200 users)
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // Auth can be slower
  },
};

export default function () {
  // POST /auth/login
  const payload = JSON.stringify({
    email: 'loadtest@extroly.com',
    password: 'LoadTest123!',
  });

  const res = http.post(`${BASE_URL}/api/v1/auth/login`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });

  check(res, {
    'login successful': (r) => r.status === 200,
    'has access token': (r) => JSON.parse(r.body).accessToken !== undefined,
  });

  sleep(5); // 5 second think time (users don't login constantly)
}
```

**Run Load Tests:**

```bash
# Local (against docker-compose)
docker compose up -d
k6 run apps/api/load-tests/discovery-load-test.js

# Against staging
k6 run apps/api/load-tests/discovery-load-test.js \
  --env API_URL=https://staging.extroly.com \
  --env TEST_JWT_TOKEN=<token>

# Generate HTML report
k6 run apps/api/load-tests/discovery-load-test.js \
  --out json=load-test-results.json

# Use k6 Cloud (optional)
k6 cloud apps/api/load-tests/discovery-load-test.js
```

**Deliverables:**
- ✅ Discovery API load test (1000 concurrent users)
- ✅ Auth API load test (200 concurrent logins)
- ✅ Performance baseline documented
- ✅ Thresholds: 95th percentile < 200ms, error rate < 1%

---

### 4. Test Data Factory (3 hours)

**Problem:** Tests are flaky because they share database state

**Solution:** Factory pattern for test data

```typescript
// apps/api/test/factories/user.factory.ts

import { faker } from '@faker-js/faker';
import { v4 as uuid } from 'uuid';

export class UserFactory {
  static build(overrides?: Partial<User>): User {
    return {
      id: uuid(),
      username: faker.internet.userName(),
      email: faker.internet.email(),
      phone: faker.phone.number('+91##########'),
      fullName: faker.person.fullName(),
      city: 'pune',
      status: 'ACTIVE',
      createdAt: new Date(),
      ...overrides,
    };
  }

  static async create(db: Database, overrides?: Partial<User>): Promise<User> {
    const user = this.build(overrides);
    await db.insert(users).values(user);
    return user;
  }

  static async createMany(db: Database, count: number): Promise<User[]> {
    const users = Array.from({ length: count }, () => this.build());
    await db.insert(users).values(users);
    return users;
  }
}

// apps/api/test/factories/activity.factory.ts

export class ActivityFactory {
  static build(hostUserId: string, overrides?: Partial<Activity>): Activity {
    return {
      id: uuid(),
      hostUserId,
      title: faker.lorem.words(3),
      description: faker.lorem.paragraph(),
      categoryId: 'hiking',
      startTime: faker.date.future(),
      venueLocation: { type: 'Point', coordinates: [73.8567, 18.5204] },
      venueName: 'Sinhagad Fort',
      maxParticipants: 15,
      pricePerPerson: 299,
      status: 'PUBLISHED',
      ...overrides,
    };
  }

  static async create(db: Database, hostUserId: string, overrides?: Partial<Activity>): Promise<Activity> {
    const activity = this.build(hostUserId, overrides);
    await db.insert(activities).values(activity);
    return activity;
  }
}
```

**Usage in Tests:**

```typescript
// apps/api/test/integration/activities.int-spec.ts

describe('Activity Discovery', () => {
  let testUser: User;
  let testActivities: Activity[];

  beforeEach(async () => {
    // Clean slate for each test
    await db.delete(activities);
    await db.delete(users);

    // Create test data
    testUser = await UserFactory.create(db);
    testActivities = await Promise.all([
      ActivityFactory.create(db, testUser.id, { title: 'Hiking' }),
      ActivityFactory.create(db, testUser.id, { title: 'Yoga' }),
      ActivityFactory.create(db, testUser.id, { title: 'Coding Meetup' }),
    ]);
  });

  it('should return activities near Pune', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/discovery/activities')
      .set('Authorization', `Bearer ${await createJWT(testUser.id)}`)
      .expect(200);

    expect(response.body.activities).toHaveLength(3);
  });
});
```

**Deliverables:**
- ✅ Factories for User, Activity, Community, Message
- ✅ Database cleanup utilities
- ✅ JWT generation helpers for tests
- ✅ Faster, more reliable tests

---

### 5. API Contract Testing (2 hours)

**Problem:** Frontend breaks when backend changes response shape

**Solution:** Contract tests with @extroly/contracts validation

```typescript
// apps/api/test/contracts/activity-contracts.spec.ts

import { ActivityResponseSchema } from '@extroly/contracts';

describe('Activity API Contracts', () => {
  it('/api/v1/discovery/activities matches contract', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/discovery/activities')
      .set('Authorization', `Bearer ${testToken}`)
      .expect(200);

    // Validate response shape against contract
    const result = ActivityResponseSchema.safeParse(response.body);
    expect(result.success).toBe(true);
    expect(result.data.activities).toBeInstanceOf(Array);
  });

  it('/api/v1/activities/:id matches contract', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/activities/${testActivity.id}`)
      .set('Authorization', `Bearer ${testToken}`)
      .expect(200);

    const result = ActivityDetailSchema.safeParse(response.body);
    expect(result.success).toBe(true);
    expect(result.data.id).toBe(testActivity.id);
  });
});
```

**Deliverables:**
- ✅ Contract tests for 10+ critical endpoints
- ✅ Prevents frontend/backend sync issues
- ✅ Self-documenting API behavior

---

## Files to Create

```
apps/api/
├── load-tests/
│   ├── discovery-load-test.js
│   ├── auth-load-test.js
│   └── README.md
├── test/
│   ├── factories/
│   │   ├── user.factory.ts
│   │   ├── activity.factory.ts
│   │   ├── community.factory.ts
│   │   └── index.ts
│   ├── contracts/
│   │   ├── activity-contracts.spec.ts
│   │   ├── user-contracts.spec.ts
│   │   └── auth-contracts.spec.ts
│   └── utils/
│       ├── db-cleanup.ts
│       └── jwt-helpers.ts

apps/mobile/
├── .maestro/
│   ├── auth-flow.yaml
│   ├── create-activity-flow.yaml
│   ├── join-activity-flow.yaml
│   ├── safety-flow.yaml
│   └── discover-flow.yaml

docs/operations/
├── TESTING_GUIDE.md
├── LOAD_TESTING_RESULTS.md
└── ACTION_5_COMPLETE.md

.github/workflows/
└── api-ci-cd.yml (updated with coverage + Maestro)
```

---

## Success Criteria

- [✅] Jest coverage reports show 80%+ line coverage
- [✅] Coverage badge in README.md (via Codecov)
- [✅] 5 Maestro E2E flows pass on every PR
- [✅] Load test: 1000 concurrent users, P95 latency < 200ms
- [✅] Load test: Error rate < 1%
- [✅] Test factories reduce test flakiness
- [✅] Contract tests prevent API breaking changes

---

## Timeline

**Day 1 (4 hours)**:
- Jest coverage setup + GitHub Actions integration
- Codecov account + badge

**Day 2 (8 hours)**:
- Maestro installation + 5 E2E flows
- GitHub Actions Maestro Cloud integration

**Day 3 (8 hours)**:
- k6 load tests (discovery + auth)
- Run baseline performance tests
- Document results

**Day 4 (optional, 5 hours)**:
- Test factories (User, Activity, Community)
- Contract tests for critical endpoints
- Cleanup utilities

**Total**: 2-3 days (20-25 hours)

---

## Why This Matters

1. **Prevents Regressions**: Catch bugs before production
2. **Confidence in Deploys**: 80%+ coverage = safer releases
3. **Performance Validation**: Know your app can handle 1000 users
4. **Faster Development**: Factories = faster, more reliable tests
5. **API Stability**: Contract tests prevent frontend breakage

---

**Ready to start? Reply "start" to begin Action #5!**
