import type { PoolClient } from 'pg';

/** A WGS 84 point, written as a parameterized `ST_MakePoint` expression. */
export class GeoPoint {
  constructor(
    readonly lat: number,
    readonly lng: number,
  ) {}
}

export type SeedValue = string | number | boolean | Date | null | string[] | object | GeoPoint;
export type SeedRow = Record<string, SeedValue>;

export interface UpsertOptions {
  /** Conflict target columns (primary key or unique constraint). */
  conflict: string[];
  /** Columns left untouched when the row already exists (for example password_hash). */
  preserve?: string[];
  /** `nothing`: keep existing rows as-is (append-only and immutable tables). */
  onConflict?: 'update' | 'nothing';
}

const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;

function quote(identifier: string): string {
  if (!IDENTIFIER.test(identifier)) {
    throw new Error(`Unsafe SQL identifier: ${identifier}`);
  }
  return `"${identifier}"`;
}

/**
 * Multi-row `INSERT ... ON CONFLICT` with every value bound as a parameter. Table and column
 * names come from seed code (never input) and are still validated and quoted.
 */
export async function upsertRows(
  client: PoolClient,
  table: string,
  rows: SeedRow[],
  options: UpsertOptions,
): Promise<void> {
  const first = rows[0];
  if (!first) {
    return;
  }
  const columns = Object.keys(first);
  const params: unknown[] = [];

  const tuples = rows.map((row) => {
    const placeholders = columns.map((column) => {
      const value = row[column];
      if (value instanceof GeoPoint) {
        params.push(value.lng, value.lat);
        return `ST_SetSRID(ST_MakePoint($${params.length - 1}, $${params.length}), 4326)::geography`;
      }
      params.push(value ?? null);
      return `$${params.length}`;
    });
    return `(${placeholders.join(', ')})`;
  });

  const preserve = new Set([...options.conflict, ...(options.preserve ?? [])]);
  const updatable = columns.filter((column) => !preserve.has(column));
  const action =
    options.onConflict === 'nothing' || updatable.length === 0
      ? 'DO NOTHING'
      : `DO UPDATE SET ${updatable.map((c) => `${quote(c)} = EXCLUDED.${quote(c)}`).join(', ')}`;

  await client.query(
    `INSERT INTO ${quote(table)} (${columns.map(quote).join(', ')})
     VALUES ${tuples.join(', ')}
     ON CONFLICT (${options.conflict.map(quote).join(', ')}) ${action}`,
    params,
  );
}
