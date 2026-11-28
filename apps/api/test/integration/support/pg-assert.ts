import type { PoolClient } from 'pg';

export const PG = {
  UNIQUE: '23505',
  FOREIGN_KEY: '23503',
  /** Deleting a row still referenced through ON DELETE RESTRICT. */
  RESTRICT: '23001',
  CHECK: '23514',
  /** Raised by the append-only and immutable-evidence triggers. */
  INTEGRITY: '23000',
} as const;

/**
 * Run `sql` inside a savepoint and expect PostgreSQL to reject it with `code` (and, if given,
 * the named constraint). The surrounding transaction stays usable afterwards.
 */
export async function expectRejected(
  client: PoolClient,
  sql: string,
  params: unknown[],
  code: string,
  constraint?: string,
): Promise<void> {
  await client.query('SAVEPOINT expect_rejected');
  try {
    await client.query(sql, params);
    throw new Error(`Expected PostgreSQL error ${code} for: ${sql}`);
  } catch (error) {
    const pgError = error as { code?: string; constraint?: string };
    expect({ code: pgError.code, constraint: constraint && pgError.constraint }).toEqual({
      code,
      constraint,
    });
  } finally {
    await client.query('ROLLBACK TO SAVEPOINT expect_rejected');
  }
}
