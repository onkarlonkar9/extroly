import {
  CLIENT_PLATFORMS,
  COMFORT_TAGS,
  DISCOVERY_RADIUS_OPTIONS,
  ERROR_CODES,
  MEDIA_ASSET_STATUSES,
  MEDIA_MIME_TYPES,
  MEDIA_PURPOSES,
  PREFERRED_GROUP_SIZES,
  PROFILE_VISIBILITIES,
  PUNE_ZONES,
  SESSION_REVOKE_REASONS,
  USER_ROLES,
  USER_STATUSES,
} from '@extroly/contracts';
import { randomBytes, randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Pool, PoolClient } from 'pg';
import { DomainException } from '../../src/common/exceptions/domain.exception';
import { translatePgError } from '../../src/infrastructure/database/pg-errors';
import * as schema from '../../src/infrastructure/database/schema';
import { freshMigratedDatabase, insertUser } from './support/integration-db';
import { expectRejected, PG } from './support/pg-assert';

jest.setTimeout(30_000);

const { UNIQUE, CHECK } = PG;

describe('Batch 01-02 constraints', () => {
  let pool: Pool;
  let client: PoolClient;

  beforeAll(async () => {
    ({ pool } = await freshMigratedDatabase());
  });

  afterAll(async () => {
    await pool.end();
  });

  // Every test runs in a transaction that is rolled back, so tests never see each other's rows.
  beforeEach(async () => {
    client = await pool.connect();
    await client.query('BEGIN');
  });

  afterEach(async () => {
    await client.query('ROLLBACK');
    client.release();
  });

  async function insertSessionRow(userId: string, platform: string, revokeReason: string | null) {
    await client.query(
      `INSERT INTO user_sessions (user_id, token_family_id, refresh_token_hash, platform,
                                  expires_at, revoked_at, revoke_reason)
       VALUES ($1, $2, $3, $4, NOW() + INTERVAL '30 days', $5, $6)`,
      [
        userId,
        randomUUID(),
        randomBytes(32).toString('hex'),
        platform,
        revokeReason && new Date(),
        revokeReason,
      ],
    );
  }

  async function insertMedia(ownerId: string, overrides: Record<string, unknown> = {}) {
    const values = {
      purpose: 'AVATAR',
      mime_type: 'image/webp',
      byte_size: 1024,
      status: 'PENDING',
      exif_stripped: false,
      ...overrides,
    };
    await client.query(
      `INSERT INTO media_assets (owner_user_id, purpose, object_key, public_url, mime_type,
                                 byte_size, status, exif_stripped)
       VALUES ($1, $2, $3, 'https://media-test.extroly.local/x.webp', $4, $5, $6, $7)`,
      [
        ownerId,
        values.purpose,
        `uploads/test/${randomUUID()}.webp`,
        values.mime_type,
        values.byte_size,
        values.status,
        values.exif_stripped,
      ],
    );
  }

  async function insertProfile(userId: string, overrides: Record<string, unknown> = {}) {
    const values = {
      display_name: 'Priya',
      discovery_radius_km: 5,
      preferred_group_size: 'ANY',
      comfort_tags: [] as string[],
      availability_slots: [] as string[],
      profile_visibility: 'CITY_MEMBERS',
      ...overrides,
    };
    await client.query(
      `INSERT INTO user_profiles (user_id, display_name, discovery_radius_km, preferred_group_size,
                                  comfort_tags, availability_slots, profile_visibility)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        userId,
        values.display_name,
        values.discovery_radius_km,
        values.preferred_group_size,
        values.comfort_tags,
        values.availability_slots,
        values.profile_visibility,
      ],
    );
  }

  describe('users', () => {
    it('allows one live account per email but frees the email once DELETED', async () => {
      await insertUser(client, { email: 'priya@example.com' });
      await expectRejected(
        client,
        `INSERT INTO users (email, password_hash, tos_accepted_at, privacy_accepted_at)
         VALUES ('priya@example.com', 'h', NOW(), NOW())`,
        [],
        UNIQUE,
        'uq_users_email_active',
      );

      await client.query(`UPDATE users SET status = 'DELETED', deleted_at = NOW()
                          WHERE email = 'priya@example.com'`);
      await expect(insertUser(client, { email: 'priya@example.com' })).resolves.toBeDefined();
    });

    it('stores emails lowercase only', async () => {
      await expectRejected(
        client,
        `INSERT INTO users (email, password_hash, tos_accepted_at, privacy_accepted_at)
         VALUES ('Priya@Example.com', 'h', NOW(), NOW())`,
        [],
        CHECK,
        'ck_users_email_lowercase',
      );
    });

    it('accepts exactly the shared role and status enums', async () => {
      for (const role of USER_ROLES) {
        await insertUser(client, { role });
      }
      for (const status of USER_STATUSES) {
        await insertUser(client, { status });
      }
      await expectRejected(
        client,
        `INSERT INTO users (email, password_hash, role, tos_accepted_at, privacy_accepted_at)
         VALUES ('x@example.com', 'h', 'SUPERUSER', NOW(), NOW())`,
        [],
        CHECK,
        'ck_users_role',
      );
    });

    it('auto-updates updated_at', async () => {
      const id = await insertUser(client);
      // Disable the trigger for the backdating write only, then make a normal update.
      await client.query('ALTER TABLE users DISABLE TRIGGER trg_users_updated_at');
      await client.query(`UPDATE users SET updated_at = NOW() - INTERVAL '1 day' WHERE id = $1`, [
        id,
      ]);
      await client.query('ALTER TABLE users ENABLE TRIGGER trg_users_updated_at');
      await client.query(`UPDATE users SET status = 'SUSPENDED' WHERE id = $1`, [id]);
      const { rows } = await client.query<{ fresh: boolean }>(
        `SELECT updated_at > NOW() - INTERVAL '1 minute' AS fresh FROM users WHERE id = $1`,
        [id],
      );
      expect(rows[0]?.fresh).toBe(true);
    });
  });

  describe('user_sessions', () => {
    it('accepts the shared platform and revoke-reason enums', async () => {
      const userId = await insertUser(client);
      for (const platform of CLIENT_PLATFORMS) {
        await insertSessionRow(userId, platform, null);
      }
      for (const reason of SESSION_REVOKE_REASONS) {
        await insertSessionRow(userId, 'ANDROID', reason);
      }
      await client.query('SAVEPOINT bad_platform');
      await expect(insertSessionRow(userId, 'SYMBIAN', null)).rejects.toMatchObject({
        code: CHECK,
      });
      await client.query('ROLLBACK TO SAVEPOINT bad_platform');
    });

    it('rejects non-hex or duplicate refresh token hashes', async () => {
      const userId = await insertUser(client);
      const hash = randomBytes(32).toString('hex');
      const sql = `INSERT INTO user_sessions (user_id, token_family_id, refresh_token_hash, expires_at)
                   VALUES ($1, $2, $3, NOW() + INTERVAL '1 day')`;
      await client.query(sql, [userId, randomUUID(), hash]);
      await expectRejected(
        client,
        sql,
        [userId, randomUUID(), hash],
        UNIQUE,
        'uq_user_sessions_refresh_token_hash',
      );
      await expectRejected(
        client,
        sql,
        [userId, randomUUID(), 'Z'.repeat(64)],
        CHECK,
        'ck_user_sessions_refresh_token_hash',
      );
    });

    it('cascades session deletion when the user row is deleted', async () => {
      const userId = await insertUser(client);
      await insertSessionRow(userId, 'IOS', null);
      await client.query('DELETE FROM users WHERE id = $1', [userId]);
      const { rows } = await client.query('SELECT 1 FROM user_sessions WHERE user_id = $1', [
        userId,
      ]);
      expect(rows).toHaveLength(0);
    });
  });

  describe('media_assets', () => {
    it('enforces 1 byte to 5 MB', async () => {
      const ownerId = await insertUser(client);
      await insertMedia(ownerId, { byte_size: 5_242_880 });
      for (const byteSize of [0, 5_242_881]) {
        await client.query('SAVEPOINT size');
        await expect(insertMedia(ownerId, { byte_size: byteSize })).rejects.toMatchObject({
          code: CHECK,
          constraint: 'ck_media_assets_byte_size',
        });
        await client.query('ROLLBACK TO SAVEPOINT size');
      }
    });

    it('accepts the shared purpose, MIME, and status enums', async () => {
      const ownerId = await insertUser(client);
      for (const purpose of MEDIA_PURPOSES) {
        await insertMedia(ownerId, { purpose });
      }
      for (const mime of MEDIA_MIME_TYPES) {
        await insertMedia(ownerId, { mime_type: mime });
      }
      for (const status of MEDIA_ASSET_STATUSES) {
        await insertMedia(ownerId, { status, exif_stripped: true });
      }
      await client.query('SAVEPOINT gif');
      await expect(insertMedia(ownerId, { mime_type: 'image/gif' })).rejects.toMatchObject({
        code: CHECK,
      });
      await client.query('ROLLBACK TO SAVEPOINT gif');
    });

    it('refuses to mark an asset ACTIVE before EXIF is stripped', async () => {
      const ownerId = await insertUser(client);
      await client.query('SAVEPOINT exif');
      await expect(
        insertMedia(ownerId, { status: 'ACTIVE', exif_stripped: false }),
      ).rejects.toMatchObject({ constraint: 'ck_media_assets_active_requires_exif_stripped' });
      await client.query('ROLLBACK TO SAVEPOINT exif');
    });
  });

  describe('user_profiles', () => {
    it('allows only discovery radius 2, 5, 10, or 20 km', async () => {
      for (const radius of DISCOVERY_RADIUS_OPTIONS) {
        await insertProfile(await insertUser(client), { discovery_radius_km: radius });
      }
      const userId = await insertUser(client);
      await client.query('SAVEPOINT radius');
      await expect(insertProfile(userId, { discovery_radius_km: 3 })).rejects.toMatchObject({
        constraint: 'ck_user_profiles_discovery_radius',
      });
      await client.query('ROLLBACK TO SAVEPOINT radius');
    });

    it('requires a display name of at least 2 non-space characters', async () => {
      await insertProfile(await insertUser(client), { display_name: 'Al' });
      const userId = await insertUser(client);
      await client.query('SAVEPOINT name');
      await expect(insertProfile(userId, { display_name: '  a  ' })).rejects.toMatchObject({
        constraint: 'ck_user_profiles_display_name',
      });
      await client.query('ROLLBACK TO SAVEPOINT name');
    });

    it('accepts the shared comfort tag, group size, and visibility enums only', async () => {
      await insertProfile(await insertUser(client), { comfort_tags: [...COMFORT_TAGS] });
      for (const size of PREFERRED_GROUP_SIZES) {
        await insertProfile(await insertUser(client), { preferred_group_size: size });
      }
      for (const visibility of PROFILE_VISIBILITIES) {
        await insertProfile(await insertUser(client), { profile_visibility: visibility });
      }
      const userId = await insertUser(client);
      await client.query('SAVEPOINT tags');
      await expect(insertProfile(userId, { comfort_tags: ['smoking_ok'] })).rejects.toMatchObject({
        constraint: 'ck_user_profiles_comfort_tags',
      });
      await client.query('ROLLBACK TO SAVEPOINT tags');
    });
  });

  describe('reference tables', () => {
    it('accepts the shared Pune zones and rejects others', async () => {
      for (const [index, zone] of PUNE_ZONES.entries()) {
        await client.query(
          `INSERT INTO neighborhoods (name, slug, zone, centroid)
           VALUES ($1, $2, $3, ST_SetSRID(ST_MakePoint(73.85, 18.52), 4326)::geography)`,
          [`Zone ${index}`, `zone-${index}`, zone],
        );
      }
      await expectRejected(
        client,
        `INSERT INTO neighborhoods (name, slug, zone, centroid)
         VALUES ('X', 'x', 'NORTHEAST', ST_SetSRID(ST_MakePoint(73.85, 18.52), 4326)::geography)`,
        [],
        CHECK,
        'ck_neighborhoods_zone',
      );
    });

    it('keeps level-1 interests parentless and level-2 interests parented', async () => {
      await client.query(
        `INSERT INTO interests (slug, name, icon_name) VALUES ('running', 'Running', 'directions_run')`,
      );
      await expectRejected(
        client,
        `INSERT INTO interests (slug, name, icon_name, level) VALUES ('trail', 'Trail', 'hiking', 2)`,
        [],
        CHECK,
        'ck_interests_level_parent',
      );
    });
  });

  describe('translatePgError', () => {
    const db = () => drizzle(client, { schema });
    const newUser = (email: string) => ({
      email,
      passwordHash: 'h',
      tosAcceptedAt: new Date(),
      privacyAcceptedAt: new Date(),
    });

    async function capture(work: () => Promise<unknown>): Promise<unknown> {
      await client.query('SAVEPOINT translate');
      try {
        await work();
        throw new Error('Expected the query to fail');
      } catch (error) {
        return error;
      } finally {
        await client.query('ROLLBACK TO SAVEPOINT translate');
      }
    }

    it('maps unique violations to a per-constraint or default DomainException', async () => {
      await db().insert(schema.users).values(newUser('dup@example.com'));
      const error = await capture(() =>
        db().insert(schema.users).values(newUser('dup@example.com')),
      );

      const mapped = translatePgError(error, {
        unique: {
          uq_users_email_active: () =>
            new DomainException(ERROR_CODES.EMAIL_EXISTS, 'An account with this email exists.'),
        },
      });
      expect(mapped).toMatchObject({ code: ERROR_CODES.EMAIL_EXISTS });

      const fallback = translatePgError(error) as DomainException;
      expect(fallback.code).toBe(ERROR_CODES.ALREADY_EXISTS);
      expect(fallback.message).not.toContain('dup@example.com');
    });

    it('maps foreign key violations and passes other errors through', async () => {
      const fkError = await capture(() =>
        db()
          .insert(schema.userInterests)
          .values({ userId: randomUUID(), interestId: randomUUID() }),
      );
      expect(translatePgError(fkError)).toMatchObject({ code: ERROR_CODES.BAD_REQUEST });

      const checkError = await capture(() =>
        db().insert(schema.users).values(newUser('UPPER@example.com')),
      );
      expect(translatePgError(checkError)).toBe(checkError);
    });
  });
});
