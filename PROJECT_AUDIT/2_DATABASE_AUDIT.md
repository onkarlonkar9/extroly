# DATABASE ARCHITECTURE AUDIT

**Project**: EXTROLY  
**Database**: Neon Postgres (Serverless)  
**Audit Date**: December 5, 2026

---

## DATABASE HEALTH SCORE: 3/10

**Critical Issues**: Schema migration conflict blocking development

---

## 🔴 CRITICAL FINDINGS

### DB-C-001: MIGRATION SYSTEM BROKEN

**Current State**:
```
Migrations Expected: 0001-0013 (13 total)
Migrations Applied: 0001-0002 (2 marked in schema_migrations)
Migrations Failing: 0003-0013 (11 blocked)
Actual Tables: 36 (from older/different schema)
```

**Problem**:
The database was populated using a different migration system (Flyway evidenced by `flyway_schema_history` table). Current Drizzle migrations cannot apply because:

1. Tables already exist (e.g., `communities`, `activities`)
2. Schema structure may differ from expected
3. `schema_migrations` table exists but only has 0001-0002 marked
4. Cannot run seed script because it checks for complete migrations

**Evidence from Error Log**:
```
[db:migrate] Migration 0003_communities_activities.sql failed: 
relation "communities" already exists
```

**Tables Found in Database** (from check-db.mjs output):
```
activities
activity_bookmarks
activity_categories
activity_comments
activity_connections
activity_reviews
activity_venue_details
blocks
communities
community_invitations
community_members
community_posts
flyway_schema_history       ⚠️ From different migration system
interests
media_assets
media_uploads
memberships
message_requests
messages
neighborhoods
notifications
password_reset_attempts
payments
profiles                     ⚠️ Should be user_profiles per migration
report_moderation_actions
reports
schema_migrations           ✅ Drizzle tracking table
spatial_ref_sys             ✅ PostGIS extension
user_device_tokens
user_follows
user_interests
user_notification_preferences
user_profiles
user_sessions
users
```

**Schema Drift Analysis**:

| Expected Table (from migrations) | Actual Table | Status |
|----------------------------------|--------------|---------|
| users | users | ✅ Exists |
| user_profiles | user_profiles | ✅ Exists |
| profiles | ❌ Should not exist | ⚠️ Duplicate? |
| activities | activities | ✅ Exists |
| communities | communities | ✅ Exists |
| community_members | community_members | ✅ Exists |
| conversations | ❓ Not listed | ⚠️ May be missing |
| conversation_members | ❓ Not listed | ⚠️ May be missing |
| messages | messages | ✅ Exists |
| connection_requests | ❓ Not listed | ⚠️ May be missing |
| user_connections | ❓ Not listed | ⚠️ May be missing |
| activity_participants | ❓ Not listed | ⚠️ CRITICAL - Needed for joins |
| activity_join_requests | ❓ Not listed | ⚠️ May be missing |
| saved_activities | ❓ Not listed | ⚠️ May be missing |
| spontaneous_availabilities | ❓ Not listed | ⚠️ CRITICAL - Feature broken |
| notification_preferences | ❓ Not listed | ⚠️ May be missing |
| moderation_actions | ❓ Not listed | ⚠️ May be missing |
| admin_audit_logs | ❓ Not listed | ⚠️ May be missing |

**Data Currently in Database**:
```
users: 0 rows
activities: 7 rows      ⚠️ Test data, can be lost
profiles: 6 rows        ⚠️ Orphaned? Should be user_profiles
communities: 1 row
```

---

### DB-C-002: MISSING CRITICAL TABLES

Based on application code requirements, these tables are MISSING or UNCERTAIN:

1. **activity_participants** (CRITICAL)
   - Required by: `apps/api/src/modules/activities/activities.service.ts`
   - Used for: Tracking who joined an activity
   - Impact: Cannot join activities, cannot see participant list

2. **spontaneous_availabilities** (CRITICAL)
   - Required by: `apps/api/src/modules/spontaneous/`
   - Migration: `0012_spontaneous_availabilities.sql`
   - Impact: Spontaneous feature completely broken (see C-002 in executive summary)

3. **conversations** (HIGH)
   - Required by: `apps/api/src/modules/messaging/`
   - Migration: `0004_connections_messaging.sql`
   - Impact: Cannot create direct messages or activity group chats

4. **conversation_members** (HIGH)
   - Required by: Messaging system
   - Impact: Cannot track chat participants, unread counts

5. **connection_requests** (HIGH)
   - Required by: `apps/api/src/modules/connections/`
   - Impact: Cannot send/accept connection requests

6. **user_connections** (HIGH)
   - Required by: Social graph
   - Impact: Cannot establish connections between users

---

## 📊 MIGRATION FILE ANALYSIS

### Migration 0001: extensions_ref.sql
**Status**: ✅ Applied  
**Tables Created**:
- PostGIS extension
- `neighborhoods` (Pune location data)
- `activity_categories`
- `interests`
- `set_updated_at()` trigger function

**Verification Needed**: Check if all tables from 0001 actually exist correctly

---

### Migration 0002: identity_media.sql
**Status**: ✅ Applied  
**Tables Created**:
- `users`
- `user_profiles`
- `user_interests`
- `notification_preferences`
- `user_sessions`
- `media_uploads`
- `media_assets`

**Found Anomaly**: Database has both `user_profiles` AND `profiles` tables. This suggests schema drift.

---

### Migration 0003: communities_activities.sql
**Status**: ❌ CANNOT APPLY  
**Error**: `relation "communities" already exists`

**Expected to Create**:
- `communities`
- `community_members`
- `activities`
- `activity_venue_details`
- `activity_participants` ⚠️ CRITICAL MISSING
- `activity_join_requests`
- `community_posts`
- `community_invitations`

**Problem**: Table exists but may have different structure. Cannot verify columns match.

---

### Migration 0004: connections_messaging.sql
**Status**: ❌ CANNOT APPLY

**Expected to Create**:
- `connection_requests`
- `user_connections`
- `conversations` ⚠️ CRITICAL MISSING
- `conversation_members` ⚠️ CRITICAL MISSING
- `messages`

**Impact**: Messaging and connections system likely broken

---

### Migration 0005: notifications_safety.sql
**Status**: ❌ CANNOT APPLY

**Expected to Create**:
- `notifications`
- `user_device_tokens`
- `blocks`
- `reports`
- `report_moderation_actions`

---

### Migration 0006: discovery_search_indexes.sql
**Status**: ❌ CANNOT APPLY

**Expected to Create**:
- Indexes for activity discovery queries
- GIN indexes for text search
- Spatial indexes for location queries

**Impact**: Performance may be degraded without these indexes

---

### Migration 0007-0011: Additional Features
**Status**: ❌ CANNOT APPLY

Tables for:
- Activity cancellation history
- Expo push notifications
- Account deletion/retention
- Social features (follows, bookmarks)
- Reviews and ratings
- Admin audit logs

---

### Migration 0012: spontaneous_availabilities.sql
**Status**: ❌ CANNOT APPLY

**Critical**: This migration creates the `spontaneous_availabilities` table required for the spontaneous feature (C-002).

**Expected Schema**:
```sql
CREATE TABLE spontaneous_availabilities (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users,
  activity_category_id UUID REFERENCES activity_categories,
  location GEOGRAPHY(Point, 4326),
  radius_km INTEGER,
  status VARCHAR,
  available_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ
);
```

---

### Migration 0013: add_location_to_spontaneous.sql
**Status**: ❌ CANNOT APPLY

Adds location fields to spontaneous_availabilities table.

---

## 🔧 RECOMMENDED SOLUTIONS

### OPTION A: CLEAN SLATE (RECOMMENDED FOR DEVELOPMENT)

**Steps**:
1. Backup current database (if any prod data)
2. Drop ALL tables in Neon database:
   ```sql
   DROP SCHEMA public CASCADE;
   CREATE SCHEMA public;
   GRANT ALL ON SCHEMA public TO neondb_owner;
   ```
3. Run all migrations 0001-0013 fresh:
   ```bash
   npm run db:migrate --workspace=@extroly/api
   ```
4. Run seed script:
   ```bash
   npm run db:seed --workspace=@extroly/api
   ```
5. Verify all 36+ tables created correctly

**Pros**:
- Clean, predictable schema
- All migrations applied correctly
- Seed data populated
- No schema drift

**Cons**:
- Loses 7 existing activities, 6 profiles (acceptable for dev)

**Time**: 30 minutes

**Risk**: LOW

---

### OPTION B: SCHEMA RECONCILIATION (NOT RECOMMENDED)

**Steps**:
1. Compare migration files against actual schema
2. Manually create missing tables
3. Alter existing tables to match expected structure
4. Manually insert migration records into schema_migrations
5. Calculate correct checksums for all migrations
6. Mark as applied

**Pros**:
- Keeps existing data

**Cons**:
- Extremely error-prone
- May miss subtle differences
- Hard to verify correctness
- Future migrations may still fail

**Time**: 4-6 hours

**Risk**: HIGH

---

### OPTION C: NEW BRANCH (RECOMMENDED FOR PRODUCTION)

**Steps**:
1. Create new Neon database branch:
   ```bash
   neonctl branches create --name clean-schema
   ```
2. Update DATABASE_URL to new branch
3. Run all migrations fresh
4. Run seed script
5. Test application thoroughly
6. Switch production to new branch when ready

**Pros**:
- Keeps old database intact
- Clean schema
- Can compare side-by-side
- Easy rollback

**Cons**:
- Need to migrate real user data later (if any)

**Time**: 1 hour

**Risk**: LOW

---

## 🎯 IMMEDIATE ACTIONS

1. **DECIDE MIGRATION STRATEGY** (Choose Option A, B, or C)
2. **BACKUP CURRENT DATA** (if any value)
3. **EXECUTE CHOSEN SOLUTION**
4. **VERIFY SCHEMA** after migrations
5. **RUN SEED SCRIPT**
6. **UPDATE DOCUMENTATION** with correct DATABASE_URL

---

## 📋 DATABASE SCHEMA VERIFICATION CHECKLIST

After fixing migrations, verify:

- [ ] All 13 migrations applied successfully
- [ ] `schema_migrations` table has 13 rows
- [ ] All expected tables exist (see expected table list)
- [ ] Foreign key constraints working
- [ ] Indexes created correctly
- [ ] PostGIS extension loaded
- [ ] Seed data populated
- [ ] Application connects successfully
- [ ] Can create/read/update/delete test records

---

## 🗄️ EXPECTED FINAL SCHEMA (Post-Migration)

**Total Tables**: ~40+

**Core Tables**:
- users, user_profiles, user_sessions
- activities, activity_participants, activity_join_requests
- communities, community_members, community_posts
- conversations, conversation_members, messages
- connection_requests, user_connections
- spontaneous_availabilities
- notifications, user_device_tokens
- media_uploads, media_assets
- blocks, reports, report_moderation_actions
- admin_audit_logs

**Reference Tables**:
- neighborhoods (Pune areas)
- activity_categories
- interests

**System Tables**:
- schema_migrations (Drizzle tracking)
- spatial_ref_sys (PostGIS)

---

## 🔐 DATABASE SECURITY

### Current Configuration
```
Host: ep-dawn-field-bdy6kdya-pooler.c-8.us-east-2.aws.neon.tech
Database: neondb
User: neondb_owner
SSL Mode: require (verified working)
Connection: Pooled (using -pooler endpoint)
```

### Security Assessment

✅ **Good**:
- SSL/TLS enforced
- Using pooled connection (better for serverless)
- Password appears strong (20+ characters)
- Not using default superuser

⚠️ **Recommendations**:
- Rotate database password quarterly
- Create separate read-only user for analytics
- Enable Neon audit logging
- Monitor query performance with pg_stat_statements
- Set up automatic backups (Neon handles this)

---

## 📈 PERFORMANCE RECOMMENDATIONS

### After Migrations Fixed

1. **Add Missing Indexes** (if not in migrations):
   ```sql
   -- Activities by location (most common query)
   CREATE INDEX idx_activities_location_gist 
     ON activities USING GIST(venue_location);
   
   -- Activities by time range
   CREATE INDEX idx_activities_time_range 
     ON activities(start_time, end_time) 
     WHERE status = 'PUBLISHED';
   
   -- User connections lookup (bidirectional)
   CREATE INDEX idx_user_connections_composite
     ON user_connections(user_a_id, user_b_id);
   ```

2. **Enable Query Monitoring**:
   - Set up pg_stat_statements
   - Monitor slow queries (> 100ms)
   - Identify N+1 query patterns

3. **Connection Pooling**:
   - Already using pooler endpoint ✅
   - Consider adding PgBouncer for even better pooling

4. **Database Maintenance**:
   - VACUUM ANALYZE weekly (Neon may auto-handle)
   - Monitor table bloat
   - Review unused indexes

---

## 🧪 TESTING REQUIREMENTS

### Post-Migration Tests

Create test script: `scripts/verify-database.mjs`

```javascript
// Verify all critical tables exist
const requiredTables = [
  'users', 'user_profiles', 'activities', 'activity_participants',
  'communities', 'conversations', 'messages', 'spontaneous_availabilities'
];

// Verify foreign keys work
// INSERT test record → should enforce constraints

// Verify indexes exist
// \d+ activities → should show indexes

// Verify triggers work
// UPDATE activity → updated_at should change
```

Run after every migration fix.

---

## 📊 DATA MIGRATION STRATEGY

If production data exists (currently only 7 activities, 6 profiles):

### ETL Plan

1. **EXTRACT**:
   ```sql
   COPY activities TO '/tmp/activities.csv' CSV HEADER;
   COPY profiles TO '/tmp/profiles.csv' CSV HEADER;
   ```

2. **TRANSFORM**:
   - Map `profiles` to `user_profiles` schema
   - Ensure UUIDs valid
   - Fill required fields with defaults if missing

3. **LOAD**:
   ```bash
   # After clean migration
   node scripts/import-legacy-data.js
   ```

**Effort**: 4 hours  
**Priority**: Only if production data valuable

---

## ✅ DATABASE AUDIT CONCLUSION

**Status**: 🔴 CRITICAL - Blocking Development

**Primary Issue**: Migration conflict prevents schema setup

**Data Risk**: Low (only 7 activities, 6 profiles)

**Recommended Action**: OPTION A (Clean Slate) or OPTION C (New Branch)

**Timeline**: 30-60 minutes to fix

**Blocker for**:
- Seed data
- Feature development
- Testing
- Production deployment

---

**Next Step**: Choose migration strategy and execute IMMEDIATELY before any other development work.

