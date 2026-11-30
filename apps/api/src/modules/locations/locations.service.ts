import { Injectable } from '@nestjs/common';
import type { PuneZone } from '@extroly/contracts';
import { and, asc, eq, sql } from 'drizzle-orm';
import { ERROR_CODES } from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { geographyPoint } from '../../infrastructure/database/spatial';
import { neighborhoods } from '../../infrastructure/database/schema';
import { RedisKeys } from '../../infrastructure/redis/redis-keys';
import { RedisService } from '../../infrastructure/redis/redis.service';
import type { ResolveNeighborhoodInput } from './dto/resolve-neighborhood.dto';

const CACHE_TTL_SECONDS = 60 * 60;

export interface NeighborhoodDto {
  id: string;
  name: string;
  zone: PuneZone;
  centroidLat: number;
  centroidLng: number;
}

export interface ResolvedNeighborhoodDto {
  neighborhood: NeighborhoodDto;
  roundedDistanceKm: number;
}

@Injectable()
export class LocationsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  async listNeighborhoods(city: 'pune' = 'pune'): Promise<NeighborhoodDto[]> {
    const cacheKey = RedisKeys.neighborhoods(city);
    const cached = await this.readCache<NeighborhoodDto[]>(cacheKey);
    if (cached) return cached;

    const rows = await this.database.db
      .select({
        id: neighborhoods.id,
        name: neighborhoods.name,
        zone: neighborhoods.zone,
        centroidLat: sql<number>`ST_Y(${neighborhoods.centroid}::geometry)`,
        centroidLng: sql<number>`ST_X(${neighborhoods.centroid}::geometry)`,
      })
      .from(neighborhoods)
      .where(and(eq(neighborhoods.cityCode, city), eq(neighborhoods.isActive, true)))
      .orderBy(asc(neighborhoods.sortOrder), asc(neighborhoods.name));

    await this.writeCache(cacheKey, rows);
    return rows;
  }

  async resolveNeighborhood(input: ResolveNeighborhoodInput): Promise<ResolvedNeighborhoodDto> {
    // The launch-city check is intentionally done in memory. GPS coordinates are never put in
    // logs, cache keys, database columns, or exception details.
    if (input.lat < 18 || input.lat > 19 || input.lng < 73 || input.lng > 74.5) {
      throw new DomainException(
        ERROR_CODES.OUTSIDE_LAUNCH_CITY,
        'Location is outside the Pune launch area.',
      );
    }

    const point = geographyPoint(input.lat, input.lng);
    const rows = await this.database.db
      .select({
        id: neighborhoods.id,
        name: neighborhoods.name,
        zone: neighborhoods.zone,
        centroidLat: sql<number>`ST_Y(${neighborhoods.centroid}::geometry)`,
        centroidLng: sql<number>`ST_X(${neighborhoods.centroid}::geometry)`,
        roundedDistanceKm: sql<number>`ROUND(ST_Distance(${neighborhoods.centroid}, ${point}) / 500.0) / 2.0`,
      })
      .from(neighborhoods)
      .where(and(eq(neighborhoods.cityCode, 'pune'), eq(neighborhoods.isActive, true)))
      .orderBy(sql`ST_Distance(${neighborhoods.centroid}, ${point})`)
      .limit(1);

    const nearest = rows[0];
    if (!nearest) {
      throw new DomainException(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'Pune neighborhoods are temporarily unavailable.',
      );
    }

    const { roundedDistanceKm, ...neighborhood } = nearest;
    return { neighborhood, roundedDistanceKm };
  }

  private async readCache<T>(key: string): Promise<T | undefined> {
    try {
      const value = await this.redis.client.get(key);
      return value ? (JSON.parse(value) as T) : undefined;
    } catch {
      return undefined;
    }
  }

  private async writeCache<T>(key: string, value: T): Promise<void> {
    try {
      await this.redis.client.set(key, JSON.stringify(value), 'EX', CACHE_TTL_SECONDS);
    } catch {
      // The reference data is still served from PostgreSQL if Redis is unavailable.
    }
  }
}
