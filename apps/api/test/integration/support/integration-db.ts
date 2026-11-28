import { randomBytes, randomUUID } from 'node:crypto';
import { Redis } from 'ioredis';
import { Pool, type PoolClient } from 'pg';
import {
  runMigrations,
  type MigrationRunResult,
} from '../../../src/infrastructure/database/migrator';
import { TEST_DATABASE_URL, TEST_REDIS_URL } from '../../support/test-env';

function describeUrl(url: string): string {
  const parsed = new URL(url);
  if (parsed.password) {
    parsed.password = '***';
  }
  return parsed.toString();
}

/** Integration tests drop the whole public schema, so only ever touch a `*_test` database. */
export function assertIsTestDatabase(url: string = TEST_DATABASE_URL): void {
  const name = new URL(url).pathname.replace(/^\//, '');
  if (!/_test$/.test(name)) {
    throw new Error(
      `Refusing to reset database "${name}": integration tests only run against a database ` +
        'whose name ends in _test. Set TEST_DATABASE_URL accordingly.',
    );
  }
}

export async function connectTestDatabase(): Promise<Pool> {
  assertIsTestDatabase();
  const pool = new Pool({ connectionString: TEST_DATABASE_URL, max: 5 });
  try {
    await pool.query('SELECT 1');
  } catch (error) {
    await pool.end();
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Cannot reach the integration test database ${describeUrl(TEST_DATABASE_URL)}. ` +
        `Start PostgreSQL + PostGIS as described in apps/api/README.md. (${reason})`,
      { cause: error },
    );
  }
  return pool;
}

/** Drop everything (including the postgis extension living in public) for a clean slate. */
export async function resetTestDatabase(pool: Pool): Promise<void> {
  assertIsTestDatabase();
  await pool.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
}

export async function freshMigratedDatabase(): Promise<{ pool: Pool; run: MigrationRunResult }> {
  const pool = await connectTestDatabase();
  await resetTestDatabase(pool);
  const run = await runMigrations(pool);
  return { pool, run };
}

/** Raw client without the app's key prefix, for inspecting and cleaning test keys. */
export function rawTestRedis(): Redis {
  return new Redis(TEST_REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1 });
}

export async function clearTestRedisKeys(redis: Redis): Promise<void> {
  const keys = await scanKeys(redis, 'extroly:test:*');
  if (keys.length > 0) {
    await redis.del(...keys);
  }
}

export async function scanKeys(redis: Redis, pattern: string): Promise<string[]> {
  const keys: string[] = [];
  let cursor = '0';
  do {
    const [next, batch] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
    keys.push(...batch);
    cursor = next;
  } while (cursor !== '0');
  return keys;
}

export interface TestUserInput {
  email?: string;
  role?: string;
  status?: string;
  suspendedUntil?: Date | null;
  deletedAt?: Date | null;
}

/** Insert a user with safe defaults; returns its id. */
export async function insertUser(
  db: Pool | PoolClient,
  input: TestUserInput = {},
): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO users (email, password_hash, role, status, suspended_until, deleted_at,
                        tos_accepted_at, privacy_accepted_at)
     VALUES ($1, 'test-password-hash', $2, $3, $4, $5, NOW(), NOW())
     RETURNING id`,
    [
      input.email ?? `member-${randomUUID()}@example.com`,
      input.role ?? 'MEMBER',
      input.status ?? 'ACTIVE',
      input.suspendedUntil ?? null,
      input.deletedAt ?? null,
    ],
  );
  const id = rows[0]?.id;
  if (!id) {
    throw new Error('insertUser returned no id');
  }
  return id;
}

/** Insert one session row in a token family; returns the family id. */
export async function insertSession(
  db: Pool | PoolClient,
  userId: string,
  options: { familyId?: string; revoked?: boolean } = {},
): Promise<string> {
  const familyId = options.familyId ?? randomUUID();
  await db.query(
    `INSERT INTO user_sessions (user_id, token_family_id, refresh_token_hash, expires_at,
                                revoked_at, revoke_reason)
     VALUES ($1, $2, $3, NOW() + INTERVAL '30 days', $4, $5)`,
    [
      userId,
      familyId,
      randomBytes(32).toString('hex'),
      options.revoked ? new Date() : null,
      options.revoked ? 'LOGOUT' : null,
    ],
  );
  return familyId;
}

/** Pune reference points from BACKEND_SCHEMA_API §18 (Aundh/Kharadi approximated). */
export const PUNE_POINTS = {
  Baner: { lat: 18.559, lng: 73.7868, zone: 'WEST' },
  Aundh: { lat: 18.558, lng: 73.8075, zone: 'WEST' },
  'Koregaon Park': { lat: 18.5362, lng: 73.894, zone: 'EAST' },
  Kharadi: { lat: 18.5515, lng: 73.9348, zone: 'EAST' },
} as const;

export async function insertNeighborhoods(db: Pool | PoolClient): Promise<void> {
  for (const [name, point] of Object.entries(PUNE_POINTS)) {
    await db.query(
      `INSERT INTO neighborhoods (name, slug, zone, centroid)
       VALUES ($1, $2, $3, ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography)`,
      [name, name.toLowerCase().replace(/\s+/g, '-'), point.zone, point.lng, point.lat],
    );
  }
}
