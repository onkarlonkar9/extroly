import { Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { interests } from '../../infrastructure/database/schema';
import { RedisKeys } from '../../infrastructure/redis/redis-keys';
import { RedisService } from '../../infrastructure/redis/redis.service';

const CACHE_TTL_SECONDS = 60 * 60;

export interface InterestDto {
  id: string;
  slug: string;
  name: string;
  iconName: string;
}

@Injectable()
export class InterestsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  async listActiveLevelOne(): Promise<InterestDto[]> {
    const cacheKey = RedisKeys.interestTaxonomy();
    try {
      const cached = await this.redis.client.get(cacheKey);
      if (cached) return JSON.parse(cached) as InterestDto[];
    } catch {
      // Fall through to PostgreSQL while Redis is unavailable or its entry is malformed.
    }

    const rows = await this.database.db
      .select({
        id: interests.id,
        slug: interests.slug,
        name: interests.name,
        iconName: interests.iconName,
      })
      .from(interests)
      .where(and(eq(interests.isActive, true), eq(interests.level, 1)))
      .orderBy(asc(interests.sortOrder), asc(interests.name));

    try {
      await this.redis.client.set(cacheKey, JSON.stringify(rows), 'EX', CACHE_TTL_SECONDS);
    } catch {
      // Serve the database result without making taxonomy reads depend on Redis availability.
    }
    return rows;
  }
}
