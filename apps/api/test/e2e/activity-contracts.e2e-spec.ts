import type { INestApplication } from '@nestjs/common';
import type { Redis } from 'ioredis';
import type { Pool } from 'pg';
import request from 'supertest';
import { seedDatabase, seedIds } from '../../src/infrastructure/database/seeds/seed';
import { SEED_PASSWORD } from '../../src/infrastructure/database/seeds/pune-seed-data';
import { createTestApp } from '../support/create-test-app';
import { buildTestEnv } from '../support/test-env';
import {
  clearTestRedisKeys,
  freshMigratedDatabase,
  rawTestRedis,
} from '../integration/support/integration-db';

jest.setTimeout(60_000);

describe('Activity API Contracts (E2E)', () => {
  let pool: Pool;
  let redis: Redis;
  let app: INestApplication;
  let authHeader: string;

  beforeAll(async () => {
    ({ pool } = await freshMigratedDatabase());
    redis = rawTestRedis();
    await redis.connect();
    await seedDatabase(pool);
    app = await createTestApp({ env: buildTestEnv({ LOG_LEVEL: 'warn' }) });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'aarav.mehta@extroly.test',
        password: SEED_PASSWORD,
        platform: 'IOS',
        deviceName: 'ContractsRunner',
      })
      .expect(200);
    authHeader = `Bearer ${loginRes.body.data.accessToken as string}`;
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

  describe('GET /api/v1/discovery/explore', () => {
    it('should return activities matching contract schema with pagination meta', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/discovery/explore')
        .set('Authorization', authHeader)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.meta).toHaveProperty('hasMore');
    });
  });

  describe('GET /api/v1/activities/:id', () => {
    it('should return 404 for non-existent activity', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/activities/00000000-0000-0000-0000-000000000000')
        .set('Authorization', authHeader)
        .expect(404);
    });
  });

  describe('POST /api/v1/activities', () => {
    it('should reject invalid payload (missing required fields)', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/activities')
        .set('Authorization', authHeader)
        .send({ title: 'Missing Fields' })
        .expect(400);
    });

    it('should accept valid activity creation payload', async () => {
      const startTime = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
      const endTime = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString();

      const response = await request(app.getHttpServer())
        .post('/api/v1/activities')
        .set('Authorization', authHeader)
        .send({
          status: 'PUBLISHED',
          title: 'Contract Test Coffee Walk',
          description: 'Casual filter coffee walk in Koregaon Park for unit contract checks.',
          categoryId: seedIds.category('cafes'),
          neighborhoodId: seedIds.neighborhood('koregaon-park'),
          joinRule: 'OPEN',
          skillLevel: 'ALL_LEVELS',
          costType: 'FREE',
          vibeTags: ['beginner_friendly'],
          startTime,
          endTime,
          venueName: 'Third Wave Coffee KP',
          venueAddress: 'Lane 7, Koregaon Park, Pune',
          lat: 18.5362,
          lng: 73.894,
          isPublicVenueConfirmed: true,
          maxParticipants: 6,
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('id');
    });
  });
});
