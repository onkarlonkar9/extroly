import { ERROR_CODES } from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.(?:\d{3}|\d{6})Z$/;

export interface ConversationCursor {
  v: 1;
  kind: 'conversations';
  id: string;
  sortAt: string;
}

export interface MessagesCursor {
  v: 1;
  kind: 'messages';
  direction: 'before' | 'after';
  id: string;
  createdAt: string;
}

function invalidCursor(): DomainException {
  return new DomainException(
    ERROR_CODES.INVALID_CURSOR,
    'This message cursor is invalid. Refresh the list.',
  );
}

function encode(value: ConversationCursor | MessagesCursor): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

export const encodeConversationCursor = (value: ConversationCursor): string => encode(value);
export const encodeMessagesCursor = (value: MessagesCursor): string => encode(value);

function decode(value: string): Record<string, unknown> {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw invalidCursor();
  const buffer = Buffer.from(value, 'base64url');
  if (buffer.length > 256 || buffer.toString('base64url') !== value) throw invalidCursor();
  const parsed: unknown = JSON.parse(buffer.toString('utf8'));
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw invalidCursor();
  return parsed as Record<string, unknown>;
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_PATTERN.test(value) || Number.isNaN(Date.parse(value))) {
    return false;
  }
  const wholeSecond = `${value.slice(0, 19)}Z`;
  return new Date(wholeSecond).toISOString().slice(0, 19) === value.slice(0, 19);
}

export function decodeConversationCursor(value: string): ConversationCursor {
  try {
    const cursor = decode(value);
    if (
      cursor.v !== 1 ||
      cursor.kind !== 'conversations' ||
      typeof cursor.id !== 'string' ||
      !UUID_PATTERN.test(cursor.id) ||
      !isIsoDate(cursor.sortAt)
    ) {
      throw invalidCursor();
    }
    return cursor as unknown as ConversationCursor;
  } catch (error) {
    if (error instanceof DomainException) throw error;
    throw invalidCursor();
  }
}

export function decodeMessagesCursor(value: string): MessagesCursor {
  try {
    const cursor = decode(value);
    if (
      cursor.v !== 1 ||
      cursor.kind !== 'messages' ||
      (cursor.direction !== 'before' && cursor.direction !== 'after') ||
      typeof cursor.id !== 'string' ||
      !UUID_PATTERN.test(cursor.id) ||
      !isIsoDate(cursor.createdAt)
    ) {
      throw invalidCursor();
    }
    return cursor as unknown as MessagesCursor;
  } catch (error) {
    if (error instanceof DomainException) throw error;
    throw invalidCursor();
  }
}
