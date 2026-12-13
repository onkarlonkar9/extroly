import { customType } from 'drizzle-orm/pg-core';
import { type SQL, sql } from 'drizzle-orm';

/**
 * `GEOGRAPHY(Point, 4326)` column. PostgreSQL returns it as hex EWKB, so read coordinates
 * with `ST_Y(col::geometry)` / `ST_X(col::geometry)` in SQL and write with `geographyPoint()`.
 * The DDL itself lives in the SQL migrations, never in Drizzle.
 */
export const geographyPointColumn = customType<{ data: string; driverData: string }>({
  dataType: () => 'geography(Point, 4326)',
});

/**
 * `GEOMETRY(Point, 4326)` column maintained by trigger on `spontaneous_availabilities`.
 */
export const geometryPointColumn = customType<{ data: string; driverData: string }>({
  dataType: () => 'geometry(Point, 4326)',
});

/** Parameterized WGS 84 point. Note PostGIS argument order: longitude first. */
export function geographyPoint(lat: number, lng: number): SQL {
  return sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`;
}
