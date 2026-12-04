# Database Optimization & Performance Tuning

> **Document:** Technical Deep-Dive  
> **Focus:** PostgreSQL + PostGIS query optimization, indexing strategy, scaling  
> **Target:** <50ms P95 for all queries, 10K+ QPS at scale

---

## Table of Contents

1. [Index Strategy](#1-index-strategy)
2. [Query Optimization](#2-query-optimization)
3. [Connection Pooling](#3-connection-pooling)
4. [Read Replicas](#4-read-replicas)
5. [Partitioning Strategy](#5-partitioning-strategy)
6. [Monitoring & Debugging](#6-monitoring--debugging)

---

## 1. Index Strategy

### 1.1 Current Indexes (From Migrations)

```sql
-- Migration 0003: Activities & Communities
CREATE INDEX idx_activities_venue_location_gist
  ON activities USING GIST (venue_location);

CREATE INDEX idx_activities_venue_geometry_gist
  ON activities USING GIST ((venue_location::geometry));

-- Migration 0007: Host Cancellation History (TASK-023)
-- (Additional indexes)
```

### 1.2 Recommended Additional Indexes

```sql
-- ========================================
-- CRITICAL: Add these for MVP performance
-- ========================================

-- 1. Activity Discovery (Home/Explore)
-- Used by: GET /discovery/home, GET /discovery/explore
CREATE INDEX idx_activities_discovery
  ON activities (status, start_time)
  WHERE status = 'PUBLISHED'
    AND start_time > NOW()
    AND start_time < NOW() + INTERVAL '14 days';

-- Why: Filters most queries upfront (status + time range)
-- Impact: 80% of discovery queries use this
-- Size: ~10MB for 100K activities

-- 2. Activity Map Queries (Spatial + Time)
-- Used by: GET /discovery/map
CREATE INDEX idx_activities_map_optimized
  ON activities USING GIST ((venue_location::geometry))
  WHERE status = 'PUBLISHED'
    AND start_time > NOW();

-- Why: Combines spatial with time filter
-- Impact: Map queries <20ms (down from 100ms+)
-- Size: ~15MB for 100K activities

-- 3. User Blocks (Safety)
-- Used by: All discovery/messaging queries
CREATE INDEX idx_user_blocks_blocker
  ON user_blocks (blocker_id);

CREATE INDEX idx_user_blocks_blocked
  ON user_blocks (blocked_id);

-- Why: Every query checks blocks
-- Impact: Block filtering <5ms (down from 50ms+)
-- Size: ~1MB per 10K blocks

-- 4. Activity Participants (Join Status)
-- Used by: Activity detail, participants list
CREATE INDEX idx_activity_participants_status
  ON activity_participants (activity_id, status)
  WHERE status IN ('JOINED', 'PENDING', 'INVITED');

-- Why: Count seats, check membership
-- Impact: Join validation <10ms
-- Size: ~5MB for 50K participants

-- 5. Messages (Conversation History)
-- Used by: GET /conversations/:id/messages
CREATE INDEX idx_messages_conversation_time
  ON messages (conversation_id, created_at DESC)
  WHERE deleted_at IS NULL;

-- Why: Paginated message history
-- Impact: Message fetch <15ms
-- Size: ~20MB for 1M messages

-- 6. Connections (Relationship Status)
-- Used by: Connections list, mutual friends
CREATE INDEX idx_connections_user_a
  ON user_connections (user_a_id, created_at DESC);

CREATE INDEX idx_connections_user_b
  ON user_connections (user_b_id, created_at DESC);

-- Why: Bidirectional lookups
-- Impact: Connection checks <5ms
-- Size: ~2MB per 10K connections

-- 7. Notifications (Unread Count)
-- Used by: GET /notifications
CREATE INDEX idx_notifications_user_unread
  ON notifications (user_id, created_at DESC)
  WHERE read_at IS NULL;

-- Why: Unread notification badge
-- Impact: Badge query <5ms
-- Size: ~5MB for 100K notifications
```

### 1.3 Index Maintenance

```sql
-- Analyze tables after bulk inserts (seed data)
ANALYZE activities;
ANALYZE messages;
ANALYZE user_blocks;

-- Reindex periodically (monthly in production)
REINDEX INDEX CONCURRENTLY idx_activities_discovery;
REINDEX INDEX CONCURRENTLY idx_activities_map_optimized;

-- Monitor index bloat
SELECT 
  schemaname,
  tablename,
  indexname,
  pg_size_pretty(pg_relation_size(indexrelid)) AS index_size,
  idx_scan AS index_scans,
  idx_tup_read AS tuples_read,
  idx_tup_fetch AS tuples_fetched
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
ORDER BY pg_relation_size(indexrelid) DESC;

-- Drop unused indexes (zero scans after 1 week)
-- Be careful! Verify query plans first
DROP INDEX CONCURRENTLY idx_unused_index;
```

---

## 2. Query Optimization

### 2.1 Activity Discovery (Home Feed)

**Current Query (Needs Optimization):**

```sql
-- ❌ SLOW: Sorts entire table, then filters
SELECT 
  a.id,
  a.title,
  a.start_time,
  a.max_participants,
  COUNT(ap.user_id) FILTER (WHERE ap.status = 'JOINED') as joined_count
FROM activities a
LEFT JOIN activity_participants ap ON a.id = ap.activity_id
WHERE a.status = 'PUBLISHED'
  AND a.start_time > NOW()
  AND a.start_time < NOW() + INTERVAL '14 days'
  -- Block filtering
  AND NOT EXISTS (
    SELECT 1 FROM user_blocks b
    WHERE (b.blocker_id = $1 AND b.blocked_id = a.host_user_id)
       OR (b.blocker_id = a.host_user_id AND b.blocked_id = $1)
  )
GROUP BY a.id
ORDER BY a.start_time ASC
LIMIT 20;

-- Query plan: Seq Scan → Slow!
-- Time: ~200ms for 10K activities
```

**Optimized Query:**

```sql
-- ✅ FAST: Uses idx_activities_discovery
SELECT 
  a.id,
  a.title,
  a.start_time,
  a.max_participants,
  COALESCE(ap.joined_count, 0) as joined_count
FROM activities a
LEFT JOIN LATERAL (
  SELECT COUNT(*) as joined_count
  FROM activity_participants
  WHERE activity_id = a.id
    AND status = 'JOINED'
) ap ON true
WHERE a.status = 'PUBLISHED'
  AND a.start_time > NOW()
  AND a.start_time < NOW() + INTERVAL '14 days'
  -- Optimized block filtering (use anti-join)
  AND NOT EXISTS (
    SELECT 1 FROM user_blocks
    WHERE blocker_id = $1
      AND blocked_id = a.host_user_id
    LIMIT 1
  )
  AND NOT EXISTS (
    SELECT 1 FROM user_blocks
    WHERE blocker_id = a.host_user_id
      AND blocked_id = $1
    LIMIT 1
  )
ORDER BY a.start_time ASC
LIMIT 20;

-- Query plan: Index Scan → Fast!
-- Time: ~15ms for 10K activities
```

**Key Optimizations:**
1. Use partial index (`idx_activities_discovery`)
2. LATERAL join for participant count (avoids GROUP BY)
3. Split block check into 2 EXISTS (uses both block indexes)
4. LIMIT early (stops after 20 results)

### 2.2 Map Bounding Box Query

**Optimized Version (Already in TASK-026):**

```sql
-- ✅ Already optimized with geometry cast
SELECT 
  a.id,
  a.title,
  ST_X(a.venue_location::geometry) as lng,
  ST_Y(a.venue_location::geometry) as lat,
  c.color as category_color
FROM activities a
JOIN activity_categories c ON a.category_id = c.id
WHERE a.status = 'PUBLISHED'
  AND a.start_time > NOW()
  AND ST_MakeEnvelope($1, $2, $3, $4, 4326) && a.venue_location::geometry
  -- Block filtering
  AND NOT EXISTS (...)
LIMIT 500;

-- Query plan: Bitmap Index Scan on idx_activities_map_optimized
-- Time: ~12ms for 1,000 results in viewport
```

### 2.3 Message History (Paginated)

**Cursor-Based Pagination:**

```sql
-- ✅ Efficient cursor pagination
SELECT 
  m.id,
  m.sender_user_id,
  m.text,
  m.created_at,
  u.display_name as sender_name
FROM messages m
JOIN users u ON m.sender_user_id = u.id
WHERE m.conversation_id = $1
  AND m.deleted_at IS NULL
  AND m.created_at < $2 -- cursor (last message timestamp)
ORDER BY m.created_at DESC
LIMIT 50;

-- Query plan: Index Scan on idx_messages_conversation_time
-- Time: ~8ms for 50 messages

-- ❌ AVOID: Offset pagination (slow for page 100+)
-- SELECT * FROM messages OFFSET 5000 LIMIT 50;
-- Time: ~500ms (scans 5,000 rows, then returns 50)
```

### 2.4 Participant Count (Avoid N+1)

**Problem:** Fetching participant counts for 20 activities = 21 queries

```typescript
// ❌ BAD: N+1 query problem
const activities = await db.select().from(activitiesSchema).limit(20);

for (const activity of activities) {
  const count = await db
    .select({ count: sql`COUNT(*)` })
    .from(activityParticipantsSchema)
    .where(eq(activityParticipantsSchema.activityId, activity.id));
  
  activity.joinedCount = count[0].count;
}
// Total queries: 21 (1 + 20)
// Time: ~200ms
```

**Solution:** Batch with JOIN or subquery

```typescript
// ✅ GOOD: Single query with subquery
const activities = await db
  .select({
    id: activitiesSchema.id,
    title: activitiesSchema.title,
    joinedCount: sql<number>`(
      SELECT COUNT(*)
      FROM activity_participants
      WHERE activity_id = ${activitiesSchema.id}
        AND status = 'JOINED'
    )`,
  })
  .from(activitiesSchema)
  .limit(20);

// Total queries: 1
// Time: ~25ms
```

---

## 3. Connection Pooling

### 3.1 Drizzle Pool Configuration

```typescript
// apps/api/src/infrastructure/database/database.module.ts

import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';

export class DatabaseModule {
  static forRoot() {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      
      // Connection pool settings
      max: 20, // Max concurrent connections
      min: 2,  // Min idle connections
      idleTimeoutMillis: 30000, // Close idle after 30s
      connectionTimeoutMillis: 5000, // Connection timeout 5s
      
      // Statement timeout (prevent long-running queries)
      statement_timeout: 10000, // 10s max per query
      
      // Keepalive (detect dead connections)
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });

    // Error handling
    pool.on('error', (err) => {
      console.error('Unexpected database error:', err);
      // Don't exit process, pool will recover
    });

    const db = drizzle(pool);

    return {
      pool,
      db,
    };
  }
}
```

### 3.2 Connection Pool Monitoring

```typescript
// Add endpoint to monitor pool health

@Controller('admin')
export class AdminController {
  
  @Get('db-stats')
  @UseGuards(AdminGuard)
  async getDatabaseStats() {
    const pool = this.databaseService.getPool();

    return {
      totalCount: pool.totalCount,      // Total connections
      idleCount: pool.idleCount,        // Idle connections
      waitingCount: pool.waitingCount,  // Queries waiting for connection
      
      // Alerts
      alerts: [
        pool.waitingCount > 5 && 'Pool exhausted - increase max connections',
        pool.idleCount === 0 && 'No idle connections - queries may queue',
      ].filter(Boolean),
    };
  }
}
```

**Target Metrics:**
- `idleCount`: 2-5 (healthy buffer)
- `waitingCount`: 0 (no queuing)
- `totalCount`: <max (not exhausted)

**Red Flags:**
- `waitingCount >5`: Pool too small or slow queries
- `totalCount === max`: Pool exhausted, increase `max`
- `idleCount === max`: Underutilized, decrease `max`

---

## 4. Read Replicas

### 4.1 When to Add Read Replicas

**Thresholds:**
- Primary CPU >70% consistently
- Read QPS >500/sec
- Write QPS <50/sec (most queries are reads)
- User base >10K concurrent

**Cost/Benefit:**
- AWS RDS Read Replica: ~$100/month
- Reduces primary load by 60-80%
- Improves read latency (route to nearest region)

### 4.2 Implementation

```typescript
// apps/api/src/infrastructure/database/database.module.ts

export class DatabaseModule {
  static forRoot() {
    return {
      // Primary (write queries)
      primary: new Pool({
        connectionString: process.env.DATABASE_PRIMARY_URL,
        max: 10,
      }),
      
      // Replica (read queries)
      replica: new Pool({
        connectionString: process.env.DATABASE_REPLICA_URL,
        max: 20, // Can handle more reads
      }),
    };
  }
}

// Use in services
export class DiscoveryService {
  constructor(private db: DatabaseService) {}

  // Read query → use replica
  async getHomeFeed(userId: string) {
    return this.db.replica.query(sql`
      SELECT * FROM activities WHERE ...
    `);
  }

  // Write query → use primary
  async createActivity(dto: CreateActivityDto) {
    return this.db.primary.query(sql`
      INSERT INTO activities ...
    `);
  }
}
```

### 4.3 Replication Lag Handling

**Problem:** Replica may be 100-500ms behind primary

**Solution:** Read-after-write consistency

```typescript
// After creating activity, force primary read
export class ActivitiesService {
  async createActivity(dto: CreateActivityDto) {
    // Write to primary
    const activity = await this.db.primary.insert(...);

    // Invalidate cache
    await this.cacheService.del(`activity:${activity.id}`);

    return activity;
  }

  async getActivityDetail(activityId: string, options: { forcePrimary?: boolean } = {}) {
    // If just created, read from primary (avoid replication lag)
    const pool = options.forcePrimary ? this.db.primary : this.db.replica;

    return pool.select(...)
      .from(activitiesSchema)
      .where(eq(activitiesSchema.id, activityId));
  }
}

// In controller
@Post('activities')
async createActivity(@Body() dto: CreateActivityDto) {
  const activity = await this.activitiesService.createActivity(dto);

  // Return data from primary (consistent read)
  return this.activitiesService.getActivityDetail(activity.id, {
    forcePrimary: true,
  });
}
```

---

## 5. Partitioning Strategy

### 5.1 When to Partition

**Thresholds:**
- Table size >100GB
- Query times degrading despite indexes
- Archival strategy needed (delete old data)

**Use Cases:**
- `messages`: Partition by month (archive old chats)
- `notifications`: Partition by month (archive read notifications)
- `activities`: Partition by city (multi-region expansion)

### 5.2 Time-Based Partitioning (Messages)

```sql
-- Future optimization (Phase 3+)

-- 1. Create parent table
CREATE TABLE messages (
  id UUID NOT NULL,
  conversation_id UUID NOT NULL,
  sender_user_id UUID NOT NULL,
  text TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  -- ... other columns
) PARTITION BY RANGE (created_at);

-- 2. Create monthly partitions
CREATE TABLE messages_2027_01 PARTITION OF messages
  FOR VALUES FROM ('2027-01-01') TO ('2027-02-01');

CREATE TABLE messages_2027_02 PARTITION OF messages
  FOR VALUES FROM ('2027-02-01') TO ('2027-03-01');

-- 3. Create indexes on each partition
CREATE INDEX idx_messages_2027_01_conversation
  ON messages_2027_01 (conversation_id, created_at DESC);

-- 4. Auto-create partitions (pg_partman extension)
SELECT create_parent('public.messages', 'created_at', 'native', 'monthly');
SELECT run_maintenance();

-- 5. Archive old partitions
-- Detach partition (makes it a regular table)
ALTER TABLE messages DETACH PARTITION messages_2026_01;

-- Move to archive database or S3
pg_dump messages_2026_01 | aws s3 cp - s3://extroly-archives/messages_2026_01.sql.gz

-- Drop from primary
DROP TABLE messages_2026_01;
```

### 5.3 List Partitioning (Multi-City)

```sql
-- Future optimization (Phase 2+)

-- Partition activities by city
CREATE TABLE activities (
  id UUID NOT NULL,
  city TEXT NOT NULL, -- 'pune', 'mumbai', 'bangalore'
  -- ... other columns
) PARTITION BY LIST (city);

-- Create city-specific partitions
CREATE TABLE activities_pune PARTITION OF activities
  FOR VALUES IN ('pune');

CREATE TABLE activities_mumbai PARTITION OF activities
  FOR VALUES IN ('mumbai');

-- Queries automatically route to correct partition
SELECT * FROM activities
WHERE city = 'pune'
  AND status = 'PUBLISHED';

-- Query plan: Scan only activities_pune partition
```

---

## 6. Monitoring & Debugging

### 6.1 Slow Query Log

```sql
-- Enable slow query logging (PostgreSQL 14+)
ALTER SYSTEM SET log_min_duration_statement = 100; -- Log queries >100ms
SELECT pg_reload_conf();

-- View slow queries
SELECT 
  query,
  calls,
  total_exec_time / calls AS avg_time_ms,
  max_exec_time AS max_time_ms
FROM pg_stat_statements
WHERE mean_exec_time > 100
ORDER BY total_exec_time DESC
LIMIT 20;

-- Requires pg_stat_statements extension
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
```

### 6.2 Query Plan Analysis

```sql
-- Explain query execution plan
EXPLAIN (ANALYZE, BUFFERS, VERBOSE, COSTS)
SELECT * FROM activities
WHERE status = 'PUBLISHED'
  AND start_time > NOW()
ORDER BY start_time ASC
LIMIT 20;

-- Look for red flags:
-- ❌ Seq Scan (should be Index Scan)
-- ❌ Sort (should use index order)
-- ❌ Rows >>actual (inefficient filter)
```

**Example Output:**

```
Limit  (cost=0.42..2.89 rows=20)
  ->  Index Scan using idx_activities_discovery
      Index Cond: ((status = 'PUBLISHED') AND (start_time > now()))
      Rows: 20
      Buffers: shared hit=25
```

**Good Signs:**
- ✅ Index Scan (not Seq Scan)
- ✅ Low buffer reads (<100)
- ✅ Actual rows ≈ estimated rows

### 6.3 Lock Monitoring

```sql
-- Check for lock contention
SELECT 
  blocked_locks.pid AS blocked_pid,
  blocked_activity.usename AS blocked_user,
  blocking_locks.pid AS blocking_pid,
  blocking_activity.usename AS blocking_user,
  blocked_activity.query AS blocked_statement,
  blocking_activity.query AS blocking_statement
FROM pg_catalog.pg_locks blocked_locks
JOIN pg_catalog.pg_stat_activity blocked_activity 
  ON blocked_activity.pid = blocked_locks.pid
JOIN pg_catalog.pg_locks blocking_locks 
  ON blocking_locks.locktype = blocked_locks.locktype
  AND blocking_locks.database IS NOT DISTINCT FROM blocked_locks.database
  AND blocking_locks.relation IS NOT DISTINCT FROM blocked_locks.relation
  AND blocking_locks.page IS NOT DISTINCT FROM blocked_locks.page
  AND blocking_locks.tuple IS NOT DISTINCT FROM blocked_locks.tuple
  AND blocking_locks.virtualxid IS NOT DISTINCT FROM blocked_locks.virtualxid
  AND blocking_locks.transactionid IS NOT DISTINCT FROM blocked_locks.transactionid
  AND blocking_locks.classid IS NOT DISTINCT FROM blocked_locks.classid
  AND blocking_locks.objid IS NOT DISTINCT FROM blocked_locks.objid
  AND blocking_locks.objsubid IS NOT DISTINCT FROM blocked_locks.objsubid
  AND blocking_locks.pid != blocked_locks.pid
JOIN pg_catalog.pg_stat_activity blocking_activity 
  ON blocking_activity.pid = blocking_locks.pid
WHERE NOT blocked_locks.granted;

-- If locks found, kill blocking query
SELECT pg_terminate_backend(<blocking_pid>);
```

### 6.4 Database Size Monitoring

```sql
-- Table sizes
SELECT 
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size,
  pg_total_relation_size(schemaname||'.'||tablename) AS size_bytes
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY size_bytes DESC;

-- Index sizes
SELECT 
  indexname,
  tablename,
  pg_size_pretty(pg_relation_size(indexrelid)) AS size
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
ORDER BY pg_relation_size(indexrelid) DESC;

-- Database growth rate (track weekly)
SELECT 
  pg_size_pretty(pg_database_size('extroly_prod')) AS current_size;
```

---

## 7. Performance Checklist

### Week 1-2: MVP Indexes
- [ ] Add `idx_activities_discovery`
- [ ] Add `idx_activities_map_optimized`
- [ ] Add `idx_user_blocks_blocker` + `idx_user_blocks_blocked`
- [ ] Run ANALYZE on all tables
- [ ] Verify query plans with EXPLAIN

### Week 3-4: Query Optimization
- [ ] Optimize Home feed query
- [ ] Optimize Map bounding box query
- [ ] Fix N+1 queries in activity list
- [ ] Measure P95 latency (<50ms target)

### Week 5-6: Connection Pooling
- [ ] Configure pg Pool (max: 20)
- [ ] Add pool monitoring endpoint
- [ ] Load test (500 QPS)
- [ ] Measure pool exhaustion

### Month 3-6: Read Replicas
- [ ] Deploy read replica
- [ ] Route read queries to replica
- [ ] Handle replication lag
- [ ] Measure primary CPU reduction

---

## 8. Troubleshooting

### Issue: Slow Home feed query

**Check:**
```sql
EXPLAIN ANALYZE
SELECT * FROM activities WHERE status = 'PUBLISHED'...

-- If you see "Seq Scan", index not used
```

**Fix:**
```sql
-- Ensure index exists
CREATE INDEX IF NOT EXISTS idx_activities_discovery ...

-- Update statistics
ANALYZE activities;

-- Verify index is used
EXPLAIN SELECT * FROM activities WHERE ...
-- Should show: Index Scan using idx_activities_discovery
```

### Issue: Pool exhausted (waitingCount >0)

**Check:**
```typescript
const stats = await pool.stats();
console.log('Waiting:', stats.waitingCount); // Should be 0
```

**Fix:**
1. Increase `max` pool size (10 → 20)
2. Optimize slow queries (reduce hold time)
3. Add read replica (distribute load)

### Issue: High database CPU

**Check:**
```sql
-- Find most expensive queries
SELECT query, calls, total_exec_time
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 10;
```

**Fix:**
1. Add missing indexes
2. Optimize top 3 queries
3. Add Redis caching
4. Consider read replica

---

## 9. References

- **PostgreSQL Performance Tuning:** https://wiki.postgresql.org/wiki/Performance_Optimization
- **PostGIS Performance:** https://postgis.net/docs/performance_tips.html
- **pg_stat_statements:** https://www.postgresql.org/docs/current/pgstatstatements.html
- **Drizzle ORM:** https://orm.drizzle.team/docs/performance

---

**Next:** Add critical indexes, measure query performance

**Target:** <50ms P95 for all queries

---

*Fast queries = happy users. Optimize early.* 🚀
