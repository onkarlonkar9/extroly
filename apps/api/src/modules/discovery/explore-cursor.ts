import { ERROR_CODES } from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';
import type { ActivitySummaryRow } from './mappers/activity-summary.mapper';

export type ExploreSort =
  | 'recommended'
  | 'soonest'
  | 'nearest'
  | 'filling_fast'
  | 'newest'
  | 'popular';

interface CursorBase {
  v: 1;
  sort: ExploreSort;
  id: string;
}

export type ExploreCursor =
  | (CursorBase & { sort: 'recommended'; score: number; startsAt: string })
  | (CursorBase & { sort: 'soonest'; startsAt: string })
  | (CursorBase & { sort: 'nearest'; distanceKm: number | null; startsAt: string })
  | (CursorBase & {
      sort: 'filling_fast';
      joinedCount: number;
      maxParticipants: number;
      startsAt: string;
    })
  | (CursorBase & { sort: 'newest'; createdAt: string; startsAt: string })
  | (CursorBase & { sort: 'popular'; popularityScore: number; startsAt: string });

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function invalidCursor(): DomainException {
  return new DomainException(
    ERROR_CODES.INVALID_CURSOR,
    'The Explore cursor is invalid. Start a new search.',
  );
}

function isIsoDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    ISO_PATTERN.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString() === value
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function decodeExploreCursor(value: string, sort: ExploreSort): ExploreCursor {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(value)) throw invalidCursor();
    const buffer = Buffer.from(value, 'base64url');
    if (buffer.length > 192 || buffer.toString('base64url') !== value) throw invalidCursor();
    const parsed: unknown = JSON.parse(buffer.toString('utf8'));
    if (
      !isRecord(parsed) ||
      parsed.v !== 1 ||
      parsed.sort !== sort ||
      typeof parsed.id !== 'string' ||
      !UUID_PATTERN.test(parsed.id)
    ) {
      throw invalidCursor();
    }
    const id = parsed.id;
    const startsAt = parsed.startsAt;
    if (!isIsoDate(startsAt)) throw invalidCursor();

    switch (sort) {
      case 'recommended':
        if (typeof parsed.score !== 'number' || !Number.isSafeInteger(parsed.score)) {
          throw invalidCursor();
        }
        return { v: 1, sort, id, score: parsed.score, startsAt };
      case 'soonest':
        return { v: 1, sort, id, startsAt };
      case 'nearest':
        if (
          parsed.distanceKm !== null &&
          (typeof parsed.distanceKm !== 'number' ||
            !Number.isFinite(parsed.distanceKm) ||
            parsed.distanceKm < 0 ||
            parsed.distanceKm * 2 !== Math.round(parsed.distanceKm * 2))
        ) {
          throw invalidCursor();
        }
        return {
          v: 1,
          sort,
          id,
          startsAt,
          distanceKm: parsed.distanceKm as number | null,
        };
      case 'filling_fast':
        if (
          typeof parsed.joinedCount !== 'number' ||
          typeof parsed.maxParticipants !== 'number' ||
          !Number.isInteger(parsed.joinedCount) ||
          !Number.isInteger(parsed.maxParticipants) ||
          parsed.joinedCount < 1 ||
          parsed.maxParticipants < 2 ||
          parsed.joinedCount > parsed.maxParticipants
        ) {
          throw invalidCursor();
        }
        return {
          v: 1,
          sort,
          id,
          startsAt,
          joinedCount: parsed.joinedCount,
          maxParticipants: parsed.maxParticipants,
        };
      case 'newest':
        if (!isIsoDate(parsed.createdAt)) throw invalidCursor();
        return { v: 1, sort, id, createdAt: parsed.createdAt, startsAt };
      case 'popular':
        if (typeof parsed.popularityScore !== 'number' || !Number.isSafeInteger(parsed.popularityScore)) {
          throw invalidCursor();
        }
        return { v: 1, sort, id, popularityScore: parsed.popularityScore, startsAt };
    }
  } catch {
    throw invalidCursor();
  }
}

export function encodeExploreCursor(row: ActivitySummaryRow, sort: ExploreSort): string {
  const base: CursorBase = { v: 1, sort, id: row.id };
  let cursor: ExploreCursor;
  switch (sort) {
    case 'recommended':
      cursor = { ...base, sort, score: row.recommendationScore, startsAt: toIso(row.startTime) };
      break;
    case 'soonest':
      cursor = { ...base, sort, startsAt: toIso(row.startTime) };
      break;
    case 'nearest':
      cursor = {
        ...base,
        sort,
        distanceKm: row.roundedDistanceKm,
        startsAt: toIso(row.startTime),
      };
      break;
    case 'filling_fast':
      cursor = {
        ...base,
        sort,
        joinedCount: row.joinedCount,
        maxParticipants: row.maxParticipants,
        startsAt: toIso(row.startTime),
      };
      break;
    case 'newest':
      cursor = {
        ...base,
        sort,
        createdAt: toIso(row.createdAt ?? row.startTime),
        startsAt: toIso(row.startTime),
      };
      break;
    case 'popular':
      cursor = {
        ...base,
        sort,
        popularityScore: row.popularityScore ?? row.joinedCount * 2,
        startsAt: toIso(row.startTime),
      };
      break;
  }
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}
