import { cp, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Pool } from 'pg';
import { verifyPassword } from '../../src/common/auth/password-hasher';
import { DEFAULT_MIGRATIONS_DIR, runMigrations } from '../../src/infrastructure/database/migrator';
import * as seedData from '../../src/infrastructure/database/seeds/pune-seed-data';
import {
  SEEDED_TABLES,
  seedDatabase,
  seedIds,
  type SeedSummary,
} from '../../src/infrastructure/database/seeds/seed';
import {
  connectTestDatabase,
  freshMigratedDatabase,
  resetTestDatabase,
} from './support/integration-db';

jest.setTimeout(60_000);

const NOW = new Date('2026-11-27T04:30:00.000Z');

describe('TASK-008 synthetic Pune seed', () => {
  let pool: Pool;
  let first: SeedSummary;

  beforeAll(async () => {
    ({ pool } = await freshMigratedDatabase());
    first = await seedDatabase(pool, { now: NOW, nodeEnv: 'test' });
  });

  afterAll(async () => {
    await pool.end();
  });

  const count = async (sql: string, params: unknown[] = []): Promise<number> => {
    const { rows } = await pool.query<{ count: string }>(sql, params);
    return Number(rows[0]?.count ?? 0);
  };

  it('seeds the record counts from BACKEND_SCHEMA_API §18', () => {
    expect(first.counts).toMatchObject({
      neighborhoods: 12,
      activity_categories: 8,
      interests: 12,
      users: 10,
      user_profiles: 10,
      notification_preferences: 10,
      communities: 5,
      user_connections: 4,
      connection_requests: 3,
      reports: 2,
    });
    expect(first.counts.activities).toBeGreaterThanOrEqual(12);
  });

  it('is idempotent: a second run keeps every table count identical', async () => {
    const countAllTables = async (): Promise<Record<string, number>> => {
      const tables = await pool.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> 'spatial_ref_sys'`,
      );
      const counts: Record<string, number> = {};
      for (const { table_name: table } of tables.rows) {
        counts[table] = await count(`SELECT COUNT(*) FROM "${table}"`);
      }
      return counts;
    };

    const before = await countAllTables();
    const second = await seedDatabase(pool, {
      now: new Date(NOW.getTime() + 60_000),
      nodeEnv: 'test',
    });
    expect(second.counts).toEqual(first.counts);
    expect(await countAllTables()).toEqual(before);
    expect(Object.keys(before)).toEqual(expect.arrayContaining([...SEEDED_TABLES]));
  });

  it('covers every lifecycle state the app needs to render', async () => {
    const { rows } = await pool.query<{ status: string; join_rule: string }>(
      'SELECT DISTINCT status, join_rule FROM activities',
    );
    const states = rows.map((row) => `${row.status}:${row.join_rule}`);
    expect(states).toEqual(
      expect.arrayContaining([
        'PUBLISHED:OPEN',
        'PUBLISHED:APPROVAL_REQUIRED',
        'FULL:OPEN',
        'COMPLETED:OPEN',
        'CANCELLED:OPEN',
        'DRAFT:OPEN',
      ]),
    );
  });

  it('keeps joined_count equal to confirmed seats, with the host holding one', async () => {
    const mismatches = await pool.query(
      `SELECT a.title, a.joined_count,
              COUNT(p.*) FILTER (WHERE p.status = 'CONFIRMED') AS confirmed,
              COUNT(p.*) FILTER (WHERE p.role = 'HOST' AND p.user_id = a.host_user_id) AS hosts
       FROM activities a LEFT JOIN activity_participants p ON p.activity_id = a.id
       WHERE a.status <> 'DRAFT'
       GROUP BY a.id
       HAVING a.joined_count <> COUNT(p.*) FILTER (WHERE p.status = 'CONFIRMED')
           OR COUNT(p.*) FILTER (WHERE p.role = 'HOST' AND p.user_id = a.host_user_id) <> 1`,
    );
    expect(mismatches.rows).toEqual([]);
    expect(
      await count(
        `SELECT COUNT(*) FROM activities WHERE status = 'FULL' AND joined_count <> max_participants`,
      ),
    ).toBe(0);
  });

  it('gives every non-draft activity a group chat whose members are its confirmed seats', async () => {
    expect(
      await count(`SELECT COUNT(*) FROM activities a WHERE a.status <> 'DRAFT' AND NOT EXISTS (
        SELECT 1 FROM conversations c WHERE c.activity_id = a.id)`),
    ).toBe(0);
    expect(
      await count(`SELECT COUNT(*) FROM activity_participants p
        JOIN conversations c ON c.activity_id = p.activity_id
        LEFT JOIN conversation_members m ON m.conversation_id = c.id AND m.user_id = p.user_id
        WHERE p.status = 'CONFIRMED' AND m.user_id IS NULL`),
    ).toBe(0);
    expect(await count(`SELECT COUNT(*) FROM conversations WHERE type = 'DIRECT'`)).toBe(1);
    expect(
      await count(`SELECT COUNT(DISTINCT conversation_id) FROM messages m
        JOIN conversations c ON c.id = m.conversation_id WHERE c.type = 'ACTIVITY_GROUP'`),
    ).toBeGreaterThanOrEqual(3);
  });

  it('only opens direct chats between connected members', async () => {
    expect(
      await count(`SELECT COUNT(*) FROM conversations c WHERE c.type = 'DIRECT' AND NOT EXISTS (
        SELECT 1 FROM user_connections uc
        WHERE uc.user_a_id::text = split_part(c.direct_pair_key, ':', 1)
          AND uc.user_b_id::text = split_part(c.direct_pair_key, ':', 2))`),
    ).toBe(0);
  });

  it('keeps community member_count in sync with membership rows', async () => {
    expect(
      await count(`SELECT COUNT(*) FROM communities c
        WHERE c.member_count <> (SELECT COUNT(*) FROM community_members m WHERE m.community_id = c.id)`),
    ).toBe(0);
  });

  it('denormalizes the latest message onto each conversation', async () => {
    expect(
      await count(`SELECT COUNT(*) FROM conversations c
        WHERE EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id)
          AND c.last_message_id IS DISTINCT FROM (
            SELECT m.id FROM messages m WHERE m.conversation_id = c.id
            ORDER BY m.created_at DESC, m.id DESC LIMIT 1)`),
    ).toBe(0);
  });

  it('seeds one pending P1 report and one resolved report with a moderation trail', async () => {
    const { rows } = await pool.query<{ status: string; severity_tier: string }>(
      'SELECT status, severity_tier FROM reports ORDER BY created_at DESC',
    );
    expect(rows).toEqual([
      { status: 'SUBMITTED', severity_tier: 'P1' },
      { status: 'CLOSED_NO_VIOLATION', severity_tier: 'P2' },
    ]);
    expect(await count('SELECT COUNT(*) FROM moderation_actions')).toBe(1);
  });

  it('stores real Argon2id hashes for the development password', async () => {
    const { rows } = await pool.query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id = $1',
      [seedIds.user('aarav')],
    );
    const hash = rows[0]?.password_hash ?? '';
    expect(hash.startsWith('$argon2id$')).toBe(true);
    await expect(verifyPassword(hash, seedData.SEED_PASSWORD)).resolves.toBe(true);
    await expect(verifyPassword(hash, 'wrong-password')).resolves.toBe(false);
  });

  it('contains no real-looking contact details', async () => {
    const { rows } = await pool.query<{ email: string }>('SELECT email FROM users');
    for (const { email } of rows) {
      expect(email).toMatch(/@(extroly\.local|example\.in)$/);
    }

    const fixtures = JSON.stringify(seedData);
    expect(fixtures).not.toMatch(/(?:\+91[\s-]?)?\b[6-9]\d{9}\b/); // Indian mobile numbers
    expect(fixtures).not.toMatch(/\b\d{4}\s?\d{4}\s?\d{4}\b/); // Aadhaar-shaped numbers
    const emails = fixtures.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? [];
    for (const email of emails) {
      expect(email).toMatch(/@(extroly\.local|example\.in)$/);
    }
  });

  it('places every venue inside the Pune launch area', async () => {
    expect(
      await count(`SELECT COUNT(*) FROM activities WHERE NOT ST_Intersects(
        venue_location::geometry, ST_MakeEnvelope(73.0, 18.0, 74.5, 19.0, 4326))`),
    ).toBe(0);
  });
});

describe('TASK-008 seed safety checks', () => {
  let pool: Pool;
  const tempDirs: string[] = [];

  beforeAll(async () => {
    pool = await connectTestDatabase();
  });

  afterAll(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    await pool.end();
  });

  it('refuses to run against production', async () => {
    await expect(seedDatabase(pool, { nodeEnv: 'production' })).rejects.toThrow(
      /Refusing to seed synthetic data with NODE_ENV=production/,
    );
  });

  it('fails loudly, naming pending migrations and missing tables, on a partly migrated DB', async () => {
    await resetTestDatabase(pool);
    const partial = await mkdtemp(join(tmpdir(), 'extroly-partial-'));
    tempDirs.push(partial);
    for (const file of await readdir(DEFAULT_MIGRATIONS_DIR)) {
      if (file < '0003') {
        await cp(join(DEFAULT_MIGRATIONS_DIR, file), join(partial, file));
      }
    }
    await runMigrations(pool, partial);

    const attempt = seedDatabase(pool, { nodeEnv: 'test' });
    await expect(attempt).rejects.toThrow(/Run `npm run db:migrate` first/);
    await expect(seedDatabase(pool, { nodeEnv: 'test' })).rejects.toThrow(
      /Pending migrations: 0003_communities_activities\.sql.*\n.*Missing tables: .*communities/s,
    );
    expect(Number((await pool.query('SELECT COUNT(*) AS c FROM users')).rows[0]?.c)).toBe(0);
  });
});
