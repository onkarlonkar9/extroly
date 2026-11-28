-- Batch 01: extensions and reference catalogs (BACKEND_SCHEMA_API §4.2 Table 3, §4.3 Table 6,
-- §4.4 Table 8). Forward-only. Never touch PostGIS catalogs (spatial_ref_sys, geometry_columns,
-- geography_columns) here or in later migrations.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;

-- Shared trigger function for "updated_at: auto-updated" columns.
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

-- Table 3: neighborhoods
CREATE TABLE neighborhoods (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city_code     VARCHAR(24) NOT NULL DEFAULT 'pune',
  name          VARCHAR(64) NOT NULL,
  slug          VARCHAR(64) NOT NULL,
  zone          VARCHAR(32) NOT NULL,
  centroid      GEOGRAPHY(Point, 4326) NOT NULL,
  default_zoom  SMALLINT NOT NULL DEFAULT 14,
  sort_order    SMALLINT NOT NULL DEFAULT 100,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_neighborhoods_city_slug UNIQUE (city_code, slug),
  CONSTRAINT ck_neighborhoods_city_code CHECK (city_code ~ '^[a-z0-9-]+$'),
  CONSTRAINT ck_neighborhoods_zone CHECK (zone IN ('EAST', 'WEST', 'CENTRAL', 'NORTH', 'SOUTH')),
  CONSTRAINT ck_neighborhoods_default_zoom CHECK (default_zoom BETWEEN 11 AND 16)
);

CREATE INDEX idx_neighborhoods_centroid_gist ON neighborhoods USING GIST (centroid);

-- Table 8: activity_categories
CREATE TABLE activity_categories (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug               VARCHAR(40) NOT NULL,
  name               VARCHAR(48) NOT NULL,
  icon_name          VARCHAR(40) NOT NULL,
  color_token        VARCHAR(32) NOT NULL DEFAULT 'primary',
  default_cover_key  VARCHAR(64) NOT NULL,
  sort_order         SMALLINT NOT NULL DEFAULT 100,
  is_active          BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_activity_categories_slug UNIQUE (slug),
  CONSTRAINT ck_activity_categories_color_token
    CHECK (color_token IN ('primary', 'secondary', 'primaryContainer'))
);

-- Table 6: interests (Level 1 in MVP; Level 2 sub-interests reserved for Phase 2)
CREATE TABLE interests (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                  VARCHAR(48) NOT NULL,
  name                  VARCHAR(48) NOT NULL,
  icon_name             VARCHAR(40) NOT NULL,
  level                 SMALLINT NOT NULL DEFAULT 1,
  parent_id             UUID NULL REFERENCES interests (id) ON DELETE CASCADE,
  activity_category_id  UUID NULL REFERENCES activity_categories (id) ON DELETE RESTRICT,
  sort_order            SMALLINT NOT NULL DEFAULT 100,
  is_active             BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_interests_slug UNIQUE (slug),
  CONSTRAINT ck_interests_level CHECK (level IN (1, 2)),
  -- Level-1 interests are roots; Level-2 interests always hang off a parent.
  CONSTRAINT ck_interests_level_parent
    CHECK ((level = 1 AND parent_id IS NULL) OR (level = 2 AND parent_id IS NOT NULL))
);

CREATE INDEX idx_interests_parent ON interests (parent_id) WHERE parent_id IS NOT NULL;
