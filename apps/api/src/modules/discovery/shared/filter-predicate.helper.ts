import { ERROR_CODES, type MapDiscoveryQuery } from '@extroly/contracts';
import { sql, type SQL } from 'drizzle-orm';
import { DomainException } from '../../../common/exceptions/domain.exception';
import { dateBoundsForCustom, dateBoundsForWindow } from '../date-window';
import { blockExclusion } from '../../safety/block-predicate';

export type SharedActivityFilters = Pick<
  MapDiscoveryQuery,
  | 'q'
  | 'categorySlug'
  | 'neighborhoodId'
  | 'dateWindow'
  | 'fromDate'
  | 'toDate'
  | 'costType'
  | 'vibe'
  | 'matchInterests'
  | 'joinRule'
>;

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

/** Filter predicates shared by list Explore and map viewport results. */
export function buildActivityFilterPredicates(query: SharedActivityFilters): SQL[] {
  const conditions: SQL[] = [];
  if (query.q) {
    const pattern = `%${escapeLike(query.q)}%`;
    conditions.push(sql`(
      scored.title ILIKE ${pattern} ESCAPE '\\'
      OR scored.description ILIKE ${pattern} ESCAPE '\\'
      OR scored."venueName" ILIKE ${pattern} ESCAPE '\\'
      OR scored."neighborhoodName" ILIKE ${pattern} ESCAPE '\\'
      OR scored."categoryName" ILIKE ${pattern} ESCAPE '\\'
      OR scored."hostDisplayName" ILIKE ${pattern} ESCAPE '\\'
    )`);
  }
  if (query.categorySlug) conditions.push(sql`scored."categorySlug" = ${query.categorySlug}`);
  if (query.neighborhoodId)
    conditions.push(sql`scored."neighborhoodId" = ${query.neighborhoodId}::uuid`);
  if (query.costType === 'free') conditions.push(sql`scored."costType" = 'FREE'`);
  if (query.costType === 'shared') conditions.push(sql`scored."costType" = 'SHARED_VENUE'`);
  if (query.joinRule === 'open') conditions.push(sql`scored."joinRule" = 'OPEN'`);
  if (query.matchInterests) conditions.push(sql`scored."sharedInterestMatches" > 0`);
  if (query.vibe.length > 0) {
    const vibes = sql`ARRAY[${sql.join(
      query.vibe.map((tag) => sql`${tag}`),
      sql`, `,
    )}]::text[]`;
    conditions.push(sql`scored."vibeTags" && ${vibes}`);
  }
  if (query.dateWindow === 'custom') {
    if (!query.fromDate || !query.toDate) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'Both fromDate and toDate are required for a custom date range.',
      );
    }
    const bounds = dateBoundsForCustom(query.fromDate, query.toDate);
    conditions.push(
      sql`scored."startTime" >= ${bounds.from} AND scored."startTime" < ${bounds.to}`,
    );
  } else if (query.dateWindow !== 'any') {
    const bounds = dateBoundsForWindow(query.dateWindow);
    conditions.push(
      sql`scored."startTime" >= ${bounds.from} AND scored."startTime" < ${bounds.to}`,
    );
  }
  return conditions;
}

/** Exclude either direction of a user block without duplicating the privacy predicate. */
export function bidirectionalBlockExclusion(viewerId: SQL, hostUserId: SQL): SQL {
  return blockExclusion(viewerId, hostUserId);
}

export function andSql(parts: SQL[]): SQL {
  return parts.length > 0 ? sql.join(parts, sql` AND `) : sql`TRUE`;
}
