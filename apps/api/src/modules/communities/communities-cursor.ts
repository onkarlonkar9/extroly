import { ERROR_CODES } from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COMMUNITY_TIMESTAMP_PATTERN = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})\.(\d{6})Z$/;

export type CommunityCursor =
  | { v: 1; kind: 'directory'; id: string; nameKey: string }
  | { v: 1; kind: 'activities'; id: string; startsAt: string }
  | { v: 1; kind: 'members'; id: string; roleRank: number; displayName: string };

function invalidCursor(): DomainException {
  return new DomainException(
    ERROR_CODES.INVALID_CURSOR,
    'This community list cursor is invalid. Refresh the list.',
  );
}

function encode(cursor: CommunityCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

export function encodeDirectoryCursor(id: string, nameKey: string): string {
  return encode({ v: 1, kind: 'directory', id, nameKey });
}

export function encodeActivitiesCursor(id: string, startsAt: string): string {
  return encode({ v: 1, kind: 'activities', id, startsAt });
}

export function encodeMembersCursor(id: string, roleRank: number, displayName: string): string {
  return encode({ v: 1, kind: 'members', id, roleRank, displayName });
}

export function decodeCommunityCursor(
  value: string,
  kind: CommunityCursor['kind'],
): CommunityCursor {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(value)) throw invalidCursor();
    const buffer = Buffer.from(value, 'base64url');
    if (buffer.length > 384 || buffer.toString('base64url') !== value) throw invalidCursor();
    const parsed: unknown = JSON.parse(buffer.toString('utf8'));
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed) ||
      !('v' in parsed) ||
      parsed.v !== 1 ||
      !('kind' in parsed) ||
      parsed.kind !== kind ||
      !('id' in parsed) ||
      typeof parsed.id !== 'string' ||
      !UUID_PATTERN.test(parsed.id)
    ) {
      throw invalidCursor();
    }

    if (kind === 'directory') {
      if (
        !('nameKey' in parsed) ||
        typeof parsed.nameKey !== 'string' ||
        parsed.nameKey.length > 80
      ) {
        throw invalidCursor();
      }
      return parsed as CommunityCursor;
    }

    if (kind === 'activities') {
      const timestamp = 'startsAt' in parsed ? parsed.startsAt : undefined;
      const match =
        typeof timestamp === 'string' ? COMMUNITY_TIMESTAMP_PATTERN.exec(timestamp) : null;
      const seconds = match?.[1];
      const microseconds = match?.[2];
      if (
        !seconds ||
        !microseconds ||
        Number.isNaN(Date.parse(`${seconds}.${microseconds.slice(0, 3)}Z`))
      ) {
        throw invalidCursor();
      }
      return parsed as CommunityCursor;
    }

    if (
      !('roleRank' in parsed) ||
      typeof parsed.roleRank !== 'number' ||
      !Number.isInteger(parsed.roleRank) ||
      parsed.roleRank < 0 ||
      parsed.roleRank > 2 ||
      !('displayName' in parsed) ||
      typeof parsed.displayName !== 'string' ||
      parsed.displayName.length > 40
    ) {
      throw invalidCursor();
    }
    return parsed as CommunityCursor;
  } catch {
    throw invalidCursor();
  }
}
