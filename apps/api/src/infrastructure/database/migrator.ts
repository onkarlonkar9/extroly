import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Pool } from 'pg';
import { API_ROOT } from '../../config/load-env-file';

/** apps/api/migrations */
export const DEFAULT_MIGRATIONS_DIR = resolve(API_ROOT, 'migrations');

/** `0001_extensions_ref.sql`: 4-digit version, snake_case description. */
const MIGRATION_FILE_REGEX = /^(\d{4})_[a-z0-9_]+\.sql$/;

/** Arbitrary constant so concurrent `db:migrate` runs queue instead of racing. */
const MIGRATION_LOCK_ID = 7_340_211;

export interface MigrationFile {
  version: string;
  name: string;
  sql: string;
  checksum: string;
}

export interface MigrationRunResult {
  applied: string[];
  alreadyApplied: string[];
}

export class MigrationError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'MigrationError';
  }
}

/** Normalize line endings first so a Windows (CRLF) checkout gives the same checksum. */
function checksumOf(sql: string): string {
  return createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');
}

export async function loadMigrations(
  dir: string = DEFAULT_MIGRATIONS_DIR,
): Promise<MigrationFile[]> {
  const files = (await readdir(dir)).filter((file) => file.endsWith('.sql')).sort();
  const seen = new Set<string>();
  const migrations: MigrationFile[] = [];

  for (const file of files) {
    const match = MIGRATION_FILE_REGEX.exec(file);
    const version = match?.[1];
    if (!version) {
      throw new MigrationError(`Migration file "${file}" must be named NNNN_snake_case.sql.`);
    }
    if (seen.has(version)) {
      throw new MigrationError(`Duplicate migration version ${version} ("${file}").`);
    }
    seen.add(version);

    const sql = await readFile(join(dir, file), 'utf8');
    migrations.push({ version, name: file, sql, checksum: checksumOf(sql) });
  }

  return migrations;
}

interface AppliedRow {
  version: string;
  name: string;
  checksum: string;
}

/** Applied migrations must still exist and be byte-identical: migrations are forward-only. */
function assertHistoryIntact(applied: AppliedRow[], files: MigrationFile[]): void {
  for (const row of applied) {
    const file = files.find((candidate) => candidate.version === row.version);
    if (!file) {
      throw new MigrationError(
        `Migration ${row.name} is recorded as applied but its file is missing.`,
      );
    }
    if (file.checksum !== row.checksum.trim()) {
      throw new MigrationError(
        `Migration ${row.name} was modified after it was applied. ` +
          'Migrations are forward-only: add a new migration instead of editing this one.',
      );
    }
  }
}

/**
 * Apply pending SQL migrations in version order. Each migration runs in its own transaction
 * together with its `schema_migrations` record, so a failure leaves no partial state.
 */
export async function runMigrations(
  pool: Pool,
  dir: string = DEFAULT_MIGRATIONS_DIR,
): Promise<MigrationRunResult> {
  const files = await loadMigrations(dir);
  const client = await pool.connect();
  const result: MigrationRunResult = { applied: [], alreadyApplied: [] };

  try {
    await client.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK_ID]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version     VARCHAR(16) PRIMARY KEY,
        name        TEXT NOT NULL,
        checksum    CHAR(64) NOT NULL,
        applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const { rows } = await client.query<AppliedRow>(
      'SELECT version, name, checksum FROM schema_migrations ORDER BY version',
    );
    assertHistoryIntact(rows, files);
    const appliedVersions = new Set(rows.map((row) => row.version));
    const latestApplied = rows.at(-1)?.version;

    for (const migration of files) {
      if (appliedVersions.has(migration.version)) {
        result.alreadyApplied.push(migration.name);
        continue;
      }
      if (latestApplied && migration.version < latestApplied) {
        throw new MigrationError(
          `Migration ${migration.name} is older than the latest applied version ${latestApplied}. ` +
            'Give new migrations a higher version number.',
        );
      }

      try {
        await client.query('BEGIN');
        await client.query(migration.sql);
        await client.query(
          'INSERT INTO schema_migrations (version, name, checksum) VALUES ($1, $2, $3)',
          [migration.version, migration.name, migration.checksum],
        );
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        const reason = error instanceof Error ? error.message : String(error);
        throw new MigrationError(`Migration ${migration.name} failed: ${reason}`, { cause: error });
      }
      result.applied.push(migration.name);
    }

    return result;
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK_ID]).catch(() => undefined);
    client.release();
  }
}
