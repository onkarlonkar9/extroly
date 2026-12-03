import { randomUUID } from 'node:crypto';
import type { ApiErrorResponse, ApiSuccessResponse, AuthSessionResponse } from '@extroly/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { sql } from 'drizzle-orm';
import type { Redis } from 'ioredis';
import type { Pool } from 'pg';
import request from 'supertest';
import { DatabaseService } from '../../src/infrastructure/database/database.service';
import { seedDatabase, seedIds } from '../../src/infrastructure/database/seeds/seed';
import { SEED_PASSWORD } from '../../src/infrastructure/database/seeds/pune-seed-data';
import { EMAIL_SENDER } from '../../src/modules/auth/email/email-sender';
import { activityFeedCtes } from '../../src/modules/discovery/activity-query';
import { createLogCapture, createTestApp } from '../support/create-test-app';
import { buildTestEnv } from '../support/test-env';
import { EmailCapture } from '../integration/support/email-capture';
import {
  clearTestRedisKeys,
  freshMigratedDatabase,
  rawTestRedis,
} from '../integration/support/integration-db';

jest.setTimeout(90_000);

interface ExplainPlanNode {
  'Node Type'?: string;
  'Index Name'?: string;
  'Relation Name'?: string;
  'Actual Total Time'?: number;
  'Actual Loops'?: number;
  'Actual Rows'?: number;
  Plans?: ExplainPlanNode[];
}

interface ExplainJsonRow extends Record<string, unknown> {
  'QUERY PLAN': Array<{
    Plan: ExplainPlanNode;
    'Execution Time': number;
  }>;
}

function collectPlanNodes(
  node: ExplainPlanNode,
  acc: Array<{
    type: string;
    rel?: string;
    index?: string;
    ms?: number;
    loops?: number;
    rows?: number;
  }> = [],
) {
  acc.push({
    type: node['Node Type'] ?? 'Unknown',
    ...(node['Relation Name'] ? { rel: node['Relation Name'] } : {}),
    ...(node['Index Name'] ? { index: node['Index Name'] } : {}),
    ...(node['Actual Total Time'] !== undefined ? { ms: node['Actual Total Time'] } : {}),
    ...(node['Actual Loops'] !== undefined ? { loops: node['Actual Loops'] } : {}),
    ...(node['Actual Rows'] !== undefined ? { rows: node['Actual Rows'] } : {}),
  });
  for (const child of node.Plans ?? []) {
    collectPlanNodes(child, acc);
  }
  return acc;
}

function envelopeData<T>(res: request.Response): T {
  return (res.body as ApiSuccessResponse<T>).data;
}

function envelopeError(res: request.Response) {
  return (res.body as ApiErrorResponse).error;
}

describe('TASK-044 1000-row PostGIS EXPLAIN ANALYZE, 10-writer concurrency & PII audit', () => {
  const emails = new EmailCapture();
  const logs = createLogCapture();
  let pool: Pool;
  let redis: Redis;
  let app: NestExpressApplication;
  let database: DatabaseService;

  beforeAll(async () => {
    ({ pool } = await freshMigratedDatabase());
    await seedDatabase(pool, { nodeEnv: 'test' });
    redis = rawTestRedis();
    await redis.connect();
    await clearTestRedisKeys(redis);

    app = await createTestApp({
      env: buildTestEnv({ LOG_LEVEL: 'info' }),
      logCapture: logs,
      overrides: [{ token: EMAIL_SENDER, value: emails }],
    });
    database = app.get(DatabaseService);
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

  const api = () => request(app.getHttpServer());

  async function registerVerifiedUser(index: number): Promise<{ token: string; userId: string }> {
    // Reset rate-limit/OTP window cleanly BEFORE each automated test registration.
    await clearTestRedisKeys(redis);
    const email = `racer-${index}-${randomUUID().slice(0, 6)}@example.in`;
    const banerId = seedIds.neighborhood('baner');
    await api()
      .post('/api/v1/auth/register')
      .send({
        fullName: `Race User ${index}`,
        email,
        password: 'RaceUser!26',
        dob: '1996-05-10',
        neighborhoodId: banerId,
        acceptedTerms: true,
      })
      .expect(201);
    const otp = emails.lastCode(email, 'VERIFY_EMAIL');
    const verified = envelopeData<AuthSessionResponse>(
      await api()
        .post('/api/v1/auth/verify-otp')
        .send({ email, otp, platform: 'ANDROID' })
        .expect(200),
    );
    return { token: verified.accessToken, userId: verified.user.id };
  }

  async function loginAs(email: string): Promise<AuthSessionResponse> {
    const res = await api()
      .post('/api/v1/auth/login')
      .send({ email, password: SEED_PASSWORD, platform: 'ANDROID' })
      .expect(200);
    return envelopeData<AuthSessionResponse>(res);
  }

  it('enforces 10-writer concurrent join race over last 2 seats with strict DB spot invariant', async () => {
    const host = await loginAs('aarav.mehta@extroly.local');
    const racers: Array<{ token: string; userId: string }> = [];
    for (let idx = 1; idx <= 10; idx += 1) {
      racers.push(await registerVerifiedUser(idx));
    }

    const startTime = new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString();
    const endTime = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString();
    const createRes = await api()
      .post('/api/v1/activities')
      .set('Authorization', `Bearer ${host.accessToken}`)
      .send({
        status: 'PUBLISHED',
        title: 'Race Stress Coffee Meetup',
        categoryId: seedIds.category('cafes'),
        description: 'Testing ten parallel participants competing for two open seats.',
        joinRule: 'OPEN',
        startTime,
        endTime,
        neighborhoodId: seedIds.neighborhood('baner'),
        venueName: 'Baner Brew Bar',
        venueAddress: 'Baner Road, Pune',
        lat: 18.559,
        lng: 73.7868,
        isPublicVenueConfirmed: true,
        maxParticipants: 3, // Host takes 1, 2 seats remain.
      })
      .expect(201);
    const { id: activityId } = envelopeData<{ id: string }>(createRes);

    const joinResponses = await Promise.all(
      racers.map((racer) =>
        api()
          .post(`/api/v1/activities/${activityId}/join`)
          .set('Authorization', `Bearer ${racer.token}`)
          .send({}),
      ),
    );

    const succeeded = joinResponses.filter((r) => r.status === 201);
    const fullRejected = joinResponses.filter(
      (r) => r.status === 409 && envelopeError(r).code === 'ACTIVITY_FULL',
    );
    expect(succeeded).toHaveLength(2);
    expect(fullRejected).toHaveLength(8);

    const dbState = await pool.query<{
      joined_count: number;
      max_participants: number;
      status: string;
      confirmed_count: number;
    }>(
      `SELECT
         a.joined_count,
         a.max_participants,
         a.status,
         (
           SELECT COUNT(*)::int FROM activity_participants p
           WHERE p.activity_id = a.id AND p.status = 'CONFIRMED'
         ) AS confirmed_count
       FROM activities a
       WHERE a.id = $1`,
      [activityId],
    );
    expect(dbState.rows[0]).toEqual({
      joined_count: 3,
      max_participants: 3,
      status: 'FULL',
      confirmed_count: 3,
    });
  });

  it('keeps strict spot invariant under concurrent host approval vs confirmed participant leave', async () => {
    const host = await loginAs('priya.deshmukh@extroly.local');
    const participant = await loginAs('rohan.patil@extroly.local');
    const applicant = await registerVerifiedUser(99);

    const startTime = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
    const endTime = new Date(Date.now() + 10 * 60 * 60 * 1000).toISOString();
    const createRes = await api()
      .post('/api/v1/activities')
      .set('Authorization', `Bearer ${host.accessToken}`)
      .send({
        status: 'PUBLISHED',
        title: 'Concurrent Approve Leave Check',
        categoryId: seedIds.category('creative'),
        description: 'Verifying serialized row lock ordering across approve and leave requests.',
        joinRule: 'OPEN',
        startTime,
        endTime,
        neighborhoodId: seedIds.neighborhood('shivajinagar'),
        venueName: 'FC Road Art Courtyard',
        venueAddress: 'Fergusson College Road, Pune',
        lat: 18.5245,
        lng: 73.8415,
        isPublicVenueConfirmed: true,
        maxParticipants: 2,
      })
      .expect(201);
    const { id: activityId } = envelopeData<{ id: string }>(createRes);

    // Participant joins filling slot 2/2, while applicant holds a direct DB pending request
    await api()
      .post(`/api/v1/activities/${activityId}/join`)
      .set('Authorization', `Bearer ${participant.accessToken}`)
      .send({})
      .expect(201);

    const requestRow = await pool.query<{ id: string }>(
      `INSERT INTO activity_join_requests (activity_id, requester_user_id, status)
       VALUES ($1, $2, 'PENDING') RETURNING id`,
      [activityId, applicant.userId],
    );
    const requestId = requestRow.rows[0]?.id as string;

    const [leaveRes, approveRes] = await Promise.all([
      api()
        .delete(`/api/v1/activities/${activityId}/leave`)
        .set('Authorization', `Bearer ${participant.accessToken}`)
        .send({}),
      api()
        .post(`/api/v1/activities/${activityId}/requests/${requestId}/approve`)
        .set('Authorization', `Bearer ${host.accessToken}`),
    ]);
    expect(leaveRes.status).toBe(200);
    expect([200, 409]).toContain(approveRes.status);

    const dbState = await pool.query<{
      joined_count: number;
      max_participants: number;
      status: string;
      confirmed_count: number;
    }>(
      `SELECT
         a.joined_count,
         a.max_participants,
         a.status,
         (
           SELECT COUNT(*)::int FROM activity_participants p
           WHERE p.activity_id = a.id AND p.status = 'CONFIRMED'
         ) AS confirmed_count
       FROM activities a
       WHERE a.id = $1`,
      [activityId],
    );
    const row = dbState.rows[0];
    expect(row?.joined_count).toBe(row?.confirmed_count);
    expect(row?.joined_count).toBeLessThanOrEqual(row?.max_participants ?? 0);
    expect(row?.status).toBe(row?.joined_count === row?.max_participants ? 'FULL' : 'PUBLISHED');
  });

  it('audits 1,000-row Pune spatial EXPLAIN (ANALYZE, BUFFERS) plans (<= 50ms & GiST index scan)', async () => {
    const aaravId = seedIds.user('aarav');
    const banerId = seedIds.neighborhood('baner');
    const cafesId = seedIds.category('cafes');

    // Bulk-generate 1,000 realistic synthetic Pune activities across neighborhoods & categories
    await pool.query(
      `INSERT INTO activities (
         host_user_id, category_id, neighborhood_id, title, description,
         join_rule, skill_level, cost_type, start_time, end_time,
         venue_name, venue_address, venue_location, is_public_venue_confirmed,
         max_participants, joined_count, status
       )
       SELECT
         u.id,
         c.id,
         n.id,
         'Pune Stress Meetup #' || g.i,
         'Public community meetup stress test activity in Pune locality #' || g.i,
         'OPEN',
         'ALL_LEVELS',
         'FREE',
         NOW() + ((g.i % 120) + 1) * INTERVAL '1 hour',
         NOW() + ((g.i % 120) + 3) * INTERVAL '1 hour',
         'Public Cafe Venue #' || g.i,
         'Main Street, Pune 4110' || LPAD(((g.i % 45) + 10)::text, 2, '0'),
         ST_SetSRID(
           ST_MakePoint(
             ST_X(n.centroid::geometry) + ((g.i % 11) - 5) * 0.0025,
             ST_Y(n.centroid::geometry) + (((g.i / 11)::int % 11) - 5) * 0.0025
           ),
           4326
         )::geography,
         TRUE,
         8,
         2,
         'PUBLISHED'
       FROM generate_series(1, 1000) AS g(i)
       CROSS JOIN LATERAL (
         SELECT id, centroid FROM neighborhoods
         WHERE city_code = 'pune'
         ORDER BY id
         OFFSET (g.i % 12) LIMIT 1
       ) AS n
       CROSS JOIN LATERAL (
         SELECT id FROM activity_categories
         ORDER BY id
         OFFSET (g.i % 8) LIMIT 1
       ) AS c
       CROSS JOIN LATERAL (
         SELECT id FROM users
         WHERE status = 'ACTIVE'
         ORDER BY id
         OFFSET (g.i % 8) LIMIT 1
       ) AS u`,
    );
    await pool.query('ANALYZE');

    const mapViewportCtes = activityFeedCtes(aaravId, {
      viewport: { west: 73.77, south: 18.54, east: 73.82, north: 18.58 },
    });
    const nearbyCtes = activityFeedCtes(aaravId, {
      neighborhoodId: banerId,
      withinProfileRadius: true,
    });
    const exploreCtes = activityFeedCtes(aaravId, {
      neighborhoodId: banerId,
      radiusKm: 10,
    });

    const queries = [
      {
        name: 'Map Viewport ST_MakeEnvelope',
        query: sql`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${mapViewportCtes}
          SELECT scored.id, scored.title, scored."venueLat", scored."venueLng"
          FROM scored
          ORDER BY scored."startTime" ASC, scored.id ASC
          LIMIT 200`,
      },
      {
        name: 'Home Nearby Spatial (ST_DWithin)',
        query: sql`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${nearbyCtes}
          SELECT scored.* FROM scored
          WHERE scored."withinProfileRadius" = TRUE
          ORDER BY scored."distanceMeters" ASC, scored."startTime" ASC, scored.id ASC
          LIMIT 10`,
      },
      {
        name: 'Explore Multi-Filter + Keyword',
        query: sql`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${exploreCtes}
          SELECT scored.* FROM scored
          WHERE scored."categoryId" = ${cafesId}::uuid
            AND scored.title ILIKE '%Cafe%'
          ORDER BY scored."recommendationScore" DESC, scored."startTime" ASC, scored.id ASC
          LIMIT 21`,
      },
      {
        name: 'Participant Roster',
        query: sql`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
          SELECT p.user_id, p.role, p.joined_at
          FROM activity_participants p
          JOIN user_profiles pr ON pr.user_id = p.user_id
          WHERE p.activity_id = ${seedIds.activity('board-game-night-baner')}::uuid
            AND p.status = 'CONFIRMED'
          ORDER BY p.joined_at ASC`,
      },
      {
        name: 'Inbox Conversations',
        query: sql`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
          SELECT c.id, c.type, c.status, cm.unread_count, c.last_message_at
          FROM conversation_members cm
          JOIN conversations c ON c.id = cm.conversation_id
          WHERE cm.user_id = ${aaravId}::uuid
            AND cm.membership_status = 'ACTIVE'
          ORDER BY c.last_message_at DESC NULLS LAST, c.id DESC
          LIMIT 21`,
      },
    ];

    const timingsMs: Record<string, number> = {};
    for (const q of queries) {
      // Warm once, then capture 5 execution timings for P95
      await database.db.execute<ExplainJsonRow>(q.query);
      const runs: number[] = [];
      let nodes: ReturnType<typeof collectPlanNodes> = [];
      for (let i = 0; i < 20; i += 1) {
        const res = await database.db.execute<ExplainJsonRow>(q.query);
        const plan = res.rows[0]?.['QUERY PLAN']?.[0];
        expect(plan).toBeDefined();
        runs.push(plan?.['Execution Time'] ?? 0);
        if (i === 19 && plan) {
          nodes = collectPlanNodes(plan.Plan);
        }
      }
      runs.sort((a, b) => a - b);
      const p95 = runs[Math.ceil(runs.length * 0.95) - 1] ?? 0;
      timingsMs[q.name] = p95;
      if (p95 > 50) {
        throw new Error(
          `Query "${q.name}" P95=${p95}ms (>50ms); samples=${runs.join(',')}; nodes=${JSON.stringify(nodes)}`,
        );
      }
      expect(p95).toBeLessThanOrEqual(50);

      if (q.name === 'Map Viewport ST_MakeEnvelope') {
        expect(nodes.some((n) => n.index === 'idx_activities_venue_geom_gist')).toBe(true);
      }
      if (q.name === 'Home Nearby Spatial (ST_DWithin)') {
        expect(
          nodes.some(
            (n) =>
              n.index === 'idx_activities_venue_gist' || n.index === 'idx_activities_discovery',
          ),
        ).toBe(true);
      }
    }

    expect(Object.keys(timingsMs)).toHaveLength(5);
  });

  it('audits captured Pino JSON logs across live auth, GPS resolution, profile & report endpoints for zero PII leakage', async () => {
    logs.lines.length = 0;

    const secretEmail = 'pii.audit.sentinel@example.in';
    const secretPass = 'Sent!nelP@ss2026';
    const secretDob = '1997-08-19';
    const secretLat = 18.559432;
    const secretLng = 73.786543;
    const banerId = seedIds.neighborhood('baner');

    // <18 registration + 18+ registration + verify + GPS resolve + home query + profile patch + report
    await api()
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Minor Sentinel',
        email: 'minor.sentinel@example.in',
        password: secretPass,
        dob: new Date(Date.now() - 16 * 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        neighborhoodId: banerId,
        acceptedTerms: true,
      })
      .expect(422);

    await api()
      .post('/api/v1/auth/register')
      .send({
        fullName: 'PII Sentinel User',
        email: secretEmail,
        password: secretPass,
        dob: secretDob,
        neighborhoodId: banerId,
        acceptedTerms: true,
      })
      .expect(201);

    const secretOtp = emails.lastCode(secretEmail, 'VERIFY_EMAIL');
    const verifiedRes = await api()
      .post('/api/v1/auth/verify-otp')
      .send({ email: secretEmail, otp: secretOtp, platform: 'ANDROID' })
      .expect(200);
    const session = envelopeData<AuthSessionResponse>(verifiedRes);

    await api()
      .post('/api/v1/locations/resolve-neighborhood')
      .set('Authorization', `Bearer ${session.accessToken}`)
      .send({ lat: secretLat, lng: secretLng })
      .expect(200);

    await api()
      .get(`/api/v1/discovery/home?lat=${secretLat}&lng=${secretLng}`)
      .set('Authorization', `Bearer ${session.accessToken}`)
      .expect(200);

    await api()
      .patch('/api/v1/profiles/me')
      .set('Authorization', `Bearer ${session.accessToken}`)
      .send({ bio: 'Updated safe bio text for PII audit.' })
      .expect(200);

    await api()
      .post('/api/v1/safety/reports')
      .set('Authorization', `Bearer ${session.accessToken}`)
      .send({
        targetType: 'USER',
        targetId: seedIds.user('kabir'),
        reason: 'HARASSMENT_FLIRTING',
        details: 'Sentinel report detail.',
      })
      .expect(201);

    await new Promise((resolve) => setImmediate(resolve));
    const logStream = logs.text();
    expect(logStream.length).toBeGreaterThan(0);

    const forbiddenSecrets = [
      secretEmail,
      'minor.sentinel@example.in',
      secretPass,
      secretDob,
      secretOtp,
      String(secretLat),
      String(secretLng),
      session.accessToken,
      session.refreshToken,
    ];
    for (const secret of forbiddenSecrets) {
      expect(logStream).not.toContain(secret);
    }
  });
});
