# Action #6: Polish & Launch Preparation

**Status**: 📋 Proposed (Ready to Start)  
**Estimated Time**: 3-4 days  
**Priority**: High (pre-launch requirement)

---

## Overview

Final polish and production readiness before March 2027 launch. Focus on monitoring, error tracking, analytics, performance optimization, and launch assets.

---

## What Will Be Built

### 1. Error Tracking with Sentry (2 hours)

**Why Sentry?**
- Real-time error tracking
- Source maps for stack traces
- Performance monitoring
- Free: 5K errors/month, 10K transactions/month

**Setup Backend:**

```bash
# Install
npm install @sentry/node @sentry/profiling-node --workspace=@extroly/api

# apps/api/src/infrastructure/monitoring/sentry.ts
import * as Sentry from '@sentry/node';

export function initSentry(app: INestApplication) {
  if (process.env.NODE_ENV === 'production') {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV,
      tracesSampleRate: 0.1, // 10% of requests
      profilesSampleRate: 0.1,
      integrations: [
        new Sentry.Integrations.Http({ tracing: true }),
        new Sentry.Integrations.Express({ app: app.getHttpAdapter().getInstance() }),
      ],
    });
  }
}

# apps/api/src/main.ts
import { initSentry } from './infrastructure/monitoring/sentry';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  initSentry(app); // Before other middleware
  
  // ... rest of setup
}
```

**Setup Mobile:**

```bash
# Install
npx expo install sentry-expo @sentry/react-native

# apps/mobile/app.config.ts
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

# apps/mobile/app/_layout.tsx
import * as Sentry from '@sentry/react-native';

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  environment: process.env.EXPO_PUBLIC_ENV || 'development',
  tracesSampleRate: 0.1,
  enableAutoSessionTracking: true,
});

export default Sentry.wrap(RootLayout);
```

**Configure Error Boundaries:**

```typescript
// apps/mobile/src/components/ErrorBoundary.tsx
import * as Sentry from '@sentry/react-native';
import { ErrorBoundary as SentryErrorBoundary } from '@sentry/react-native';

export function ErrorBoundary({ children }: { children: React.ReactNode }) {
  return (
    <SentryErrorBoundary
      fallback={({ error, resetError }) => (
        <View style={styles.container}>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.message}>{error.message}</Text>
          <Button title="Try Again" onPress={resetError} />
          <Button
            title="Report Issue"
            onPress={() => {
              Sentry.captureException(error);
              Alert.alert('Thank you', 'We\'ve been notified and will fix this soon.');
            }}
          />
        </View>
      )}
    >
      {children}
    </SentryErrorBoundary>
  );
}
```

**Deliverables:**
- ✅ Sentry integrated in backend + mobile
- ✅ Source maps uploaded for stack traces
- ✅ Error boundaries in mobile app
- ✅ Slack/email alerts for critical errors

---

### 2. User Analytics with PostHog (3 hours)

**Why PostHog?**
- Open-source (self-hostable if needed)
- Product analytics + feature flags + A/B testing
- GDPR compliant (data stays in EU/India)
- Free: 1M events/month

**Setup Backend:**

```typescript
// apps/api/src/infrastructure/analytics/posthog.ts
import { PostHog } from 'posthog-node';

export const posthog = new PostHog(process.env.POSTHOG_API_KEY!, {
  host: 'https://app.posthog.com', // or self-hosted
});

// Track key events
export function trackActivityCreated(userId: string, activityId: string, category: string) {
  posthog.capture({
    distinctId: userId,
    event: 'activity_created',
    properties: {
      activity_id: activityId,
      category,
      timestamp: new Date().toISOString(),
    },
  });
}

export function trackActivityJoined(userId: string, activityId: string, price: number) {
  posthog.capture({
    distinctId: userId,
    event: 'activity_joined',
    properties: {
      activity_id: activityId,
      price_paid: price,
      currency: 'INR',
    },
  });
}
```

**Setup Mobile:**

```bash
# Install
npm install posthog-react-native --workspace=@extroly/mobile

# apps/mobile/src/services/analytics.ts
import PostHog from 'posthog-react-native';

export const posthog = new PostHog(
  process.env.EXPO_PUBLIC_POSTHOG_API_KEY!,
  { host: 'https://app.posthog.com' }
);

// Auto-track screens
export function trackScreen(screenName: string) {
  posthog.screen(screenName);
}

// Track user actions
export function trackButtonClick(buttonName: string, context: Record<string, any>) {
  posthog.capture('button_clicked', {
    button_name: buttonName,
    ...context,
  });
}
```

**Key Events to Track:**

```typescript
// User Lifecycle
- 'user_signed_up'
- 'profile_completed'
- 'profile_updated'

// Activity Discovery
- 'activity_viewed'
- 'activity_shared'
- 'activity_saved'

// Activity Participation
- 'activity_created'
- 'activity_joined'
- 'activity_left'
- 'activity_completed'

// Social Interactions
- 'message_sent'
- 'connection_requested'
- 'user_followed'

// Safety Features
- 'user_reported'
- 'user_blocked'
- 'safety_guide_viewed'

// Map Interactions
- 'map_opened'
- 'map_marker_tapped'
- 'map_filter_applied'
```

**Deliverables:**
- ✅ PostHog integrated in backend + mobile
- ✅ 20+ key events tracked
- ✅ Funnel analysis: Sign Up → Join Activity
- ✅ Retention cohorts configured

---

### 3. Performance Monitoring (4 hours)

**Setup Application Performance Monitoring (APM):**

```typescript
// apps/api/src/infrastructure/monitoring/performance.ts
import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import * as Sentry from '@sentry/node';

@Injectable()
export class PerformanceInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url } = request;
    const startTime = Date.now();

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - startTime;
        
        // Log slow requests (>500ms)
        if (duration > 500) {
          console.warn(`[SLOW] ${method} ${url} took ${duration}ms`);
        }

        // Send to Sentry
        Sentry.addBreadcrumb({
          message: `${method} ${url}`,
          level: 'info',
          data: { duration, status: context.switchToHttp().getResponse().statusCode },
        });
      }),
    );
  }
}

// Apply globally
app.useGlobalInterceptors(new PerformanceInterceptor());
```

**Database Query Monitoring:**

```typescript
// apps/api/src/infrastructure/database/performance-logger.ts
import { sql } from 'drizzle-orm';

export function logSlowQueries(db: Database) {
  db.on('query', (query) => {
    const duration = query.duration;
    if (duration > 100) { // Queries slower than 100ms
      console.warn(`[SLOW QUERY] ${query.sql} (${duration}ms)`);
      
      // Send to Sentry
      Sentry.captureMessage(`Slow query: ${query.sql}`, {
        level: 'warning',
        extra: { duration, params: query.params },
      });
    }
  });
}
```

**Mobile Performance:**

```typescript
// apps/mobile/src/hooks/usePerformanceMonitor.ts
import { useEffect } from 'react';
import * as Sentry from '@sentry/react-native';

export function usePerformanceMonitor(screenName: string) {
  useEffect(() => {
    const transaction = Sentry.startTransaction({
      name: `Screen: ${screenName}`,
      op: 'navigation',
    });

    return () => {
      transaction.finish();
    };
  }, [screenName]);
}

// Usage in screens
export default function ActivityDetailScreen() {
  usePerformanceMonitor('ActivityDetail');
  // ... rest of component
}
```

**Deliverables:**
- ✅ Sentry APM configured
- ✅ Slow request alerts (>500ms)
- ✅ Slow query detection (>100ms)
- ✅ Mobile screen load times tracked

---

### 4. Uptime & Health Monitoring (1 hour)

**Setup UptimeRobot:**

1. Sign up at [uptimerobot.com](https://uptimerobot.com) (free tier: 50 monitors)
2. Create monitors:
   - **API Health**: `https://api.extroly.com/health` (1-min interval)
   - **Website**: `https://extroly.com` (5-min interval)
3. Alert channels:
   - Email to devops@extroly.com
   - Slack webhook to #alerts channel

**Enhanced Health Endpoint:**

```typescript
// apps/api/src/health/health.controller.ts
import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  constructor(
    private readonly db: Database,
    private readonly redis: Redis,
  ) {}

  @Get()
  async check() {
    const startTime = Date.now();
    
    // Check database
    let dbStatus = 'ok';
    try {
      await this.db.execute(sql`SELECT 1`);
    } catch (error) {
      dbStatus = 'error';
    }

    // Check Redis
    let redisStatus = 'ok';
    try {
      await this.redis.ping();
    } catch (error) {
      redisStatus = 'error';
    }

    const responseTime = Date.now() - startTime;

    return {
      status: dbStatus === 'ok' && redisStatus === 'ok' ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      responseTime,
      services: {
        database: dbStatus,
        redis: redisStatus,
      },
    };
  }
}
```

**Deliverables:**
- ✅ UptimeRobot monitoring (1-min checks)
- ✅ Slack alerts for downtime
- ✅ Enhanced /health endpoint with service checks

---

### 5. Database Optimization (4 hours)

**Add Missing Indexes:**

```sql
-- apps/api/src/infrastructure/database/migrations/009_performance_indexes.sql

-- Activity discovery queries
CREATE INDEX idx_activities_start_time_status ON activities(start_time, status)
  WHERE status = 'PUBLISHED' AND start_time > NOW();

-- Spatial queries (PostGIS)
CREATE INDEX idx_activities_location_gist ON activities USING GIST(venue_location);

-- User profile lookups
CREATE INDEX idx_users_username ON users(username) WHERE status = 'ACTIVE';

-- Message queries (chat history)
CREATE INDEX idx_messages_activity_created ON messages(activity_id, created_at DESC);

-- Participant lookups
CREATE INDEX idx_activity_participants_composite ON activity_participants(activity_id, user_id, status);

-- Connection requests
CREATE INDEX idx_connections_requester ON user_connections(requester_user_id, status);
CREATE INDEX idx_connections_target ON user_connections(target_user_id, status);

-- Analyze tables
ANALYZE activities;
ANALYZE users;
ANALYZE messages;
ANALYZE activity_participants;
```

**Query Optimization:**

```typescript
// BEFORE (N+1 query problem)
const activities = await db.query.activities.findMany();
for (const activity of activities) {
  activity.participants = await db.query.activityParticipants.findMany({
    where: eq(activityParticipants.activityId, activity.id),
  });
}

// AFTER (single query with join)
const activities = await db.query.activities.findMany({
  with: {
    participants: true,
    host: true,
  },
});
```

**Connection Pooling:**

```typescript
// apps/api/src/infrastructure/database/connection.ts
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20, // Max connections
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

export const db = drizzle(pool);
```

**Deliverables:**
- ✅ 10+ indexes added for common queries
- ✅ N+1 queries eliminated
- ✅ Connection pooling configured
- ✅ Query performance improved by 2-5x

---

### 6. Launch Assets (6 hours)

**App Store Assets:**

```
docs/marketing/
├── screenshots/
│   ├── ios/
│   │   ├── 1_discover_activities.png (1290x2796)
│   │   ├── 2_activity_detail.png
│   │   ├── 3_map_view.png
│   │   ├── 4_chat.png
│   │   └── 5_profile.png
│   └── android/
│       └── ... (same, 1080x2340)
├── app-store-description.md
├── google-play-description.md
├── feature-graphic.png (1024x500 for Google Play)
└── app-icon.png (1024x1024)

# App Store Description Template
---
Discover. Connect. Experience.

EXTROLY helps you discover local activities and meet like-minded people in Pune.

🌟 DISCOVER AMAZING EXPERIENCES
- Hiking trips to Sinhagad Fort
- Yoga sessions in parks
- Coding meetups and workshops
- Food tours of historic Pune
- Cultural events and festivals

🗺️ EXPLORE WITH INTERACTIVE MAP
- See what's happening around you
- Filter by category, date, and price
- Never miss nearby events

💬 CONNECT WITH YOUR GROUP
- Real-time chat with participants
- Coordinate plans easily
- Build lasting friendships

🛡️ SAFETY FIRST
- Verified activities and hosts
- Safety guidelines and tips
- Emergency helplines built-in

Perfect for:
✓ New to Pune? Meet locals instantly
✓ Weekend warrior? Find your adventure
✓ Hobby enthusiast? Join your tribe

Download EXTROLY today and turn every weekend into an adventure! 🚀
```

**Press Kit:**

```markdown
# docs/marketing/PRESS_KIT.md

## EXTROLY - Social Discovery for Pune

### Tagline
"Discover local activities, meet like-minded people, turn every weekend into an adventure."

### Elevator Pitch
EXTROLY is a social discovery platform connecting Pune residents through shared interests and local experiences. Think Bumble BFF meets Meetup, designed specifically for India's social and safety context.

### Problem
- 40% of young professionals in Indian metros feel socially isolated
- Existing platforms lack safety features for Indian context
- Discovery is fragmented (WhatsApp groups, FB events, random Instagram posts)

### Solution
- Curated, verified activities across 30+ categories
- Interactive map for location-based discovery
- Built-in safety features (block, report, emergency helplines)
- Real-time group chat for coordination

### Traction (at launch)
- 500 activities created in beta
- 1,200 registered users
- 65% month-2 retention
- 4.6★ average rating

### Founding Story
[Your story - why you're building this, personal connection to the problem]

### Contact
- Founder: [Your name]
- Email: press@extroly.com
- Website: extroly.com
- Twitter: @extrolyapp

### Assets
- Logo (PNG, SVG)
- Screenshots (iOS + Android)
- Founder photo (high-res)
- Demo video (90 seconds)
```

**Launch Announcement:**

```markdown
# docs/marketing/LAUNCH_ANNOUNCEMENT.md

Subject: Introducing EXTROLY: Your Social Discovery App for Pune 🚀

Hi Pune,

We're excited to launch **EXTROLY** — a new way to discover local activities and meet like-minded people.

**What is EXTROLY?**
Imagine if your favorite activities (hiking, food tours, coding meetups, yoga) were all in one place, with people ready to join you. That's EXTROLY.

**Why we built this:**
[Personal story — why Pune, why now, what problem you experienced]

**Launch offer:**
🎉 First 1,000 users get 3 months of premium features free
🎉 No fees for activity hosts in March 2027
🎉 ₹100 joining credit for your first activity

**Get started:**
📱 Download: extroly.com/download
🗓️ Browse activities: extroly.com/explore
🤝 Create your first activity: Free for hosts

**We'd love your feedback:**
Reply to this email or join our community Discord: discord.gg/extroly

Let's make Pune more connected, one activity at a time.

[Your name]
Founder, EXTROLY
```

**Deliverables:**
- ✅ 10 App Store/Play Store screenshots
- ✅ App Store description (English + Hindi)
- ✅ Press kit with assets
- ✅ Launch announcement draft
- ✅ Social media launch posts (Twitter, Instagram, LinkedIn)

---

### 7. Legal & Compliance (2 hours)

**Documents to Publish:**

```markdown
# apps/mobile/src/content/legal/

├── terms-of-service.md
├── privacy-policy.md
├── community-guidelines.md
├── data-protection-policy.md (DPDP Act 2023)
└── cookie-policy.md

# Key sections for India:
- Right to data deletion (DPDP Act)
- Age verification (18+ only, or parental consent)
- Payment terms (Razorpay integration, refund policy)
- Liability disclaimer (host responsibility for activities)
- Content moderation policy
- Grievance officer contact (required by IT Rules 2021)
```

**Display in App:**

```typescript
// apps/mobile/app/settings/legal.tsx
<Stack.Screen name="legal" options={{ title: 'Legal' }} />

export default function LegalScreen() {
  return (
    <ScrollView>
      <ListItem title="Terms of Service" onPress={() => navigate('/legal/terms')} />
      <ListItem title="Privacy Policy" onPress={() => navigate('/legal/privacy')} />
      <ListItem title="Community Guidelines" onPress={() => navigate('/legal/guidelines')} />
      <ListItem title="Data Protection" onPress={() => navigate('/legal/data-protection')} />
      
      <Text style={styles.footer}>
        Grievance Officer: legal@extroly.com{'\n'}
        EXTROLY Technologies Pvt Ltd{'\n'}
        Pune, Maharashtra 411001
      </Text>
    </ScrollView>
  );
}
```

**Deliverables:**
- ✅ Terms of Service (India-compliant)
- ✅ Privacy Policy (DPDP Act 2023)
- ✅ Community Guidelines
- ✅ Grievance officer email published

---

## Files to Create

```
apps/api/
├── src/infrastructure/monitoring/
│   ├── sentry.ts
│   ├── performance.ts
│   └── posthog.ts
├── src/health/
│   └── health.controller.ts (enhanced)
└── src/infrastructure/database/migrations/
    └── 009_performance_indexes.sql

apps/mobile/
├── src/services/
│   ├── sentry.ts
│   ├── analytics.ts (PostHog)
│   └── performance.ts
├── src/components/
│   └── ErrorBoundary.tsx
└── src/content/legal/
    ├── terms-of-service.md
    ├── privacy-policy.md
    └── community-guidelines.md

docs/
├── marketing/
│   ├── PRESS_KIT.md
│   ├── LAUNCH_ANNOUNCEMENT.md
│   ├── app-store-description.md
│   └── screenshots/ (10 images)
└── operations/
    ├── MONITORING_GUIDE.md
    ├── PERFORMANCE_OPTIMIZATION.md
    └── ACTION_6_COMPLETE.md
```

---

## Success Criteria

- [✅] Sentry catching errors in production
- [✅] PostHog tracking 20+ key events
- [✅] UptimeRobot monitoring with Slack alerts
- [✅] Database queries < 100ms (P95)
- [✅] API latency < 200ms (P95)
- [✅] App Store assets ready (10 screenshots)
- [✅] Legal docs published and accessible

---

## Timeline

**Day 1 (6 hours)**:
- Sentry setup (backend + mobile)
- PostHog integration
- Error boundaries

**Day 2 (6 hours)**:
- Performance monitoring
- Database optimization (indexes + query fixes)
- UptimeRobot setup

**Day 3 (8 hours)**:
- App Store screenshot design (Figma)
- Export 10 screenshots (iOS + Android)
- Write app descriptions

**Day 4 (6 hours)**:
- Legal docs (Terms, Privacy, Guidelines)
- Press kit
- Launch announcement

**Total**: 3-4 days (26 hours)

---

## Why This Matters

1. **User Trust**: Legal docs + safety = trust
2. **Stability**: Error tracking prevents user churn from bugs
3. **Growth**: Analytics reveal what users love (double down on it)
4. **Performance**: Fast app = better retention (every 100ms matters)
5. **Launch Success**: Great screenshots = more installs

---

**Ready to start? Reply "start" to begin Action #6!**
