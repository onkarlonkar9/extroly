# EXTROLY Load Tests

Performance validation using [k6](https://k6.io) - modern load testing for DevOps and SRE.

## Prerequisites

### Install k6

**Windows (Chocolatey)**:
```bash
choco install k6
```

**Windows (Scoop)**:
```bash
scoop install k6
```

**macOS**:
```bash
brew install k6
```

**Linux**:
```bash
# Debian/Ubuntu
sudo gpg -k
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update
sudo apt-get install k6
```

**Docker**:
```bash
docker pull grafana/k6
```

---

## Quick Start

### Local Testing (against docker-compose)

```bash
# 1. Start local stack
docker compose up -d

# 2. Wait for services to be healthy
docker compose ps

# 3. Run migrations + seed data
docker compose exec api npm run db:migrate
docker compose exec api npm run db:seed

# 4. Run discovery load test (100 users)
k6 run --env API_URL=http://localhost:3000 load-tests/discovery-load-test.js

# 5. Run auth load test (50 logins)
k6 run --env API_URL=http://localhost:3000 load-tests/auth-load-test.js
```

### Production Testing

```bash
# Against staging/production
k6 run --env API_URL=https://api.extroly.com \
       --env TEST_EMAIL=loadtest@extroly.com \
       --env TEST_PASSWORD=loadtest123 \
       load-tests/discovery-load-test.js
```

---

## Test Scenarios

### 1. Discovery Load Test

**File**: `discovery-load-test.js`

**Scenario**: Users browsing activities (most common use case)

**Load Profile**:
```
0s ────────► 1min: Ramp up to 100 users
1min ───────► 4min: Stay at 100 users (steady state)
4min ───────► 5min: Spike to 500 users
5min ───────► 7min: Stay at 500 users
7min ───────► 8min: Peak to 1000 users
8min ──────► 10min: Stay at 1000 users (peak load)
10min ─────► 12min: Ramp down to 0
```

**Endpoints Tested**:
- `GET /api/v1/discovery/activities` (list activities)
- `GET /api/v1/activities/:id` (activity detail)
- `GET /api/v1/discovery/map` (map clustering)

**Success Criteria**:
- P95 latency < 200ms
- Error rate < 1%
- Throughput > 100 req/s at 1000 users

---

### 2. Auth Load Test

**File**: `auth-load-test.js`

**Scenario**: Users logging in (burst traffic)

**Load Profile**:
```
0s ────────► 2min: Ramp up to 200 users (login burst)
2min ───────► 3min: Ramp down to 0
```

**Endpoints Tested**:
- `POST /api/v1/auth/email/request-otp` (request OTP)
- `POST /api/v1/auth/email/verify-otp` (verify + login)
- `POST /api/v1/auth/refresh` (refresh token)

**Success Criteria**:
- P95 latency < 500ms (auth can be slower)
- Error rate < 1%
- OTP rate limiting works (max 3/hour per user)

---

### 3. Full User Journey

**File**: `user-journey-load-test.js`

**Scenario**: Complete user flow (signup → browse → join)

**Load Profile**:
```
0s ────────► 5min: Ramp up to 50 concurrent journeys
5min ──────► 10min: Stay at 50 journeys
10min ─────► 12min: Ramp down to 0
```

**Journey Steps**:
1. Sign up (request OTP)
2. Verify OTP + create profile
3. Browse activities (3-5 pages)
4. View activity detail
5. Join activity (if not full)
6. View profile

**Success Criteria**:
- Journey completion rate > 95%
- End-to-end time < 30s (P95)
- No errors

---

## Running Tests

### Basic Run

```bash
k6 run load-tests/discovery-load-test.js
```

### With Environment Variables

```bash
k6 run \
  --env API_URL=http://localhost:3000 \
  --env TEST_JWT_TOKEN=eyJhbGc... \
  load-tests/discovery-load-test.js
```

### With Custom Thresholds

```bash
k6 run \
  --env API_URL=http://localhost:3000 \
  load-tests/discovery-load-test.js \
  --threshold http_req_duration=p(95)<150
```

### Generate HTML Report

```bash
# Run test and save results
k6 run --out json=results.json load-tests/discovery-load-test.js

# Convert to HTML (requires k6-reporter)
npm install -g k6-reporter
k6-reporter results.json --output report.html

# Open report
start report.html  # Windows
open report.html   # macOS
```

---

## Interpreting Results

### Sample Output

```
     ✓ status is 200
     ✓ response time < 200ms
     ✓ has activities

     checks.........................: 100.00% ✓ 45678      ✗ 0
     data_received..................: 234 MB  19 MB/s
     data_sent......................: 12 MB   1.0 MB/s
     http_req_blocked...............: avg=1.2ms    min=0s       med=0s      max=234ms   p(90)=0s      p(95)=1ms
     http_req_connecting............: avg=856µs    min=0s       med=0s      max=187ms   p(90)=0s      p(95)=0s
     http_req_duration..............: avg=87.3ms   min=12ms     med=78ms    max=1.2s    p(90)=145ms   p(95)=178ms ✓
       { expected_response:true }...: avg=87.3ms   min=12ms     med=78ms    max=1.2s    p(90)=145ms   p(95)=178ms
     http_req_failed................: 0.08%   ✓ 36         ✗ 45642
     http_req_receiving.............: avg=234µs    min=0s       med=187µs   max=45ms    p(90)=456µs   p(95)=678µs
     http_req_sending...............: avg=89µs     min=0s       med=78µs    max=12ms    p(90)=145µs   p(95)=234µs
     http_req_tls_handshaking.......: avg=0s       min=0s       med=0s      max=0s      p(90)=0s      p(95)=0s
     http_req_waiting...............: avg=87ms     min=12ms     med=77.8ms  max=1.2s    p(90)=145ms   p(95)=177ms
     http_reqs......................: 45678   3806/s
     iteration_duration.............: avg=1.08s    min=1.01s    med=1.07s   max=2.3s    p(90)=1.14s   p(95)=1.18s
     iterations.....................: 45678   3806/s
     vus............................: 100     min=100      max=1000
     vus_max........................: 1000    min=1000     max=1000
```

### Key Metrics

| Metric | Description | Target |
|--------|-------------|--------|
| **http_req_duration** | Total request duration | P95 < 200ms |
| **http_req_failed** | Error rate | < 1% |
| **http_reqs** | Requests per second | > 100 at 1000 users |
| **checks** | Assertion pass rate | 100% |
| **vus** | Virtual users (concurrent) | Ramp to 1000 |

### Status Icons

- ✓ = Passed threshold
- ✗ = Failed threshold
- No icon = No threshold set

---

## Troubleshooting

### "Connection refused"

API not running. Start it:

```bash
docker compose up -d api
# OR
cd apps/api && npm run build && npm start
```

### "401 Unauthorized"

Need valid JWT token:

```bash
# Get token from login
curl -X POST http://localhost:3000/api/v1/auth/email/verify-otp \
  -H "Content-Type: application/json" \
  -d '{"email":"test@extroly.com","otp":"123456"}'

# Use token in k6
k6 run --env TEST_JWT_TOKEN=eyJhbGc... load-tests/discovery-load-test.js
```

### "Database connection pool exhausted"

Increase PostgreSQL max connections:

```yaml
# docker-compose.yml
postgres:
  command: postgres -c max_connections=200
```

### "High error rate (>1%)"

Check API logs:

```bash
docker compose logs -f api
```

Common causes:
- Database slow queries (add indexes)
- Redis connection issues
- OOM errors (increase memory limit)

---

## CI/CD Integration

### GitHub Actions

```yaml
# .github/workflows/load-test.yml
name: Load Test

on:
  schedule:
    - cron: '0 2 * * 0'  # Weekly on Sunday 2am
  workflow_dispatch:

jobs:
  load-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Install k6
        run: |
          sudo gpg -k
          sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
          echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
          sudo apt-get update
          sudo apt-get install k6
      
      - name: Run load test
        run: |
          k6 run --out json=results.json \
            --env API_URL=${{ secrets.STAGING_API_URL }} \
            apps/api/load-tests/discovery-load-test.js
      
      - name: Upload results
        uses: actions/upload-artifact@v4
        with:
          name: load-test-results
          path: results.json
```

---

## Best Practices

1. **Start Small**: Test with 10 users first, then scale up
2. **Monitor Resources**: Watch CPU, memory, database connections during tests
3. **Use Realistic Data**: Seed database with production-like data volume
4. **Test Against Staging**: Never load test production without approval
5. **Ramp Up Gradually**: Sudden spikes can crash the system
6. **Set Thresholds**: Define success criteria before running tests
7. **Analyze Failures**: Check logs for every error
8. **Run Regularly**: Weekly load tests catch performance regressions early

---

## Performance Targets (MVP Launch)

| Metric | Target | Rationale |
|--------|--------|-----------|
| **Peak Users** | 1000 concurrent | Expected launch traffic (Pune MVP) |
| **P95 Latency** | < 200ms | Good user experience |
| **Error Rate** | < 1% | High reliability |
| **Throughput** | > 100 req/s | Sustain 1000 users browsing |
| **Database Connections** | < 100 | Avoid pool exhaustion |
| **Memory** | < 2GB | Cost optimization |

---

## Next Steps

1. ✅ Install k6
2. ✅ Read test scenarios
3. ⏭️ Run discovery load test locally
4. ⏭️ Review results, identify bottlenecks
5. ⏭️ Optimize slow queries/endpoints
6. ⏭️ Re-run until targets met
7. ⏭️ Run against staging
8. ⏭️ Schedule weekly CI runs

---

For more details, see:
- [k6 Documentation](https://k6.io/docs/)
- [Performance Optimization Guide](../../docs/operations/DATABASE_OPTIMIZATION_GUIDE.md)
- [Monitoring Guide](../../docs/operations/MONITORING_GUIDE.md)
