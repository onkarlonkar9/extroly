import { cp, mkdtemp, readFile, rm, writeFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { is } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import type { Pool } from 'pg';
import * as schema from '../../src/infrastructure/database/schema';
import {
  DEFAULT_MIGRATIONS_DIR,
  loadMigrations,
  runMigrations,
  type MigrationRunResult,
} from '../../src/infrastructure/database/migrator';
import { freshMigratedDatabase, insertNeighborhoods } from './support/integration-db';

jest.setTimeout(30_000);

/** Application tables of BACKEND_SCHEMA_API §4 plus internal delivery ledgers, sorted. */
const ALL_TABLES = [
  'activities',
  'activity_categories',
  'activity_feedback',
  'activity_host_cancellations',
  'activity_invitations',
  'activity_join_requests',
  'activity_participants',
  'activity_reviews',
  'admin_audit_logs',
  'auth_oauth_accounts',
  'communities',
  'community_invites',
  'community_join_requests',
  'community_members',
  'community_post_comments',
  'community_post_likes',
  'community_posts',
  'connection_requests',
  'conversation_members',
  'conversations',
  'experience_bookings',
  'experience_sessions',
  'expo_push_receipts',
  'friend_invite_redemptions',
  'friend_invites',
  'group_kudos',
  'host_payout_accounts',
  'host_payouts',
  'interests',
  'media_assets',
  'messages',
  'moderation_actions',
  'moderation_case_notes',
  'neighborhoods',
  'notification_preferences',
  'notifications',
  'platform_announcements',
  'platform_system_settings',
  'push_tokens',
  'referral_rewards',
  'report_attachments',
  'reports',
  'saved_activities',
  'saved_collection_items',
  'saved_collections',
  'spontaneous_availabilities',
  'support_tickets',
  'user_blocks',
  'user_connections',
  'user_interests',
  'user_legal_consents',
  'user_profiles',
  'user_sessions',
  'user_verifications',
  'users',
];

const ALL_MIGRATIONS = [
  '0001_extensions_ref.sql',
  '0002_identity_media.sql',
  '0003_communities_activities.sql',
  '0004_connections_messaging.sql',
  '0005_notifications_safety.sql',
  '0006_discovery_search_indexes.sql',
  '0007_host_cancellation_history.sql',
  '0008_expo_push_receipts.sql',
  '0009_account_deletion_retention.sql',
  '0010_stitch_social_phase2.sql',
  '0011_stitch_paid_reviews_admin.sql',
  '0012_spontaneous_availabilities.sql',
  '0013_add_location_to_spontaneous.sql',
  '0014_reconcile_spontaneous.sql',
  '0015_parity_tables.sql',
  '0016_experience_sessions_referrals.sql',
  '0017_activity_community_management.sql',
  '0018_payment_refund_state.sql',
  '0019_activity_invite_join_attribution.sql',
];

const BANER = { lat: 18.559, lng: 73.7868 };
const point = (p: { lat: number; lng: number }) =>
  `ST_SetSRID(ST_MakePoint(${p.lng}, ${p.lat}), 4326)::geography`;

describe('Database migrations on PostgreSQL + PostGIS', () => {
  let pool: Pool;
  let firstRun: MigrationRunResult;
  const tempDirs: string[] = [];

  beforeAll(async () => {
    ({ pool, run: firstRun } = await freshMigratedDatabase());
    await insertNeighborhoods(pool);
  });

  afterAll(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    await pool.end();
  });

  async function copyOfMigrations(): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), 'extroly-migrations-'));
    tempDirs.push(dir);
    await cp(DEFAULT_MIGRATIONS_DIR, dir, { recursive: true });
    return dir;
  }

  it('applies every migration cleanly to a fresh database', () => {
    expect(firstRun).toEqual({ applied: ALL_MIGRATIONS, alreadyApplied: [] });
  });

  it('is idempotent: a second run applies nothing', async () => {
    await expect(runMigrations(pool)).resolves.toEqual({
      applied: [],
      alreadyApplied: ALL_MIGRATIONS,
    });
  });

  it('creates all application tables (plus PostGIS and migration bookkeeping)', async () => {
    const { rows } = await pool.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
    );
    expect(rows.map((row) => row.table_name).sort()).toEqual(
      [...ALL_TABLES, 'schema_migrations', 'spatial_ref_sys'].sort(),
    );
    expect(ALL_TABLES).toHaveLength(55);
  });

  it('uses the functional geometry GIST index for map viewport queries', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET LOCAL enable_seqscan = off');
      const { rows } = await client.query<{ 'QUERY PLAN': unknown }>(
        `EXPLAIN (FORMAT JSON) SELECT id FROM activities
         WHERE venue_location::geometry && ST_MakeEnvelope(73.75, 18.45, 73.95, 18.6, 4326)`,
      );
      expect(JSON.stringify(rows[0]?.['QUERY PLAN'])).toContain('idx_activities_venue_geom_gist');
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  });

  it('enables pgcrypto and postgis', async () => {
    const { rows } = await pool.query<{ extname: string }>(
      `SELECT extname FROM pg_extension WHERE extname IN ('pgcrypto', 'postgis') ORDER BY extname`,
    );
    expect(rows.map((row) => row.extname)).toEqual(['pgcrypto', 'postgis']);
  });

  it('leaves PostGIS catalogs alone', async () => {
    for (const file of await readdir(DEFAULT_MIGRATIONS_DIR)) {
      const sql = await readFile(join(DEFAULT_MIGRATIONS_DIR, file), 'utf8');
      const withoutComments = sql.replace(/--.*$/gm, '');
      expect(withoutComments).not.toMatch(/spatial_ref_sys|geometry_columns|geography_columns/i);
    }
    const { rows } = await pool.query<{ count: string }>(
      'SELECT COUNT(*) AS count FROM spatial_ref_sys WHERE srid = 4326',
    );
    expect(rows[0]?.count).toBe('1');
  });

  it('measures Pune distances in meters with ST_Distance and ST_DWithin', async () => {
    const distance = await pool.query<{ meters: number }>(
      `SELECT ST_Distance(centroid, ${point(BANER)}) AS meters
       FROM neighborhoods WHERE slug = 'koregaon-park'`,
    );
    // Baner -> Koregaon Park is roughly 11.6 km on the WGS 84 spheroid.
    expect(distance.rows[0]?.meters).toBeGreaterThan(11_000);
    expect(distance.rows[0]?.meters).toBeLessThan(12_200);

    const nearby = await pool.query<{ name: string }>(
      `SELECT name FROM neighborhoods
       WHERE ST_DWithin(centroid, ${point(BANER)}, 5000) ORDER BY name`,
    );
    expect(nearby.rows.map((row) => row.name)).toEqual(['Aundh', 'Baner']);
  });

  it('uses the GIST index on neighborhoods.centroid for radius queries', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Four rows would always seq-scan; disable that so the plan shows the index is usable.
      await client.query('SET LOCAL enable_seqscan = off');
      const { rows } = await client.query<{ 'QUERY PLAN': unknown }>(
        `EXPLAIN (FORMAT JSON) SELECT id FROM neighborhoods
         WHERE ST_DWithin(centroid, ${point(BANER)}, 5000)`,
      );
      expect(JSON.stringify(rows[0]?.['QUERY PLAN'])).toContain('idx_neighborhoods_centroid_gist');
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  });

  it('refuses to run when an applied migration was edited', async () => {
    const dir = await copyOfMigrations();
    const file = join(dir, '0002_identity_media.sql');
    await writeFile(file, `${await readFile(file, 'utf8')}\n-- sneaky edit\n`);

    await expect(runMigrations(pool, dir)).rejects.toThrow(/was modified after it was applied/);
  });

  it('refuses to run when an applied migration file is missing', async () => {
    const dir = await copyOfMigrations();
    await rm(join(dir, '0002_identity_media.sql'));

    await expect(runMigrations(pool, dir)).rejects.toThrow(/its file is missing/);
  });

  it('rejects migration files that do not follow NNNN_snake_case.sql', async () => {
    const dir = await copyOfMigrations();
    await writeFile(join(dir, 'add-users.sql'), 'SELECT 1;');

    await expect(loadMigrations(dir)).rejects.toThrow(/must be named NNNN_snake_case\.sql/);
  });

  it('keeps the Drizzle table definitions in sync with the migrated schema', async () => {
    const tables = Object.values(schema).filter((value) => is(value, PgTable));
    expect(tables.map((table) => getTableConfig(table).name).sort()).toEqual(ALL_TABLES);

    for (const table of tables) {
      const config = getTableConfig(table);
      const { rows } = await pool.query<{ column_name: string; is_nullable: 'YES' | 'NO' }>(
        `SELECT column_name, is_nullable FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1 ORDER BY column_name`,
        [config.name],
      );
      // Sort in JS: database collations may order underscores differently.
      const inDatabase = rows.map((row) => `${row.column_name}:${row.is_nullable === 'NO'}`).sort();
      const inDrizzle = config.columns.map((column) => `${column.name}:${column.notNull}`).sort();
      expect({ table: config.name, columns: inDrizzle }).toEqual({
        table: config.name,
        columns: inDatabase,
      });
    }
  });
});
