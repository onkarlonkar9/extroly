import { Injectable } from '@nestjs/common';
import { sql, type SQL } from 'drizzle-orm';
import { apiPage } from '../../common/pagination/api-page';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { activityFeedCtes } from './activity-query';
import type { ExploreQuery } from './dto/explore-query.dto';
import { andSql, buildActivityFilterPredicates } from './shared/filter-predicate.helper';
import {
  decodeExploreCursor,
  encodeExploreCursor,
  type ExploreCursor,
  type ExploreSort,
} from './explore-cursor';
import { mapActivitySummary, type ActivitySummaryRow } from './mappers/activity-summary.mapper';

function dateCursor(value: string): Date {
  return new Date(value);
}

function tieBreakAfter(cursor: Extract<ExploreCursor, { startsAt: string }>): SQL {
  return sql`(
    scored."startTime" > ${dateCursor(cursor.startsAt)}
    OR (scored."startTime" = ${dateCursor(cursor.startsAt)} AND scored.id > ${cursor.id}::uuid)
  )`;
}

function cursorCondition(cursor: ExploreCursor): SQL {
  switch (cursor.sort) {
    case 'recommended':
      return sql`(
        scored."recommendationScore" < ${cursor.score}
        OR (scored."recommendationScore" = ${cursor.score} AND ${tieBreakAfter(cursor)})
      )`;
    case 'soonest':
      return tieBreakAfter(cursor);
    case 'nearest': {
      const ties = tieBreakAfter(cursor);
      if (cursor.distanceKm === null) {
        return sql`(scored."roundedDistanceKm" IS NULL AND ${ties})`;
      }
      return sql`(
        scored."roundedDistanceKm" > ${cursor.distanceKm}
        OR scored."roundedDistanceKm" IS NULL
        OR (scored."roundedDistanceKm" = ${cursor.distanceKm} AND ${ties})
      )`;
    }
    case 'filling_fast':
      return sql`(
        scored."joinedCount"::bigint * ${cursor.maxParticipants}::bigint
          < ${cursor.joinedCount}::bigint * scored."maxParticipants"::bigint
        OR (
          scored."joinedCount"::bigint * ${cursor.maxParticipants}::bigint
            = ${cursor.joinedCount}::bigint * scored."maxParticipants"::bigint
          AND ${tieBreakAfter(cursor)}
        )
      )`;
    case 'newest':
      return sql`(
        scored."createdAt" < ${dateCursor(cursor.createdAt)}
        OR (scored."createdAt" = ${dateCursor(cursor.createdAt)} AND ${tieBreakAfter(cursor)})
      )`;
    case 'popular':
      return sql`(
        scored."popularityScore" < ${cursor.popularityScore}
        OR (scored."popularityScore" = ${cursor.popularityScore} AND ${tieBreakAfter(cursor)})
      )`;
  }
}

function orderBy(sort: ExploreSort): SQL {
  switch (sort) {
    case 'recommended':
      return sql`scored."recommendationScore" DESC, scored."startTime" ASC, scored.id ASC`;
    case 'soonest':
      return sql`scored."startTime" ASC, scored.id ASC`;
    case 'nearest':
      return sql`scored."roundedDistanceKm" ASC NULLS LAST, scored."startTime" ASC, scored.id ASC`;
    case 'filling_fast':
      return sql`scored."joinedCount"::numeric / scored."maxParticipants"::numeric DESC,
        scored."startTime" ASC, scored.id ASC`;
    case 'newest':
      return sql`scored."createdAt" DESC, scored."startTime" ASC, scored.id ASC`;
    case 'popular':
      return sql`scored."popularityScore" DESC, scored."startTime" ASC, scored.id ASC`;
  }
}

@Injectable()
export class ExploreService {
  constructor(private readonly database: DatabaseService) {}

  async search(viewerId: string, query: ExploreQuery) {
    const sort = query.sort;
    const location = {
      neighborhoodId: query.neighborhoodId,
      lat: query.lat,
      lng: query.lng,
      ...(query.radiusKm === 'city' ? {} : { radiusKm: Number(query.radiusKm) }),
    };
    const conditions = buildActivityFilterPredicates(query);
    if (query.sort === 'filling_fast') conditions.push(sql`NOT scored."isFull"`);
    if (query.cursor) conditions.push(cursorCondition(decodeExploreCursor(query.cursor, sort)));

    const ctes = activityFeedCtes(viewerId, location);
    const result = await this.database.db.execute<ActivitySummaryRow>(sql`${ctes}
      SELECT scored.*
      FROM scored
      WHERE ${andSql(conditions)}
      ORDER BY ${orderBy(sort)}
      LIMIT ${query.limit + 1}`);

    const hasMore = result.rows.length > query.limit;
    const pageRows = hasMore ? result.rows.slice(0, query.limit) : result.rows;
    const items = pageRows.map(mapActivitySummary);
    const lastRow = pageRows.at(-1);
    const cursor = hasMore && lastRow ? encodeExploreCursor(lastRow, sort) : null;

    return apiPage(items, cursor, hasMore);
  }
}
