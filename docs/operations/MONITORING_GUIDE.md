# Production Monitoring Guide

**Action**: #6 - Polish & Launch Prep  
**Status**: ✅ Configured  
**Last Updated**: January 2025

---

## Overview

EXTROLY uses a multi-layered monitoring strategy:

1. **Error Tracking**: Sentry (backend + mobile)
2. **Performance Monitoring**: Sentry APM + custom interceptors
3. **Uptime Monitoring**: UptimeRobot (health checks)
4. **Database Performance**: Slow query detection
5. **Health Endpoints**: `/health` (liveness), `/health/ready` (readiness)

---

## 1. Sentry Error Tracking

### Backend Setup

**Configuration** (`apps/api/.env`):

```bash
SENTRY_DSN=https://xxxxxxxxxxxxxxxxxxxxxxxxxxxx@o0000000.ingest.sentry.io/0000000
SENTRY_TRACES_SAMPLE_RATE=0.1  # 10% of requests (adjust based on volume)
SENTRY_PROFILES_SAMPLE_RATE=0.1  # 10% CPU/memory profiling
SENTRY_ENABLED=false  # Set to true to enable in development
```

**Features**:
- ✅ Automatic error capture for unhandled exceptions
- ✅ Performance monitoring (HTTP request duration)
- ✅ Slow request detection (>500ms logged + sent to Sentry)
- ✅ CPU and memory profiling
- ✅ Request context (user ID, method, URL, duration)
- ✅ Sensitive data filtering (Authorization headers, tokens, passwords)

**What Gets Captured**:
- Unhandled exceptions in controllers/services
- HTTP 5xx errors
- Slow requests (>500ms)
- Database query errors

**What Does NOT Get Captured**:
- Expected validation errors (4xx)
- Health check failures (noise)
- Credentials, tokens, passwords (auto-filtered)

### Mobile Setup (Manual)

**Installation** (requires network access):

```bash
cd apps/mobile
npx expo install sentry-expo @sentry/react-native
```

**Configuration** (`apps/mobile/app.config.ts`):

```typescript
export default {
  plugins: [
    [
      'sentry-expo',
      {
        organization: 'extroly',
        project: 'extroly-mobile',
      },
    ],
  ],
  hooks: {
    postPublish: [
      {
        file: 'sentry-expo/upload-sourcemaps',
        config: {
          organization: 'extroly',
          project: 'extroly-mobile',
        },
      },
    ],
  },
};
```

**Initialize** (`apps/mobile/app/_layout.tsx`):

```typescript
import * as Sentry from '@sentry/react-native';

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  environment: process.env.EXPO_PUBLIC_ENV || 'development',
  tracesSampleRate: 0.1,
  enableAutoSessionTracking: true,
});

export default Sentry.wrap(RootLayout);
```

**Error Boundaries** (`apps/mobile/src/components/ErrorBoundary.tsx`):

```typescript
import { ErrorBoundary as SentryErrorBoundary } from '@sentry/react-native';

export function ErrorBoundary({ children }) {
  return (
    <SentryErrorBoundary
      fallback={({ error, resetError }) => (
        <View>
          <Text>Something went wrong</Text>
          <Text>{error.message}</Text>
          <Button title="Try Again" onPress={resetError} />
        </View>
      )}
    >
      {children}
    </SentryErrorBoundary>
  );
}
```

---

## 2. Performance Monitoring

### Slow Request Detection

**Backend** (`PerformanceInterceptor`):

- Tracks every HTTP request duration
- Logs requests slower than 500ms
- Sends slow requests to Sentry with context
- Sanitizes URLs to group similar requests (e.g., `/activities/:id` instead of `/activities/abc-123`)

**Example Logs**:

```
[SLOW REQUEST] GET /api/v1/discovery/activities - 782ms (status: 200)
```

### Slow Query Detection

**Database** (`DatabasePerformanceLogger`):

- Logs queries slower than 100ms
- Sends to Sentry in production
- Sanitizes SQL (removes passwords, tokens)
- Truncates long parameters

**Example Logs**:

```
[SLOW QUERY] 245ms: SELECT * FROM activities WHERE status = 'PUBLISHED' AND ...
```

**How to Fix Slow Queries**:

1. Check if index exists: `\d activities` in psql
2. Run `EXPLAIN ANALYZE` on the slow query
3. Add missing indexes (see `009_performance_indexes.sql`)
4. Consider query optimization (reduce JOINs, add LIMIT)

---

## 3. Health Endpoints

### Liveness Check: `/health`

**Purpose**: Is the process alive and serving HTTP?

**Response** (200 OK):

```json
{
  "status": "ok",
  "service": "extroly-api",
  "timestamp": "2025-01-27T10:30:00.000Z"
}
```

**Use Case**: Container orchestrators (ECS, Kubernetes) restart the container if this fails.

---

### Readiness Check: `/health/ready`

**Purpose**: Are all dependencies (PostgreSQL, PostGIS, Redis) reachable?

**Response** (200 OK):

```json
{
  "status": "ok",
  "service": "extroly-api",
  "timestamp": "2025-01-27T10:30:00.000Z",
  "checks": {
    "database": "up",
    "postgis": "up",
    "redis": "up"
  }
}
```

**Response** (503 Service Unavailable):

```json
{
  "error": {
    "code": "SERVICE_UNAVAILABLE",
    "message": "One or more dependencies are unavailable.",
    "details": [
      { "field": "redis", "message": "down" }
    ]
  }
}
```

**Use Case**: Load balancers (ALB, NGINX) stop routing traffic if this fails.

---

## 4. Uptime Monitoring (UptimeRobot)

### Setup

1. Sign up: [https://uptimerobot.com](https://uptimerobot.com) (free tier: 50 monitors, 5-min interval)
2. Create monitor:
   - **Type**: HTTP(s)
   - **URL**: `https://api.extroly.com/health/ready`
   - **Interval**: 1 minute (Pro plan) or 5 minutes (Free)
   - **Alert When**: HTTP status != 200 or timeout > 30s
3. Add alert contacts:
   - Email: devops@extroly.com
   - Slack webhook: [https://hooks.slack.com/services/YOUR/WEBHOOK/URL](https://hooks.slack.com/services/YOUR/WEBHOOK/URL)

### Expected Uptime

- **Target**: 99.9% (< 43 minutes downtime/month)
- **Alerts**: Email + Slack for downtime > 2 minutes
- **Status Page**: Public status page at [https://status.extroly.com](https://status.extroly.com) (optional)

---

## 5. Database Performance Optimization

### Indexes Added (Migration `009_performance_indexes.sql`)

**Activity Discovery** (10x faster):
- `idx_activities_start_time_status` - Published future activities
- `idx_activities_location_gist` - Spatial queries (map clustering)
- `idx_activities_category_start` - Category filtering

**User Lookups** (10x faster):
- `idx_users_username` - Profile pages
- `idx_users_email` - Login
- `idx_users_phone` - OTP login

**Messaging** (10x faster):
- `idx_messages_activity_created` - Chat history
- `idx_messages_user_unread` - Unread count

**Connections** (10x faster):
- `idx_connections_requester` - Outgoing requests
- `idx_connections_target` - Incoming requests

**Safety** (10x faster):
- `idx_user_blocks_blocker` - Blocked users check
- `idx_reports_status_created` - Moderation queue

### Expected Performance

| Query Type | Before Indexes | After Indexes | Improvement |
|------------|---------------|---------------|-------------|
| Activity discovery | 200-500ms | 20-50ms | **10x faster** |
| Map clustering | 300-800ms | 30-80ms | **10x faster** |
| Participant lookups | 100-300ms | 10-30ms | **10x faster** |
| Message history | 150-400ms | 15-40ms | **10x faster** |
| Block check | 50-150ms | 5-15ms | **10x faster** |

### Monitor Index Usage

```sql
-- Check which indexes are being used
SELECT schemaname, tablename, indexname, idx_scan, idx_tup_read
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
ORDER BY idx_scan DESC;

-- Find unused indexes (candidates for removal)
SELECT schemaname, tablename, indexname
FROM pg_stat_user_indexes
WHERE idx_scan = 0 AND schemaname = 'public';

-- Check index sizes
SELECT schemaname, tablename, indexname,
       pg_size_pretty(pg_relation_size(indexrelid)) AS index_size
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
ORDER BY pg_relation_size(indexrelid) DESC;
```

---

## 6. Alert Strategy

### Critical Alerts (Immediate Action)

**Trigger Within**: 2 minutes  
**Channels**: Slack #alerts + Email + SMS (on-call)

- API down (health check fails 3 times in a row)
- Database connection lost
- Redis connection lost
- Error rate > 5% (more than 5% of requests fail)
- P95 latency > 2 seconds (slow for 95% of users)

### Warning Alerts (Investigate Soon)

**Trigger Within**: 15 minutes  
**Channels**: Slack #monitoring

- Slow requests > 500ms (sustained for 10+ minutes)
- Slow queries > 100ms (more than 10/minute)
- CPU usage > 80% (sustained for 10+ minutes)
- Memory usage > 85%
- Disk space < 20%

### Info Alerts (Track Over Time)

**Trigger Within**: Daily digest  
**Channels**: Slack #metrics

- Daily active users
- Daily activities created
- Daily messages sent
- Error count (grouped by type)
- Average response time

---

## 7. Sentry Integration with Slack

### Setup Slack Alerts

1. Go to Sentry project settings
2. Navigate to **Integrations** → **Slack**
3. Click **Add Slack Workspace**
4. Choose channel: `#alerts`
5. Configure alert rules:
   - **New Issue**: Send notification
   - **Issue Frequency**: > 10 events in 1 hour
   - **Issue Severity**: Error or Fatal

**Alert Format**:

```
🚨 New error in extroly-api (Production)
Error: Cannot read property 'id' of undefined
at ActivityService.getActivityById (activity.service.ts:45)
👤 Affected users: 3
🔗 View in Sentry
```

---

## 8. Monitoring Dashboard (Sentry)

### Key Metrics to Track

**Performance**:
- P50, P75, P95, P99 latency (target: P95 < 200ms)
- Throughput (requests/second)
- Apdex score (target: > 0.9)

**Errors**:
- Error rate (target: < 1%)
- Errors by endpoint
- Errors by user

**Transactions**:
- Slowest endpoints
- Most called endpoints
- Database query breakdown

---

## 9. Debugging Production Issues

### View Recent Errors

**Sentry Dashboard**:
1. Go to [https://sentry.io](https://sentry.io)
2. Select **extroly-api** project
3. Click **Issues** → Sort by **Last Seen**

**Example Issue**:

```
Error: Activity not found
  at ActivityService.getActivityById (activity.service.ts:45)
  at ActivityController.getActivity (activity.controller.ts:23)

Breadcrumbs:
  10:30:01 - User 123 logged in
  10:30:05 - GET /api/v1/activities/abc-456
  10:30:06 - Database query: SELECT * FROM activities WHERE id = 'abc-456'
  10:30:06 - Error: Activity not found

Context:
  User ID: 123
  Method: GET
  URL: /api/v1/activities/abc-456
  Duration: 45ms
  Status: 404
```

### Trace a Slow Request

**Sentry Performance**:
1. Go to **Performance** tab
2. Click on slow transaction (e.g., `GET /api/v1/discovery/activities` - 1200ms)
3. View span breakdown:
   - Database query: 800ms (slow!)
   - Redis cache: 50ms
   - Business logic: 350ms

**Fix**:
- Identified slow database query
- Added missing index
- Response time: 1200ms → 80ms ✅

---

## 10. Cost Estimates

| Service | Plan | Cost | Notes |
|---------|------|------|-------|
| **Sentry** | Developer | $26/month | 5K errors + 10K transactions |
| **UptimeRobot** | Free | $0 | 50 monitors, 5-min checks |
| **Slack** | Free | $0 | Unlimited messages |
| **CloudWatch** (AWS) | Pay-as-you-go | ~$5/month | Logs + metrics |
| **Total** | | **~$31/month** | MVP phase |

**Scale-up** (10K+ users):
- Sentry Team: $80/month (50K errors + 100K transactions)
- UptimeRobot Pro: $7/month (1-min checks, SMS alerts)
- Total: **~$92/month**

---

## 11. Troubleshooting

### "Sentry not capturing errors"

**Check**:
1. `SENTRY_DSN` is set in `.env`
2. `NODE_ENV=production` or `SENTRY_ENABLED=true`
3. Error is not in `ignoreErrors` list
4. Run `curl https://sentry.io/api/0/projects/<org>/<project>/` to test connectivity

**Test manually**:

```typescript
import * as Sentry from '@sentry/node';
Sentry.captureMessage('Test error from production');
```

### "Slow queries not logged"

**Check**:
1. `DatabasePerformanceLogger` is initialized
2. Query actually takes > 100ms (verify with `EXPLAIN ANALYZE`)
3. Check console logs for `[SLOW QUERY]`

---

## 12. Next Steps (Post-Launch)

### Week 1
- [ ] Review Sentry errors daily
- [ ] Fix top 5 most frequent errors
- [ ] Adjust alert thresholds based on actual traffic

### Week 2-4
- [ ] Optimize slowest endpoints (Sentry Performance)
- [ ] Add missing indexes for new slow queries
- [ ] Set up custom dashboards (Grafana + Loki - optional)

### Month 2+
- [ ] Implement user analytics (PostHog) - See Action #6 Phase 2
- [ ] A/B testing infrastructure
- [ ] Advanced performance monitoring (New Relic / Datadog)

---

**Questions?** Check [Sentry docs](https://docs.sentry.io/platforms/node/) or Slack #dev-ops
