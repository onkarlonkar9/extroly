import {
  ERROR_CODES,
  type ApiErrorResponse,
  type ApiSuccessResponse,
} from '@extroly/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Redis } from 'ioredis';
import type { Pool } from 'pg';
import request from 'supertest';
import { createTestApp } from '../support/create-test-app';
import { buildTestEnv } from '../support/test-env';
import { JwtHelpers } from '../utils/jwt-helpers';
import {
  clearTestRedisKeys,
  freshMigratedDatabase,
  insertNeighborhoods,
  insertSession,
  insertUser,
  rawTestRedis,
} from './support/integration-db';

jest.setTimeout(60_000);

describe('Activities Participation Integration Tests', () => {
  let pool: Pool;
  let redis: Redis;
  let app: NestExpressApplication;

  let hostUserId: string;
  let participantUserId: string;
  let otherUserId: string;
  let activityId: string;
  let categoryId: string;
  let neighborhoodId: string;

  let hostToken: string;
  let participantToken: string;
  let otherToken: string;

  beforeAll(async () => {
    ({ pool } = await freshMigratedDatabase());
    redis = rawTestRedis();
    await redis.connect();
    app = await createTestApp({
      env: buildTestEnv({ LOG_LEVEL: 'warn' }),
    });

    await setupTestData();
  });

  beforeEach(async () => {
    await clearTestRedisKeys(redis);
  });

  afterAll(async () => {
    await app?.close();
    await clearTestRedisKeys(redis);
    redis.disconnect();
    await pool.end();
  });

  const post = (path: string, body: object, token?: string) => {
    const req = request(app.getHttpServer()).post(path).send(body);
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  const del = (path: string, token?: string, body?: object) => {
    const req = request(app.getHttpServer()).delete(path);
    if (body) req.send(body);
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  const data = <T>(res: request.Response): T => (res.body as ApiSuccessResponse<T>).data;
  const error = (res: request.Response) => (res.body as ApiErrorResponse).error;

  async function setupTestData() {
    await insertNeighborhoods(pool);
    const nb = await pool.query<{ id: string }>(
      `SELECT id FROM neighborhoods WHERE slug = 'koregaon-park' LIMIT 1`,
    );
    neighborhoodId = nb.rows[0]!.id;

    const category = await pool.query<{ id: string }>(
      `INSERT INTO activity_categories (slug, name, icon_name, default_cover_key, sort_order)
       VALUES ('sports', 'Sports & Fitness', 'sports_tennis', 'cover-sports', 1)
       RETURNING id`,
    );
    categoryId = category.rows[0]!.id;

    hostUserId = await insertUser(pool, { email: 'host@test.com', status: 'ACTIVE' });
    await pool.query(
      `UPDATE users SET email_verified_at = NOW(), dob_date = '1995-01-01' WHERE id = $1`,
      [hostUserId],
    );
    await pool.query(
      `INSERT INTO user_profiles (user_id, display_name, bio, neighborhood_id, attended_count, hosted_completed_count)
       VALUES ($1, 'Host User', 'Test host', $2, 5, 10)`,
      [hostUserId, neighborhoodId],
    );
    const hostSessionFamily = await insertSession(pool, hostUserId);
    hostToken = await JwtHelpers.createAccessToken(hostUserId, hostSessionFamily);

    participantUserId = await insertUser(pool, { email: 'participant@test.com', status: 'ACTIVE' });
    await pool.query(
      `UPDATE users SET email_verified_at = NOW(), dob_date = '1996-01-01' WHERE id = $1`,
      [participantUserId],
    );
    await pool.query(
      `INSERT INTO user_profiles (user_id, display_name, bio, neighborhood_id, attended_count, hosted_completed_count)
       VALUES ($1, 'Participant User', 'Test participant', $2, 3, 0)`,
      [participantUserId, neighborhoodId],
    );
    const participantSessionFamily = await insertSession(pool, participantUserId);
    participantToken = await JwtHelpers.createAccessToken(
      participantUserId,
      participantSessionFamily,
    );

    otherUserId = await insertUser(pool, { email: 'other@test.com', status: 'ACTIVE' });
    await pool.query(
      `UPDATE users SET email_verified_at = NOW(), dob_date = '1997-01-01' WHERE id = $1`,
      [otherUserId],
    );
    await pool.query(
      `INSERT INTO user_profiles (user_id, display_name, bio, neighborhood_id, attended_count, hosted_completed_count)
       VALUES ($1, 'Other User', 'Test other', $2, 2, 0)`,
      [otherUserId, neighborhoodId],
    );
    const otherSessionFamily = await insertSession(pool, otherUserId);
    otherToken = await JwtHelpers.createAccessToken(otherUserId, otherSessionFamily);

    const activityResult = await pool.query<{ id: string }>(
      `INSERT INTO activities (
         host_user_id, category_id, neighborhood_id, title, description,
         venue_name, venue_address, venue_location,
         start_time, end_time, max_participants, joined_count,
         status, join_rule, skill_level, cost_type, visibility, is_public_venue_confirmed
       ) VALUES (
         $1, $2, $3,
         'Morning Badminton',
         'Join us for badminton',
         'Sports Complex',
         '123 MG Road, Pune',
         ST_SetSRID(ST_MakePoint(73.8937, 18.5362), 4326)::geography,
         NOW() + INTERVAL '2 days',
         NOW() + INTERVAL '2 days 2 hours',
         10, 1, 'PUBLISHED', 'OPEN', 'INTERMEDIATE', 'FREE', 'PUBLIC', TRUE
       ) RETURNING id`,
      [hostUserId, categoryId, neighborhoodId],
    );
    activityId = activityResult.rows[0]!.id;

    await pool.query(
      `INSERT INTO activity_participants (activity_id, user_id, role, status)
       VALUES ($1, $2, 'HOST', 'CONFIRMED')`,
      [activityId, hostUserId],
    );

    const conversationResult = await pool.query<{ id: string }>(
      `INSERT INTO conversations (type, activity_id, status)
       VALUES ('ACTIVITY_GROUP', $1, 'ACTIVE')
       RETURNING id`,
      [activityId],
    );

    await pool.query(
      `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
       VALUES ($1, $2, 'HOST', 'ACTIVE')`,
      [conversationResult.rows[0]!.id, hostUserId],
    );
  }

  describe('Join Activity', () => {
    it('should allow user to join open activity', async () => {
      const res = await post(
        `/api/v1/activities/${activityId}/join`,
        { introNote: 'Excited to join!' },
        participantToken,
      );

      expect(res.status).toBe(201);
      const result = data<{ outcome: string; spotsLeft: number }>(res);
      expect(result).toMatchObject({
        outcome: 'JOINED',
        spotsLeft: expect.any(Number),
      });

      const participant = await pool.query<{ status: string; role: string }>(
        `SELECT status, role FROM activity_participants WHERE activity_id = $1 AND user_id = $2`,
        [activityId, participantUserId],
      );
      expect(participant.rows[0]).toMatchObject({
        status: 'CONFIRMED',
        role: 'PARTICIPANT',
      });
    });

    it('should increment activity joined count', async () => {
      const activity = await pool.query<{ joined_count: number }>(
        `SELECT joined_count FROM activities WHERE id = $1`,
        [activityId],
      );
      expect(Number(activity.rows[0]?.joined_count)).toBe(2);
    });

    it('should add participant to conversation', async () => {
      const member = await pool.query<{ membership_status: string; role: string }>(
        `SELECT cm.membership_status, cm.role FROM conversation_members cm
         JOIN conversations c ON c.id = cm.conversation_id
         WHERE c.activity_id = $1 AND cm.user_id = $2`,
        [activityId, participantUserId],
      );
      expect(member.rows[0]).toMatchObject({
        membership_status: 'ACTIVE',
        role: 'MEMBER',
      });
    });

    it('should reject duplicate join', async () => {
      const res = await post(`/api/v1/activities/${activityId}/join`, {}, participantToken);
      expect(res.status).toBe(409);
      expect(error(res).code).toBe(ERROR_CODES.ALREADY_JOINED);
    });

    it('should reject join when activity is full', async () => {
      await pool.query(
        `UPDATE activities SET joined_count = max_participants WHERE id = $1`,
        [activityId],
      );

      const res = await post(`/api/v1/activities/${activityId}/join`, {}, otherToken);
      expect(res.status).toBe(409);
      expect(error(res).code).toBe(ERROR_CODES.ACTIVITY_FULL);

      await pool.query(`UPDATE activities SET joined_count = 2 WHERE id = $1`, [activityId]);
    });

    it('should reject join from unverified user', async () => {
      const unverifiedId = await insertUser(pool, {
        email: 'unverified@test.com',
        status: 'UNVERIFIED',
      });
      await pool.query(
        `INSERT INTO user_profiles (user_id, display_name) VALUES ($1, 'Unverified')`,
        [unverifiedId],
      );
      const fam = await insertSession(pool, unverifiedId);
      const token = await JwtHelpers.createAccessToken(unverifiedId, fam);

      const res = await post(`/api/v1/activities/${activityId}/join`, {}, token);
      expect(res.status).toBe(403);
    });

    it('should reject host from joining their own activity', async () => {
      const res = await post(`/api/v1/activities/${activityId}/join`, {}, hostToken);
      expect(res.status).toBe(409);
      expect(error(res).code).toBe(ERROR_CODES.ALREADY_JOINED);
    });
  });

  describe('Leave Activity', () => {
    it('should allow participant to leave activity', async () => {
      const res = await del(`/api/v1/activities/${activityId}/leave`, participantToken);
      expect(res.status).toBe(200);

      const participant = await pool.query<{ status: string }>(
        `SELECT status FROM activity_participants WHERE activity_id = $1 AND user_id = $2`,
        [activityId, participantUserId],
      );
      expect(participant.rows[0]?.status).toBe('LEFT');
    });

    it('should decrement activity joined count', async () => {
      const activity = await pool.query<{ joined_count: number }>(
        `SELECT joined_count FROM activities WHERE id = $1`,
        [activityId],
      );
      expect(Number(activity.rows[0]?.joined_count)).toBe(1);
    });

    it('should remove from conversation', async () => {
      const member = await pool.query<{ membership_status: string }>(
        `SELECT cm.membership_status FROM conversation_members cm
         JOIN conversations c ON c.id = cm.conversation_id
         WHERE c.activity_id = $1 AND cm.user_id = $2`,
        [activityId, participantUserId],
      );
      expect(member.rows[0]?.membership_status).toBe('LEFT');
    });

    it('should reject leave if not a participant', async () => {
      const res = await del(`/api/v1/activities/${activityId}/leave`, otherToken);
      expect(res.status).toBe(404);
      expect(error(res).code).toBe(ERROR_CODES.NOT_FOUND);
    });

    it('should reject host from leaving', async () => {
      const res = await del(`/api/v1/activities/${activityId}/leave`, hostToken);
      expect(res.status).toBe(400);
      expect(error(res).code).toBe(ERROR_CODES.HOST_CANNOT_LEAVE);
    });
  });

  describe('Remove Participant', () => {
    beforeEach(async () => {
      await pool.query(
        `INSERT INTO activity_participants (activity_id, user_id, role, status)
         VALUES ($1, $2, 'PARTICIPANT', 'CONFIRMED')
         ON CONFLICT (activity_id, user_id) DO UPDATE SET status = 'CONFIRMED'`,
        [activityId, participantUserId],
      );
      await pool.query(`UPDATE activities SET joined_count = 2 WHERE id = $1`, [activityId]);
    });

    it('should allow host to remove participant', async () => {
      const res = await del(
        `/api/v1/activities/${activityId}/participants/${participantUserId}`,
        hostToken,
        { reason: 'DISRUPTIVE' },
      );
      expect(res.status).toBe(200);

      const participant = await pool.query<{ status: string }>(
        `SELECT status FROM activity_participants WHERE activity_id = $1 AND user_id = $2`,
        [activityId, participantUserId],
      );
      expect(participant.rows[0]?.status).toBe('REMOVED');
    });

    it('should not allow non-host to remove participant', async () => {
      const res = await del(
        `/api/v1/activities/${activityId}/participants/${participantUserId}`,
        otherToken,
        { reason: 'DISRUPTIVE' },
      );
      expect(res.status).toBe(403);
      expect(error(res).code).toBe(ERROR_CODES.FORBIDDEN);
    });
  });
});
