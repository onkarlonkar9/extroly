import { ERROR_CODES } from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export type ConnectionCursor =
  | { v: 1; kind: 'requests'; id: string; createdAt: string }
  | { v: 1; kind: 'connections'; id: string; displayName: string };

function invalidCursor(): DomainException {
  return new DomainException(
    ERROR_CODES.INVALID_CURSOR,
    'This list cursor is invalid. Refresh the list.',
  );
}

export function encodeConnectionCursor(cursor: ConnectionCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

export function decodeConnectionCursor(
  value: string,
  kind: ConnectionCursor['kind'],
): ConnectionCursor {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(value)) throw invalidCursor();
    const buffer = Buffer.from(value, 'base64url');
    if (buffer.length > 256 || buffer.toString('base64url') !== value) throw invalidCursor();
    const parsed: unknown = JSON.parse(buffer.toString('utf8'));
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))
      throw invalidCursor();
    const cursor = parsed as Record<string, unknown>;
    if (
      cursor.v !== 1 ||
      cursor.kind !== kind ||
      typeof cursor.id !== 'string' ||
      !UUID_PATTERN.test(cursor.id)
    ) {
      throw invalidCursor();
    }
    if (kind === 'requests') {
      if (
        typeof cursor.createdAt !== 'string' ||
        !ISO_PATTERN.test(cursor.createdAt) ||
        Number.isNaN(Date.parse(cursor.createdAt)) ||
        new Date(cursor.createdAt).toISOString() !== cursor.createdAt
      ) {
        throw invalidCursor();
      }
      return cursor as ConnectionCursor;
    }
    if (typeof cursor.displayName !== 'string' || cursor.displayName.length > 80)
      throw invalidCursor();
    return cursor as ConnectionCursor;
  } catch (error) {
    if (error instanceof DomainException) throw error;
    throw invalidCursor();
  }
}
