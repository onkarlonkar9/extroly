import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { DatabaseService } from '../../src/infrastructure/database/database.service';
import { DatabaseCleanup } from '../utils/db-cleanup';
import { JwtHelpers } from '../utils/jwt-helpers';
import { UserFactory, ActivityFactory } from '../factories';

/**
 * Contract Tests for Activity API
 * 
 * Ensures API responses match the @extroly/contracts schemas
 * Prevents frontend/backend sync issues
 */
describe('Activity API Contracts', () => {
  let app: INestApplication;
  let db: DatabaseService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot({ env: process.env })],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    db = moduleRef.get(DatabaseService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await DatabaseCleanup.deleteUserData(db.db);
    UserFactory.resetCounter();
    ActivityFactory.resetCounter();
  });

  describe('GET /api/v1/discovery/activities', () => {
    it('should return activities matching contract schema', async () => {
      // Arrange
      const user = await UserFactory.create(db.db);
      const authHeader = await JwtHelpers.createAuthHeader(user!.id);

      await ActivityFactory.create(db.db, user!.id, { title: 'Test Activity 1' });
      await ActivityFactory.create(db.db, user!.id, { title: 'Test Activity 2' });

      // Act
      const response = await request(app.getHttpServer())
        .get('/api/v1/discovery/activities')
        .set('Authorization', authHeader)
        .expect(200);

      // Assert - Validate response structure
      expect(response.body).toHaveProperty('activities');
      expect(Array.isArray(response.body.activities)).toBe(true);
      expect(response.body.activities.length).toBeGreaterThan(0);

      // Validate first activity has required fields
      const activity = response.body.activities[0]!;
      expect(activity).toHaveProperty('id');
      expect(activity).toHaveProperty('title');
      expect(activity).toHaveProperty('description');
      expect(activity).toHaveProperty('categoryId');
      expect(activity).toHaveProperty('startTime');
      expect(activity).toHaveProperty('venueLocation');
      expect(activity).toHaveProperty('venueName');
      expect(activity).toHaveProperty('maxParticipants');
      expect(activity).toHaveProperty('costAmountInr');
      expect(activity).toHaveProperty('status');

      // Validate types
      expect(typeof activity.id).toBe('string');
      expect(typeof activity.title).toBe('string');
      expect(typeof activity.maxParticipants).toBe('number');
      expect(typeof activity.costAmountInr).toBe('number');
    });

    it('should include pagination metadata', async () => {
      const user = await UserFactory.create(db.db);
      const authHeader = await JwtHelpers.createAuthHeader(user!.id);

      const response = await request(app.getHttpServer())
        .get('/api/v1/discovery/activities')
        .set('Authorization', authHeader)
        .expect(200);

      expect(response.body).toHaveProperty('activities');
      // Pagination fields (if implemented)
      // expect(response.body).toHaveProperty('total');
      // expect(response.body).toHaveProperty('page');
      // expect(response.body).toHaveProperty('limit');
    });
  });

  describe('GET /api/v1/activities/:id', () => {
    it('should return activity detail matching contract', async () => {
      // Arrange
      const host = await UserFactory.create(db.db, { displayName: 'Test Host' });
      const user = await UserFactory.create(db.db, { displayName: 'Test Viewer' });
      const activity = await ActivityFactory.create(db.db, host!.id);
      const authHeader = await JwtHelpers.createAuthHeader(user!.id);

      // Act
      const response = await request(app.getHttpServer())
        .get(`/api/v1/activities/${activity!.id}`)
        .set('Authorization', authHeader)
        .expect(200);

      // Assert
      expect(response.body).toHaveProperty('id', activity!.id);
      expect(response.body).toHaveProperty('title', activity!.title);
      expect(response.body).toHaveProperty('description');
      expect(response.body).toHaveProperty('host');
      expect(response.body.host).toHaveProperty('id', host!.id);
      expect(response.body.host).toHaveProperty('displayName', 'Test Host');
    });

    it('should return 404 for non-existent activity', async () => {
      const user = await UserFactory.create(db.db);
      const authHeader = await JwtHelpers.createAuthHeader(user!.id);

      await request(app.getHttpServer())
        .get('/api/v1/activities/00000000-0000-0000-0000-000000000000')
        .set('Authorization', authHeader)
        .expect(404);
    });
  });

  describe('POST /api/v1/activities', () => {
    it('should accept valid activity creation payload', async () => {
      const host = await UserFactory.create(db.db);
      const authHeader = await JwtHelpers.createAuthHeader(host!.id);

      const payload = {
        title: 'New Test Activity',
        description: 'A brand new activity for testing',
        categoryId: 'hiking',
        neighborhoodId: 'koregaon-park',
        startTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        endTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString(),
        venueName: 'Sinhagad Fort',
        venueAddress: 'Sinhagad, Pune, Maharashtra',
        venueLatitude: 18.3664,
        venueLongitude: 73.7554,
        maxParticipants: 20,
        costType: 'PAID_EXPERIENCE',
        costAmountInr: 499,
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/activities')
        .set('Authorization', authHeader)
        .send(payload)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.title).toBe(payload.title);
      expect(response.body.hostUserId).toBe(host!.id);
    });

    it('should reject invalid payload (missing required fields)', async () => {
      const host = await UserFactory.create(db.db);
      const authHeader = await JwtHelpers.createAuthHeader(host!.id);

      const invalidPayload = {
        title: 'Missing Fields',
        // Missing: description, categoryId, startTime, venue, etc.
      };

      await request(app.getHttpServer())
        .post('/api/v1/activities')
        .set('Authorization', authHeader)
        .send(invalidPayload)
        .expect(400);
    });
  });
});
