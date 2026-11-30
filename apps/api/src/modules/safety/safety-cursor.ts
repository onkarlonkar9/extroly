import { ERROR_CODES } from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';

export interface SafetyCursor {
  createdAt: string;
  id: string;
}

export function encodeSafetyCursor(cursor: SafetyCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

export function decodeSafetyCursor(value: string): SafetyCursor {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'createdAt' in parsed &&
      typeof parsed.createdAt === 'string' &&
      'id' in parsed &&
      typeof parsed.id === 'string' &&
      !Number.isNaN(Date.parse(parsed.createdAt)) &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(parsed.id)
    )
      return parsed as SafetyCursor;
  } catch {
    /* invalid cursor */
  }
  throw new DomainException(ERROR_CODES.INVALID_CURSOR, 'This safety list cursor is invalid.');
}
