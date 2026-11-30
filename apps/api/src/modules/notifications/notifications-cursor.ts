import { ERROR_CODES } from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;

export interface NotificationCursor {
  id: string;
  createdAt: string;
}

function invalidCursor(): DomainException {
  return new DomainException(ERROR_CODES.INVALID_CURSOR, 'This notification cursor is invalid.');
}

export function encodeNotificationCursor(cursor: NotificationCursor): string {
  return Buffer.from(JSON.stringify({ v: 1, ...cursor })).toString('base64url');
}

export function decodeNotificationCursor(value: string): NotificationCursor {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(value)) throw invalidCursor();
    const buffer = Buffer.from(value, 'base64url');
    if (buffer.length > 384 || buffer.toString('base64url') !== value) throw invalidCursor();
    const parsed: unknown = JSON.parse(buffer.toString('utf8'));
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw invalidCursor();
    }
    const cursor = parsed as Record<string, unknown>;
    const createdAt = typeof cursor.createdAt === 'string' ? cursor.createdAt : undefined;
    const timestampPrefix = createdAt?.slice(0, 23);
    const parsedTimestamp = timestampPrefix ? new Date(`${timestampPrefix}Z`) : undefined;
    if (
      cursor.v !== 1 ||
      typeof cursor.id !== 'string' ||
      !UUID_PATTERN.test(cursor.id) ||
      !createdAt ||
      !TIMESTAMP_PATTERN.test(createdAt) ||
      !parsedTimestamp ||
      Number.isNaN(parsedTimestamp.getTime()) ||
      parsedTimestamp.toISOString().slice(0, 23) !== timestampPrefix
    ) {
      throw invalidCursor();
    }
    return { id: cursor.id, createdAt };
  } catch (error) {
    if (error instanceof DomainException) throw error;
    throw invalidCursor();
  }
}
