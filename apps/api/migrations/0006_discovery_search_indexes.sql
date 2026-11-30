-- Discovery keyword searches use case-insensitive substring matching across the activity card
-- fields and the joined category, neighborhood, and host names. Trigram GIN indexes keep those
-- searches indexable without changing the public search semantics.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX idx_activities_title_trgm
  ON activities USING GIN (title gin_trgm_ops)
  WHERE deleted_at IS NULL AND moderation_paused = FALSE;

CREATE INDEX idx_activities_description_trgm
  ON activities USING GIN (description gin_trgm_ops)
  WHERE deleted_at IS NULL AND moderation_paused = FALSE;

CREATE INDEX idx_activities_venue_name_trgm
  ON activities USING GIN (venue_name gin_trgm_ops)
  WHERE deleted_at IS NULL AND moderation_paused = FALSE;

CREATE INDEX idx_neighborhoods_name_trgm
  ON neighborhoods USING GIN (name gin_trgm_ops)
  WHERE is_active = TRUE;

CREATE INDEX idx_activity_categories_name_trgm
  ON activity_categories USING GIN (name gin_trgm_ops)
  WHERE is_active = TRUE;

CREATE INDEX idx_user_profiles_display_name_trgm
  ON user_profiles USING GIN (display_name gin_trgm_ops);
