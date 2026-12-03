import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  AuthSessionResponse,
  RegisterResponse,
} from '@extroly/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Redis } from 'ioredis';
import type { Pool } from 'pg';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { APP_CONFIG } from '../../src/config/app-config.module';
import type { AppConfig } from '../../src/config/env.config';
import { seedDatabase, seedIds } from '../../src/infrastructure/database/seeds/seed';
import { SEED_PASSWORD } from '../../src/infrastructure/database/seeds/pune-seed-data';
import { RedisService } from '../../src/infrastructure/redis/redis.service';
import { EMAIL_SENDER } from '../../src/modules/auth/email/email-sender';
import { RedisIoAdapter } from '../../src/modules/messaging/adapters/redis-io.adapter';
import { createTestApp } from '../support/create-test-app';
import { buildTestEnv } from '../support/test-env';
import { EmailCapture } from '../integration/support/email-capture';
import {
  clearTestRedisKeys,
  freshMigratedDatabase,
  rawTestRedis,
} from '../integration/support/integration-db';
import { Controller, Get } from '@nestjs/common';
import { Public } from '../../src/common/decorators/public.decorator';

jest.setTimeout(90_000);

@Public()
@Controller('__qa-probe')
class ProductionCrashController {
  @Get('crash')
  crash(): never {
    throw new Error('relation "users" does not exist SQLSTATE 42P01');
  }
}

function envelopeData<T>(res: request.Response): T {
  const body = res.body as ApiSuccessResponse<T>;
  expect(body.success).toBe(true);
  expect(typeof body.meta?.requestId).toBe('string');
  expect(res.headers['x-request-id']).toBe(body.meta?.requestId);
  return body.data;
}

function envelopePage<T>(res: request.Response): {
  items: T[];
  cursor: string | null;
  hasMore: boolean;
} {
  const items = envelopeData<T[]>(res);
  const meta = (res.body as ApiSuccessResponse<T[]>).meta;
  expect(Array.isArray(items)).toBe(true);
  return {
    items,
    cursor: (meta.cursor ?? null) as string | null,
    hasMore: Boolean(meta.hasMore),
  };
}

function envelopeError(res: request.Response) {
  const body = res.body as ApiErrorResponse;
  expect(body.success).toBe(false);
  expect(typeof body.error.requestId).toBe('string');
  expect(typeof body.error.timestamp).toBe('string');
  return body.error;
}

function futureIso(hoursFromNow: number): string {
  return new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();
}

describe('TASK-044 full backend regression across all REST & Socket.IO modules (e2e)', () => {
  const emails = new EmailCapture();
  let pool: Pool;
  let redis: Redis;
  let app: NestExpressApplication;
  let baseUrl: string;
  let sockets: Socket[] = [];

  beforeAll(async () => {
    ({ pool } = await freshMigratedDatabase());
    await seedDatabase(pool, { nodeEnv: 'test' });
    redis = rawTestRedis();
    await redis.connect();
    await clearTestRedisKeys(redis);

    app = await createTestApp({
      env: buildTestEnv(),
      overrides: [{ token: EMAIL_SENDER, value: emails }],
    });
    const socketAdapter = new RedisIoAdapter(
      app,
      app.get(RedisService).client,
      app.get<AppConfig>(APP_CONFIG),
    );
    await socketAdapter.connectToRedis();
    app.useWebSocketAdapter(socketAdapter);
    await app.listen(0);
    const address = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  beforeEach(async () => {
    await clearTestRedisKeys(redis);
  });

  afterEach(() => {
    for (const socket of sockets) {
      socket.disconnect();
    }
    sockets = [];
  });

  afterAll(async () => {
    await app?.close();
    await clearTestRedisKeys(redis);
    redis.disconnect();
    await pool.end();
  });

  const api = () => request(app.getHttpServer());

  async function loginAs(email: string, password = SEED_PASSWORD): Promise<AuthSessionResponse> {
    const res = await api()
      .post('/api/v1/auth/login')
      .send({ email, password, platform: 'ANDROID' })
      .expect(200);
    return envelopeData<AuthSessionResponse>(res);
  }

  function authGet(path: string, token: string) {
    return api().get(`/api/v1${path}`).set('Authorization', `Bearer ${token}`);
  }

  function authPost(path: string, token: string, body?: object) {
    const req = api().post(`/api/v1${path}`).set('Authorization', `Bearer ${token}`);
    return body ? req.send(body) : req;
  }

  function authPatch(path: string, token: string, body: object) {
    return api().patch(`/api/v1${path}`).set('Authorization', `Bearer ${token}`).send(body);
  }

  function authPut(path: string, token: string, body: object) {
    return api().put(`/api/v1${path}`).set('Authorization', `Bearer ${token}`).send(body);
  }

  function authDelete(path: string, token: string, body?: object) {
    const req = api().delete(`/api/v1${path}`).set('Authorization', `Bearer ${token}`);
    return body ? req.send(body) : req;
  }

  it('enforces auth contracts, 18+ age gate, OTP verification, onboarding completion, and unknown field rejection', async () => {
    const banerId = seedIds.neighborhood('baner');

    const under18 = await api()
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Minor Tester',
        email: 'minor.qa@example.in',
        password: 'Password123!',
        dob: new Date(Date.now() - 16 * 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        neighborhoodId: banerId,
        acceptedTerms: true,
      })
      .expect(422);
    expect(envelopeError(under18).code).toBe('AGE_UNDER_18');

    const qaEmail = 'qa.onboard@example.in';
    const registeredRes = await api()
      .post('/api/v1/auth/register')
      .send({
        fullName: 'QA Member',
        email: qaEmail,
        password: 'Password123!',
        dob: '1998-06-15',
        neighborhoodId: banerId,
        acceptedTerms: true,
      })
      .expect(201);
    const registered = envelopeData<RegisterResponse>(registeredRes);
    expect(registered.verificationRequired).toBe(true);

    const otp = emails.lastCode(qaEmail, 'VERIFY_EMAIL');
    const verifiedRes = await api()
      .post('/api/v1/auth/verify-otp')
      .send({ email: qaEmail, otp, platform: 'ANDROID' })
      .expect(200);
    const verified = envelopeData<AuthSessionResponse>(verifiedRes);
    expect(verified.nextRoute).toBe('/(onboarding)/about-you');

    const unknownField = await authPatch('/profiles/me', verified.accessToken, {
      displayName: 'QA Updated',
      injectedAdminFlag: true,
    }).expect(400);
    const unknownErr = envelopeError(unknownField);
    expect(unknownErr.code).toBe('VALIDATION_ERROR');
    expect(unknownErr.details.length).toBeGreaterThan(0);

    await authPatch('/profiles/me', verified.accessToken, {
      displayName: '<b>QA Member</b>',
      bio: 'Coffee and weekend badminton in Pune.',
      discoveryRadiusKm: 10,
    }).expect(200);

    const interestsRes = await authGet('/interests', verified.accessToken).expect(200);
    const interests = envelopeData<Array<{ id: string }>>(interestsRes);
    expect(interests.length).toBeGreaterThanOrEqual(3);

    await authPut('/profiles/me/interests', verified.accessToken, {
      interestIds: interests.slice(0, 3).map((i) => i.id),
    }).expect(200);

    await authPost('/profiles/me/complete', verified.accessToken).expect(200);

    const meRes = await authGet('/auth/me', verified.accessToken).expect(200);
    const me = envelopeData<{ onboardingCompleted: boolean; displayName: string }>(meRes);
    expect(me.onboardingCompleted).toBe(true);
    expect(me.displayName).toBe('QA Member');
  });

  it('verifies locations, discovery home/explore pagination, map bbox privacy, and idempotent saved bookmarks', async () => {
    const aarav = await loginAs('aarav.mehta@extroly.local');

    const nbRes = await api().get('/api/v1/locations/neighborhoods?city=pune').expect(200);
    const neighborhoods = envelopeData<Array<{ id: string; slug: string }>>(nbRes);
    expect(neighborhoods).toHaveLength(12);

    const resolvedRes = await authPost('/locations/resolve-neighborhood', aarav.accessToken, {
      lat: 18.559,
      lng: 73.7868,
    }).expect(200);
    const resolved = envelopeData<{ neighborhood: { name: string } }>(resolvedRes);
    expect(resolved.neighborhood.name).toBe('Baner');

    const homeRes = await authGet('/discovery/home', aarav.accessToken).expect(200);
    const home = envelopeData<{
      categories: unknown[];
      recommendedPlans: Array<{ id: string }>;
      seedCommunities: unknown[];
    }>(homeRes);
    expect(home.categories.length).toBe(8);
    expect(home.seedCommunities.length).toBeGreaterThan(0);

    const explore1 = await authGet('/discovery/explore?limit=3', aarav.accessToken).expect(200);
    const page1 = envelopePage<{ id: string; title: string }>(explore1);
    expect(page1.items.length).toBe(3);
    expect(page1.hasMore).toBe(true);
    expect(page1.cursor).toBeTruthy();

    const explore2 = await authGet(
      `/discovery/explore?limit=3&cursor=${encodeURIComponent(page1.cursor as string)}`,
      aarav.accessToken,
    ).expect(200);
    const page2 = envelopePage<{ id: string }>(explore2);
    const page1Ids = new Set(page1.items.map((item) => item.id));
    expect(page2.items.some((item) => page1Ids.has(item.id))).toBe(false);

    const badBbox = await authGet(
      '/discovery/map?north=19.2&south=18.9&east=73.0&west=72.8&zoom=12',
      aarav.accessToken,
    ).expect(400);
    expect(envelopeError(badBbox).code).toBe('BBOX_INVALID');

    const mapRes = await authGet(
      '/discovery/map?north=18.65&south=18.45&east=73.96&west=73.73&zoom=14',
      aarav.accessToken,
    ).expect(200);
    const mapData = envelopeData<{ mode: string; items: Array<{ activityId?: string }> }>(mapRes);
    expect(mapData.mode).toBe('PINS');
    expect(mapData.items.length).toBeGreaterThan(0);

    const targetActivityId = page1.items[0]?.id as string;
    const previewRes = await authGet(
      `/discovery/map/${targetActivityId}/preview`,
      aarav.accessToken,
    ).expect(200);
    const preview = envelopeData<Record<string, unknown>>(previewRes);
    expect(preview.meetingPointInstructions).toBeUndefined();
    expect(preview.exactVenueLat).toBeUndefined();

    await authPost(`/saved/${targetActivityId}`, aarav.accessToken).expect(200);
    await authPost(`/saved/${targetActivityId}`, aarav.accessToken).expect(200);
    const savedListRes = await authGet('/saved', aarav.accessToken).expect(200);
    const savedList = envelopePage<{ id: string }>(savedListRes);
    expect(savedList.items.some((item) => item.id === targetActivityId)).toBe(true);

    await authDelete(`/saved/${targetActivityId}`, aarav.accessToken).expect(200);
  });

  it('verifies activity lifecycle, residential guard, gate masking/unlock, feedback, WS chat, connections, communities & notifications', async () => {
    const aarav = await loginAs('aarav.mehta@extroly.local');
    const priya = await loginAs('priya.deshmukh@extroly.local');
    const vikram = await loginAs('vikram.more@extroly.local');

    const banerId = seedIds.neighborhood('baner');
    const cafesId = seedIds.category('cafes');

    // Unknown property rejection + residential keyword rejection
    const extraField = await authPost('/activities', aarav.accessToken, {
      title: 'Morning Coffee Hangout',
      categoryId: cafesId,
      description: 'Let us grab filter coffee and talk books at a public cafe.',
      joinRule: 'APPROVAL_REQUIRED',
      startTime: futureIso(4),
      endTime: futureIso(6),
      neighborhoodId: banerId,
      venueName: 'Third Wave Coffee',
      venueAddress: 'Baner Road, Pune',
      lat: 18.559,
      lng: 73.7868,
      isPublicVenueConfirmed: true,
      maxParticipants: 3,
      unexpectedProp: 'hack',
    }).expect(400);
    expect(envelopeError(extraField).code).toBe('VALIDATION_ERROR');

    const residentialRes = await authPost('/activities', aarav.accessToken, {
      title: 'Private Coffee Chat',
      categoryId: cafesId,
      description: 'Let us meet up in the evening for coffee and conversation.',
      joinRule: 'OPEN',
      startTime: futureIso(4),
      endTime: futureIso(6),
      neighborhoodId: banerId,
      venueName: 'Flat No 402 Lotus Heights',
      venueAddress: 'Baner Road, Pune',
      lat: 18.559,
      lng: 73.7868,
      isPublicVenueConfirmed: true,
      maxParticipants: 4,
    }).expect(422);
    expect(envelopeError(residentialRes).code).toBe('RESIDENTIAL_VENUE_DETECTED');

    // Host creates approval-required activity
    const createRes = await authPost('/activities', aarav.accessToken, {
      status: 'PUBLISHED',
      title: 'Baner Specialty Coffee Roundtable',
      categoryId: cafesId,
      description: 'Small table coffee tasting and friendly introductions at a public cafe.',
      joinRule: 'APPROVAL_REQUIRED',
      startTime: futureIso(4),
      endTime: futureIso(6),
      neighborhoodId: banerId,
      venueName: 'Third Wave Coffee Baner',
      venueAddress: 'Baner High Street, Pune 411045',
      lat: 18.559,
      lng: 73.7868,
      meetingPointInstructions: 'Outdoor table near the mural.',
      isPublicVenueConfirmed: true,
      maxParticipants: 3,
    }).expect(201);
    const created = envelopeData<{ id: string; conversationId: string }>(createRes);

    // Non-participant sees masked gate & hidden conversationId
    const maskedDetail = envelopeData<{
      viewerStatus: string;
      meetingPointInstructions: string | null;
      conversationId: string | null;
    }>(await authGet(`/activities/${created.id}`, priya.accessToken).expect(200));
    expect(maskedDetail.viewerStatus).toBe('NONE');
    expect(maskedDetail.meetingPointInstructions).toBeNull();
    expect(maskedDetail.conversationId).toBeNull();

    // Priya requests -> Aarav approves -> Gate & Chat unlock
    const reqJoin = envelopeData<{ outcome: string }>(
      await authPost(`/activities/${created.id}/join`, priya.accessToken, {
        introNote: 'Excited to try pour-over coffee!',
      }).expect(201),
    );
    expect(reqJoin.outcome).toBe('REQUEST_PENDING');

    const roster = envelopeData<{ pendingRequests: Array<{ requestId: string; userId: string }> }>(
      await authGet(`/activities/${created.id}/participants`, aarav.accessToken).expect(200),
    );
    const priyaReq = roster.pendingRequests.find((r) => r.userId === priya.user.id);
    expect(priyaReq).toBeDefined();

    await authPost(
      `/activities/${created.id}/requests/${priyaReq?.requestId as string}/approve`,
      aarav.accessToken,
    ).expect(200);

    const unlockedDetail = envelopeData<{
      viewerStatus: string;
      meetingPointInstructions: string | null;
      conversationId: string | null;
      joinedCount: number;
    }>(await authGet(`/activities/${created.id}`, priya.accessToken).expect(200));
    expect(unlockedDetail.viewerStatus).toBe('JOINED');
    expect(unlockedDetail.joinedCount).toBe(2);
    expect(unlockedDetail.meetingPointInstructions).toBe('Outdoor table near the mural.');
    expect(unlockedDetail.conversationId).toBe(created.conversationId);

    // Feedback on seeded completed activity where Vikram participated without feedback yet
    const sinhagadId = seedIds.activity('sinhagad-sunrise-trek');
    await authPost(`/activities/${sinhagadId}/feedback`, vikram.accessToken, {
      didHappen: 'YES',
      matchedDescription: 'YES',
      groupWelcoming: 'YES',
      privateComment: 'Punctual group and clear start point.',
    }).expect(200);
    const dupFeedback = await authPost(`/activities/${sinhagadId}/feedback`, vikram.accessToken, {
      didHappen: 'YES',
    }).expect(409);
    expect(envelopeError(dupFeedback).code).toBe('ALREADY_SUBMITTED');

    // Socket.IO realtime chat across two authenticated clients + idempotent clientMessageId
    const aaravSocket = io(`${baseUrl}/realtime`, {
      auth: { token: aarav.accessToken },
      transports: ['websocket'],
    });
    const priyaSocket = io(`${baseUrl}/realtime`, {
      auth: { token: priya.accessToken },
      transports: ['websocket'],
    });
    sockets.push(aaravSocket, priyaSocket);

    await Promise.all([
      new Promise<void>((resolve, reject) => {
        aaravSocket.once('connect', () => resolve());
        aaravSocket.once('connect_error', reject);
      }),
      new Promise<void>((resolve, reject) => {
        priyaSocket.once('connect', () => resolve());
        priyaSocket.once('connect_error', reject);
      }),
    ]);

    await Promise.all([
      new Promise<void>((resolve) => {
        aaravSocket.once('conversation:join:ack', () => resolve());
        aaravSocket.emit('conversation:join', { conversationId: created.conversationId });
      }),
      new Promise<void>((resolve) => {
        priyaSocket.once('conversation:join:ack', () => resolve());
        priyaSocket.emit('conversation:join', { conversationId: created.conversationId });
      }),
    ]);

    const clientMessageId = randomUUID();
    const receivedPromise = new Promise<{ id: string; body: string }>((resolve) => {
      priyaSocket.once('message:new', resolve);
    });
    const ackPromise = new Promise<{ messageId: string; status: string }>((resolve) => {
      aaravSocket.once('message:ack', resolve);
    });
    aaravSocket.emit('message:send', {
      conversationId: created.conversationId,
      body: '<b>Hey Priya</b> see you outside the cafe!',
      clientMessageId,
    });
    const [ack, delivered] = await Promise.all([ackPromise, receivedPromise]);
    expect(ack.status).toBe('SENT');
    expect(delivered.id).toBe(ack.messageId);
    expect(delivered.body).toBe('Hey Priya see you outside the cafe!');

    const idempotentAck = await new Promise<{ idempotent: boolean; messageId: string }>(
      (resolve) => {
        aaravSocket.once('message:ack', resolve);
        aaravSocket.emit('message:send', {
          conversationId: created.conversationId,
          body: '<b>Hey Priya</b> see you outside the cafe!',
          clientMessageId,
        });
      },
    );
    expect(idempotentAck.idempotent).toBe(true);
    expect(idempotentAck.messageId).toBe(ack.messageId);

    const history = envelopePage<{ id: string; body: string | null }>(
      await authGet(`/conversations/${created.conversationId}/messages`, priya.accessToken).expect(
        200,
      ),
    );
    expect(history.items.filter((m) => m.id === ack.messageId)).toHaveLength(1);

    // Connections & Direct Chat
    const connReq = envelopeData<{ requestId: string }>(
      await authPost('/connections/requests', priya.accessToken, {
        recipientUserId: aarav.user.id,
        sourceActivityId: created.id,
        introNote: 'Great meetup plan!',
      }).expect(201),
    );
    await authPost(`/connections/requests/${connReq.requestId}/accept`, aarav.accessToken).expect(
      200,
    );
    const conns = envelopePage<{ userId: string }>(
      await authGet('/connections', priya.accessToken).expect(200),
    );
    expect(conns.items.some((c) => c.userId === aarav.user.id)).toBe(true);

    const directChat = envelopeData<{ conversationId: string }>(
      await authPost('/conversations/direct', priya.accessToken, {
        targetUserId: aarav.user.id,
      }).expect(201),
    );
    expect(directChat.conversationId).toBeTruthy();

    // Communities & Notifications
    const commList = envelopePage<{ id: string }>(
      await authGet('/communities', priya.accessToken).expect(200),
    );
    expect(commList.items.length).toBeGreaterThan(0);
    const firstCommId = commList.items[0]?.id as string;
    await authGet(`/communities/${firstCommId}`, priya.accessToken).expect(200);
    const commMembers = envelopePage<{ userId: string }>(
      await authGet(`/communities/${firstCommId}/members`, priya.accessToken).expect(200),
    );
    expect(commMembers.items.length).toBeGreaterThan(0);

    const notifs = envelopeData<{ items: Array<{ id: string }> }>(
      await authGet('/notifications', priya.accessToken).expect(200),
    );
    expect(notifs.items.length).toBeGreaterThan(0);
    await authPost(
      `/notifications/${notifs.items[0]?.id as string}/read`,
      priya.accessToken,
    ).expect(200);
    await authPatch('/notifications/preferences', priya.accessToken, {
      pushReminders: false,
    }).expect(200);
    const pushToken = 'ExponentPushToken[qa-device-token-1]';
    await authPost('/notifications/device-tokens', priya.accessToken, {
      token: pushToken,
      platform: 'ANDROID',
    }).expect(200);
    await authDelete(
      `/notifications/device-tokens/${encodeURIComponent(pushToken)}`,
      priya.accessToken,
    ).expect(200);
  });

  it('verifies safety auto-pause at 3 reports, block isolation, moderation suspend, and DPDP deletion', async () => {
    const aarav = await loginAs('aarav.mehta@extroly.local');
    const priya = await loginAs('priya.deshmukh@extroly.local');
    const rohan = await loginAs('rohan.patil@extroly.local');
    const kabir = await loginAs('kabir.sharma@extroly.local');
    const moderator = await loginAs('moderator@extroly.local');

    // Create an activity hosted by kabir, then report from 3 distinct users -> auto-pause
    const createRes = await authPost('/activities', kabir.accessToken, {
      status: 'PUBLISHED',
      title: 'Kharadi Late Evening Tea Meetup',
      categoryId: seedIds.category('cafes'),
      description: 'Friendly tea hangout at a well-lit public teahouse in Kharadi.',
      joinRule: 'OPEN',
      startTime: futureIso(5),
      endTime: futureIso(6),
      neighborhoodId: seedIds.neighborhood('kharadi'),
      venueName: 'Chai Point Kharadi',
      venueAddress: 'EON IT Park Road, Kharadi, Pune',
      lat: 18.5515,
      lng: 73.9348,
      isPublicVenueConfirmed: true,
      maxParticipants: 6,
    }).expect(201);
    const reportedActivityId = envelopeData<{ id: string }>(createRes).id;

    const r1 = envelopeData<{ autoPaused: boolean }>(
      await authPost('/safety/reports', aarav.accessToken, {
        targetType: 'ACTIVITY',
        targetId: reportedActivityId,
        reason: 'PRIVATE_RESIDENCE',
      }).expect(201),
    );
    expect(r1.autoPaused).toBe(false);

    await authPost('/safety/reports', priya.accessToken, {
      targetType: 'ACTIVITY',
      targetId: reportedActivityId,
      reason: 'PRIVATE_RESIDENCE',
    }).expect(201);

    const r3 = envelopeData<{ autoPaused: boolean; reportId: string }>(
      await authPost('/safety/reports', rohan.accessToken, {
        targetType: 'ACTIVITY',
        targetId: reportedActivityId,
        reason: 'PRIVATE_RESIDENCE',
      }).expect(201),
    );
    expect(r3.autoPaused).toBe(true);

    const myReports = envelopePage<{ reportId: string }>(
      await authGet('/safety/reports/me', aarav.accessToken).expect(200),
    );
    expect(myReports.items.length).toBeGreaterThan(0);

    // Moderator queue & resolution suspending kabir -> immediate token lockout
    const modQueue = envelopeData<{ items: Array<{ reportId: string; targetId: string }> }>(
      await authGet('/moderation/reports?status=SUBMITTED', moderator.accessToken).expect(200),
    );
    expect(modQueue.items.some((item) => item.reportId === r3.reportId)).toBe(true);

    await authPost(`/moderation/reports/${r3.reportId}/resolve`, moderator.accessToken, {
      decision: 'SUSPEND_USER',
      reason: 'Confirmed policy breach after multiple reports.',
      resolutionNoteForReporter: 'Action has been taken and the listing was paused.',
      suspensionHours: 24,
    }).expect(200);

    const kabirRejected = await authGet('/auth/me', kabir.accessToken).expect(401);
    expect(envelopeError(kabirRejected).code).toBe('TOKEN_INVALID');

    const kabirRelogin = await api()
      .post('/api/v1/auth/login')
      .send({ email: 'kabir.sharma@extroly.local', password: SEED_PASSWORD, platform: 'ANDROID' })
      .expect(403);
    expect(envelopeError(kabirRelogin).code).toBe('ACCOUNT_SUSPENDED');

    // Bidirectional blocking & unblock
    await authPost('/safety/blocks', aarav.accessToken, { blockedUserId: rohan.user.id }).expect(
      200,
    );
    const blockedProfile = await authGet(`/profiles/${rohan.user.id}`, aarav.accessToken).expect(
      404,
    );
    expect(envelopeError(blockedProfile).code).toBe('PROFILE_UNAVAILABLE');
    await authDelete(`/safety/blocks/${rohan.user.id}`, aarav.accessToken).expect(200);

    // Register a disposable verified user & test DPDP account deletion
    const dpdpEmail = 'dpdp.delete.e2e@example.in';
    await api()
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Delete Tester',
        email: dpdpEmail,
        password: 'DeletePass!26',
        dob: '1995-04-04',
        neighborhoodId: seedIds.neighborhood('aundh'),
        acceptedTerms: true,
      })
      .expect(201);
    const dpdpSession = envelopeData<AuthSessionResponse>(
      await api()
        .post('/api/v1/auth/verify-otp')
        .send({
          email: dpdpEmail,
          otp: emails.lastCode(dpdpEmail, 'VERIFY_EMAIL'),
          platform: 'ANDROID',
        })
        .expect(200),
    );

    await authDelete('/users/me', dpdpSession.accessToken, {
      password: 'DeletePass!26',
      reason: 'Testing DPDP deletion flow',
    }).expect(200);

    const deletedMe = await authGet('/auth/me', dpdpSession.accessToken).expect(401);
    expect(envelopeError(deletedMe).code).toBe('TOKEN_INVALID');

    const deletedRelogin = await api()
      .post('/api/v1/auth/login')
      .send({ email: dpdpEmail, password: 'DeletePass!26', platform: 'ANDROID' })
      .expect(401);
    expect(envelopeError(deletedRelogin).code).toBe('INVALID_CREDENTIALS');
  });

  it('sanitizes unexpected 500 responses when NODE_ENV=production', async () => {
    const prodApp = await createTestApp({
      env: buildTestEnv({
        NODE_ENV: 'production',
        EMAIL_PROVIDER: 'resend',
        EMAIL_API_KEY: 're_prod_test_key',
        LOG_LEVEL: 'silent',
      }),
      controllers: [ProductionCrashController],
    });
    try {
      const res = await request(prodApp.getHttpServer())
        .get('/api/v1/__qa-probe/crash')
        .expect(500);
      expect(res.text).not.toContain('relation "users"');
      expect(res.text).not.toContain('SQLSTATE');
      expect(res.text).not.toContain('ProductionCrashController');
      const err = envelopeError(res);
      expect(err.code).toBe('INTERNAL_ERROR');
      expect(err.message).toBe('An unexpected error occurred. Please try again.');
    } finally {
      await prodApp.close();
    }
  });
});
