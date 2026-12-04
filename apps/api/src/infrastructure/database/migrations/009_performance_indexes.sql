-- Performance Optimization Indexes
-- Action #6: Polish & Launch Prep
-- Created: January 2025

-- ============================================================
-- Activity Discovery Queries (most common queries)
-- ============================================================

-- Index for published activities with future start times
-- Covers: Home feed, Explore page, Map discovery
CREATE INDEX IF NOT EXISTS idx_activities_start_time_status 
ON activities(start_time, status)
WHERE status = 'PUBLISHED' AND start_time > NOW();

-- Spatial index for map-based discovery (PostGIS)
-- Covers: Map clustering, nearby activities
CREATE INDEX IF NOT EXISTS idx_activities_location_gist 
ON activities USING GIST(venue_location);

-- Category-based filtering
CREATE INDEX IF NOT EXISTS idx_activities_category_start 
ON activities(category_id, start_time DESC)
WHERE status = 'PUBLISHED';

-- Host's activities lookup
CREATE INDEX IF NOT EXISTS idx_activities_host_status 
ON activities(host_user_id, status, start_time DESC);

-- ============================================================
-- User Queries
-- ============================================================

-- Username lookups (profile pages, mentions)
CREATE INDEX IF NOT EXISTS idx_users_username 
ON users(username) 
WHERE status = 'ACTIVE';

-- Email lookups (login, password reset)
CREATE INDEX IF NOT EXISTS idx_users_email 
ON users(email) 
WHERE status = 'ACTIVE';

-- Phone lookups (OTP login)
CREATE INDEX IF NOT EXISTS idx_users_phone 
ON users(phone) 
WHERE status = 'ACTIVE';

-- ============================================================
-- Activity Participants (joins, attendance)
-- ============================================================

-- Composite index for participant queries
CREATE INDEX IF NOT EXISTS idx_activity_participants_composite 
ON activity_participants(activity_id, user_id, status);

-- User's joined activities
CREATE INDEX IF NOT EXISTS idx_participants_user_joined 
ON activity_participants(user_id, status, joined_at DESC)
WHERE status IN ('JOINED', 'ATTENDED');

-- Activity participant count (for capacity checks)
CREATE INDEX IF NOT EXISTS idx_participants_activity_joined 
ON activity_participants(activity_id)
WHERE status = 'JOINED';

-- ============================================================
-- Messaging (Chat)
-- ============================================================

-- Chat message history (most recent first)
CREATE INDEX IF NOT EXISTS idx_messages_activity_created 
ON messages(activity_id, created_at DESC);

-- Unread messages count
CREATE INDEX IF NOT EXISTS idx_messages_user_unread 
ON messages(activity_id, created_at)
WHERE deleted_at IS NULL;

-- Direct messages between users
CREATE INDEX IF NOT EXISTS idx_messages_sender_recipient 
ON messages(sender_user_id, recipient_user_id, created_at DESC)
WHERE recipient_user_id IS NOT NULL;

-- ============================================================
-- Connections (Friends, Follow)
-- ============================================================

-- Outgoing connection requests
CREATE INDEX IF NOT EXISTS idx_connections_requester 
ON user_connections(requester_user_id, status, created_at DESC);

-- Incoming connection requests
CREATE INDEX IF NOT EXISTS idx_connections_target 
ON user_connections(target_user_id, status, created_at DESC);

-- Check if already connected (bidirectional lookup)
CREATE INDEX IF NOT EXISTS idx_connections_bidirectional 
ON user_connections(requester_user_id, target_user_id);

-- ============================================================
-- Communities
-- ============================================================

-- Active communities by city
CREATE INDEX IF NOT EXISTS idx_communities_city_active 
ON communities(city, status)
WHERE status = 'ACTIVE';

-- Community members lookup
CREATE INDEX IF NOT EXISTS idx_community_members_composite 
ON community_members(community_id, user_id, status);

-- User's communities
CREATE INDEX IF NOT EXISTS idx_community_members_user 
ON community_members(user_id, status)
WHERE status = 'ACTIVE';

-- ============================================================
-- Safety (Blocks, Reports)
-- ============================================================

-- Blocked users (bidirectional check)
CREATE INDEX IF NOT EXISTS idx_user_blocks_blocker 
ON user_blocks(blocker_id, blocked_id);

CREATE INDEX IF NOT EXISTS idx_user_blocks_blocked 
ON user_blocks(blocked_id, blocker_id);

-- Pending reports for moderation
CREATE INDEX IF NOT EXISTS idx_reports_status_created 
ON reports(status, created_at DESC)
WHERE status = 'PENDING';

-- Reports by target (auto-hide check)
CREATE INDEX IF NOT EXISTS idx_reports_target_user 
ON reports(target_user_id, status)
WHERE status = 'PENDING';

CREATE INDEX IF NOT EXISTS idx_reports_target_activity 
ON reports(target_activity_id, status)
WHERE status = 'PENDING';

-- ============================================================
-- Notifications
-- ============================================================

-- User's unread notifications
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread 
ON notifications(user_id, is_read, created_at DESC);

-- ============================================================
-- Analyze tables to update query planner statistics
-- ============================================================

ANALYZE activities;
ANALYZE users;
ANALYZE activity_participants;
ANALYZE messages;
ANALYZE user_connections;
ANALYZE communities;
ANALYZE community_members;
ANALYZE user_blocks;
ANALYZE reports;
ANALYZE notifications;

-- ============================================================
-- Expected Performance Improvements
-- ============================================================

-- Before indexes:
--   - Activity discovery: ~200-500ms (seq scan on activities)
--   - Map clustering: ~300-800ms (no spatial index)
--   - Participant lookups: ~100-300ms (full table scan)
--   - Message history: ~150-400ms (sort on unindexed created_at)

-- After indexes:
--   - Activity discovery: ~20-50ms (index scan, 10x faster)
--   - Map clustering: ~30-80ms (GIST index, 10x faster)
--   - Participant lookups: ~10-30ms (composite index, 10x faster)
--   - Message history: ~15-40ms (indexed created_at, 10x faster)

-- ============================================================
-- Maintenance Notes
-- ============================================================

-- Monitor index usage:
-- SELECT schemaname, tablename, indexname, idx_scan, idx_tup_read, idx_tup_fetch
-- FROM pg_stat_user_indexes
-- WHERE schemaname = 'public'
-- ORDER BY idx_scan DESC;

-- Remove unused indexes:
-- SELECT schemaname, tablename, indexname
-- FROM pg_stat_user_indexes
-- WHERE idx_scan = 0 AND schemaname = 'public';

-- Check index bloat:
-- SELECT schemaname, tablename, indexname,
--        pg_size_pretty(pg_relation_size(indexrelid)) AS index_size
-- FROM pg_stat_user_indexes
-- WHERE schemaname = 'public'
-- ORDER BY pg_relation_size(indexrelid) DESC;
