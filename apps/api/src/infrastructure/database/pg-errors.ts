import { ERROR_CODES } from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';

/** PostgreSQL SQLSTATE codes the repositories translate. */
export const PG_ERROR_CODES = {
  UNIQUE_VIOLATION: '23505',
  FOREIGN_KEY_VIOLATION: '23503',
} as const;

export interface PgErrorInfo {
  code: string;
  constraint?: string;
}

/** Find the pg driver error, which Drizzle wraps as `cause` of its own query error. */
export function pgErrorInfo(error: unknown): PgErrorInfo | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && typeof current === 'object' && current !== null; depth += 1) {
    const { code, constraint, cause } = current as {
      code?: unknown;
      constraint?: unknown;
      cause?: unknown;
    };
    if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) {
      return { code, constraint: typeof constraint === 'string' ? constraint : undefined };
    }
    current = cause;
  }
  return undefined;
}

export interface PgErrorOverrides {
  /** Exception per unique constraint name, e.g. `{ uq_users_email_active: () => ... }`. */
  unique?: Record<string, () => DomainException>;
  foreignKey?: Record<string, () => DomainException>;
}

/**
 * Turn duplicate-key (23505) and missing-reference (23503) errors into DomainExceptions.
 * Messages never include the row values from the PostgreSQL error detail. Any other error is
 * returned unchanged so it surfaces as a logged 500.
 *
 * @example catch (error) { throw translatePgError(error, { unique: { uq_users_email_active: ... } }); }
 */
export function translatePgError(error: unknown, overrides: PgErrorOverrides = {}): unknown {
  const info = pgErrorInfo(error);
  const constraint = info?.constraint ?? '';

  if (info?.code === PG_ERROR_CODES.UNIQUE_VIOLATION) {
    return (
      overrides.unique?.[constraint]?.() ??
      new DomainException(ERROR_CODES.ALREADY_EXISTS, 'This record already exists.', [], {
        cause: error,
      })
    );
  }
  if (info?.code === PG_ERROR_CODES.FOREIGN_KEY_VIOLATION) {
    return (
      overrides.foreignKey?.[constraint]?.() ??
      new DomainException(
        ERROR_CODES.BAD_REQUEST,
        'The request references a record that does not exist or is still in use.',
        [],
        { cause: error },
      )
    );
  }
  return error;
}
