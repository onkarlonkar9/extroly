-- Migration: 0013_add_location_to_spontaneous
-- Description: Add GPS coordinates to spontaneous_availabilities for real map locations
-- Author: System
-- Date: 2025-01-03

-- ============================================================================
-- Add location columns
-- ============================================================================

-- Add latitude and longitude columns
ALTER TABLE spontaneous_availabilities
  ADD COLUMN lat DOUBLE PRECISION,
  ADD COLUMN lng DOUBLE PRECISION;

-- Add check constraints for Pune area (18.4 to 18.6 N, 73.7 to 74.0 E)
ALTER TABLE spontaneous_availabilities
  ADD CONSTRAINT chk_spontaneous_lat CHECK (lat IS NULL OR (lat >= 18.0 AND lat <= 19.0)),
  ADD CONSTRAINT chk_spontaneous_lng CHECK (lng IS NULL OR (lng >= 73.0 AND lng <= 74.5));

-- Add comment
COMMENT ON COLUMN spontaneous_availabilities.lat IS 'User''s actual latitude when activating signal (optional, falls back to neighborhood centroid)';
COMMENT ON COLUMN spontaneous_availabilities.lng IS 'User''s actual longitude when activating signal (optional, falls back to neighborhood centroid)';

-- ============================================================================
-- Create spatial index for efficient proximity queries
-- ============================================================================

-- Only create spatial index if PostGIS is available
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis') THEN
    -- Add geometry column for spatial queries
    ALTER TABLE spontaneous_availabilities
      ADD COLUMN location_geometry GEOMETRY(Point, 4326);

    -- Create spatial index
    CREATE INDEX idx_spontaneous_location_gist
      ON spontaneous_availabilities
      USING GIST (location_geometry)
      WHERE status = 'ACTIVE';

    -- Add trigger to auto-update geometry from lat/lng
    CREATE OR REPLACE FUNCTION update_spontaneous_location_geometry()
    RETURNS TRIGGER AS $func$
    BEGIN
      IF NEW.lat IS NOT NULL AND NEW.lng IS NOT NULL THEN
        NEW.location_geometry := ST_SetSRID(ST_MakePoint(NEW.lng, NEW.lat), 4326);
      ELSE
        NEW.location_geometry := NULL;
      END IF;
      RETURN NEW;
    END;
    $func$ LANGUAGE plpgsql;

    CREATE TRIGGER trg_spontaneous_location_geometry
      BEFORE INSERT OR UPDATE OF lat, lng
      ON spontaneous_availabilities
      FOR EACH ROW
      EXECUTE FUNCTION update_spontaneous_location_geometry();

    RAISE NOTICE 'PostGIS spatial index and trigger created';
  ELSE
    RAISE NOTICE 'PostGIS not available, skipping spatial index';
  END IF;
END $$;
