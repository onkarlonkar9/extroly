-- Migration: 0012_spontaneous_availabilities
-- Description: Create spontaneous_availabilities table for "I'm Free Now" feature
-- Author: System
-- Date: 2025-01-03

-- ============================================================================
-- Clean up any partial previous attempts
-- ============================================================================

DROP TABLE IF EXISTS spontaneous_availabilities CASCADE;

-- ============================================================================
-- spontaneous_availabilities table
-- ============================================================================

CREATE TABLE spontaneous_availabilities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  neighborhood_id UUID NOT NULL REFERENCES neighborhoods(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'EXPIRED', 'CANCELLED')),
  mood_tag VARCHAR(50) NOT NULL
    CHECK (mood_tag IN ('coffee', 'walk', 'badminton', 'board_games', 'coworking', 'chill')),
  duration_minutes SMALLINT NOT NULL
    CHECK (duration_minutes > 0 AND duration_minutes <= 300),
  note TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for active availabilities by neighborhood
CREATE INDEX idx_spontaneous_active_neighborhood
  ON spontaneous_availabilities(neighborhood_id, status, expires_at)
  WHERE status = 'ACTIVE';

-- Index for user's active availability
CREATE INDEX idx_spontaneous_user_active
  ON spontaneous_availabilities(user_id, status)
  WHERE status = 'ACTIVE';

-- Index for mood tag filtering
CREATE INDEX idx_spontaneous_mood_tag
  ON spontaneous_availabilities(mood_tag, status, expires_at)
  WHERE status = 'ACTIVE';

-- Partial index for expiration cleanup
CREATE INDEX idx_spontaneous_expired
  ON spontaneous_availabilities(expires_at)
  WHERE status = 'ACTIVE';

-- Only one active availability per user at a time
CREATE UNIQUE INDEX idx_spontaneous_one_active_per_user
  ON spontaneous_availabilities(user_id)
  WHERE status = 'ACTIVE';

-- Comments
COMMENT ON TABLE spontaneous_availabilities IS 'Spontaneous availability signals for "I''m Free Now" feature - allows users to broadcast their availability for quick meetups';
COMMENT ON COLUMN spontaneous_availabilities.mood_tag IS 'Activity mood/type: coffee, walk, badminton, board_games, coworking, chill';
COMMENT ON COLUMN spontaneous_availabilities.duration_minutes IS 'How long the user is available (60-300 minutes)';
COMMENT ON COLUMN spontaneous_availabilities.note IS 'Optional quick note about what they want to do';
COMMENT ON COLUMN spontaneous_availabilities.expires_at IS 'When this availability signal expires automatically';

-- ============================================================================
-- Update trigger
-- ============================================================================

CREATE TRIGGER trg_spontaneous_availabilities_updated_at
  BEFORE UPDATE ON spontaneous_availabilities
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();
