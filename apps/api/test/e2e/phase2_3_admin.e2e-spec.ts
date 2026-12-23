import type { AddressInfo } from 'node:net';
import type {
  ActiveSessionDto,
  ActivityCheckInPassDto,
  AdminDashboardSummaryDto,
  ApiSuccessResponse,
  AuthSessionResponse,
  ExperienceBookingDto,
  FriendInviteDto,
  HostDashboardDto,
  SpontaneousAvailabilityDto,
} from '@extroly/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Redis } from 'ioredis';
import type { Pool } from 'pg';
import request from 'supertest';
import { seedDatabase } from '../../src/infrastructure/database/seeds/seed';
import { SEED_PASSWORD } from '../../src/infrastructure/database/seeds/pune-seed-data';
import { EMAIL_SENDER } from '../../src/modules/auth/email/email-sender';
import { createTestApp } from '../support/create-test-app';
import { buildTestEnv } from '../support/test-env';
import { EmailCapture } from '../integration/support/email-capture';
import {
  clearTestRedisKeys,
  freshMigratedDatabase,
  rawTestRedis,
} from '../integration/support/integration-db';

jest.setTimeout(90_000);

function unwrap<T>(res: request.Response): T {
  const body = res.body as ApiSuccessResponse<T>;
  expect(body.success).toBe(true);
  return body.data;
}

describe('Phase 2, Phase 3 & Group-16 Admin Ops E2E', () => {
  const emails = new EmailCapture();
  let pool: Pool;
  let redis: Redis;
  let app: NestExpressApplication;

  beforeAll(async () => {
    ({ pool } = await freshMigratedDatabase());
    await seedDatabase(pool, { nodeEnv: 'test' });
    await pool.query(`UPDATE users SET role = 'ADMIN' WHERE email = 'moderator@extroly.local'`);

    redis = rawTestRedis();
    await redis.connect();
    await clearTestRedisKeys(redis);

    app = await createTestApp({
      env: buildTestEnv({ GOOGLE_OAUTH_DEV_MODE: 'true' }),
      overrides: [{ token: EMAIL_SENDER, value: emails }],
    });
    await app.listen(0);
    app.getHttpServer().address() as AddressInfo;
  });

  afterAll(async () => {
    await app?.close();
    await clearTestRedisKeys(redis);
    redis.disconnect();
    await pool.end();
  });

  const api = () => request(app.getHttpServer());
  const futureIso = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();

  async function loginAs(email: string): Promise<AuthSessionResponse> {
    const res = await api()
      .post('/api/v1/auth/login')
      .send({ email, password: SEED_PASSWORD, platform: 'ANDROID' })
      .expect(200);
    return unwrap<AuthSessionResponse>(res);
  }

  it('supports Google OAuth dev sign-in and active device session management', async () => {
    const googleRes = await api()
      .post('/api/v1/auth/oauth/google')
      .send({
        email: 'google.pune.user@example.com',
        fullName: 'Siddharth Rao',
        dob: '1998-04-12',
        acceptedTerms: true,
        safetyGuidelinesAccepted: true,
        platform: 'ANDROID',
        deviceName: 'Pixel 8 Pune',
      })
      .expect(200);
    const session1 = unwrap<AuthSessionResponse>(googleRes);
    expect(session1.user.emailVerified).toBe(true);

    const googleRes2 = await api()
      .post('/api/v1/auth/oauth/google')
      .send({
        email: 'google.pune.user@example.com',
        platform: 'WEB_ADMIN',
        deviceName: 'Chrome Web',
      })
      .expect(200);
    const session2 = unwrap<AuthSessionResponse>(googleRes2);

    const listRes = await api()
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${session2.accessToken}`)
      .expect(200);
    const sessions = unwrap<ActiveSessionDto[]>(listRes);
    expect(sessions.length).toBeGreaterThanOrEqual(2);
    const otherSession = sessions.find((s) => !s.isCurrent);
    expect(otherSession).toBeDefined();

    await api()
      .delete(`/api/v1/auth/sessions/${otherSession!.id}`)
      .set('Authorization', `Bearer ${session2.accessToken}`)
      .expect(200);
  });

  it('supports Spontaneous Mode, People Directory, Invites/QR, Collections, and Community Social flows', async () => {
    const aarav = await loginAs('aarav.mehta@extroly.local');
    const priya = await loginAs('priya.deshmukh@extroly.local');

    // 1. Spontaneous "I'm Free"
    const signalRes = await api()
      .post('/api/v1/spontaneous')
      .set('Authorization', `Bearer ${aarav.accessToken}`)
      .send({ moodTag: 'coffee', durationMinutes: 90, note: 'Third Wave Coffee Baner' })
      .expect(200);
    const signal = unwrap<SpontaneousAvailabilityDto>(signalRes);
    expect(signal.moodTag).toBe('coffee');

    const liveRes = await api()
      .get('/api/v1/spontaneous')
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .expect(200);
    const liveData = unwrap<{ mine: SpontaneousAvailabilityDto | null; items: SpontaneousAvailabilityDto[] }>(liveRes);
    expect(liveData.items.some((i) => i.id === signal.id)).toBe(true);

    const connectRes = await api()
      .post(`/api/v1/spontaneous/${signal.id}/connect`)
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .expect(200);
    expect(unwrap<{ conversationId: string }>(connectRes).conversationId).toBeTruthy();

    await api()
      .delete('/api/v1/spontaneous')
      .set('Authorization', `Bearer ${aarav.accessToken}`)
      .expect(200);

    // 2. People Search Directory
    const peopleRes = await api()
      .get('/api/v1/discovery/people?q=Priya')
      .set('Authorization', `Bearer ${aarav.accessToken}`)
      .expect(200);
    expect(unwrap<{ items: Array<{ displayName: string }> }>(peopleRes).items.length).toBeGreaterThan(0);

    // 3. QR Friend Invites
    const inviteRes = await api()
      .post('/api/v1/invites')
      .set('Authorization', `Bearer ${aarav.accessToken}`)
      .send({ inviteType: 'QR_CODE', maxUses: 10 })
      .expect(201);
    const invite = unwrap<FriendInviteDto>(inviteRes);
    expect(invite.code).toMatch(/^EXT/);

    await api().get(`/api/v1/invites/${invite.code}`).expect(200);
    await api()
      .post(`/api/v1/invites/${invite.code}/redeem`)
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .expect(200);

    // 4. Community Create + Posts + Like + Comments + Chat
    const cats = await pool.query<{ id: string }>(`SELECT id FROM activity_categories LIMIT 1`);
    const categoryId = cats.rows[0]!.id;
    const commRes = await api()
      .post('/api/v1/communities')
      .set('Authorization', `Bearer ${aarav.accessToken}`)
      .send({
        name: 'Baner Jazz Listeners',
        description: 'Casual vinyl listening and coffee hangouts in West Pune.',
        rulesText: 'Public cafes only, respectful conversation.',
        categoryId,
        joinPolicy: 'OPEN',
      })
      .expect(201);
    const createdCommunity = unwrap<{ id: string }>(commRes);

    const postRes = await api()
      .post(`/api/v1/communities/${createdCommunity.id}/posts`)
      .set('Authorization', `Bearer ${aarav.accessToken}`)
      .send({ title: 'First meetup idea', body: 'Sunday acoustic vinyl session in Baner!' })
      .expect(201);
    const post = unwrap<{ id: string }>(postRes);

    await api()
      .post(`/api/v1/communities/${createdCommunity.id}/posts/${post.id}/like`)
      .set('Authorization', `Bearer ${aarav.accessToken}`)
      .expect(200);

    await api()
      .post(`/api/v1/communities/${createdCommunity.id}/posts/${post.id}/comments`)
      .set('Authorization', `Bearer ${aarav.accessToken}`)
      .send({ body: 'Count me in!' })
      .expect(201);

    const chatRes = await api()
      .post(`/api/v1/communities/${createdCommunity.id}/chat`)
      .set('Authorization', `Bearer ${aarav.accessToken}`)
      .expect(200);
    expect(unwrap<{ conversationId: string }>(chatRes).conversationId).toBeTruthy();

    // 5. Collections
    const colRes = await api()
      .post('/api/v1/collections')
      .set('Authorization', `Bearer ${aarav.accessToken}`)
      .send({ name: 'Weekend Coffee Spots', description: 'Favorite Pune hangs' })
      .expect(201);
    const collection = unwrap<{ id: string }>(colRes);
    const colList = await api()
      .get('/api/v1/collections')
      .set('Authorization', `Bearer ${aarav.accessToken}`)
      .expect(200);
    expect(unwrap<Array<{ id: string }>>(colList).some((c) => c.id === collection.id)).toBe(true);
  });

  it('supports Paid Hosted Experiences checkout, Host Dashboard, Reviews/Kudos, Waitlist/Check-in, Verification & Group-16 Admin Console', async () => {
    const aarav = await loginAs('aarav.mehta@extroly.local');
    const priya = await loginAs('priya.deshmukh@extroly.local');
    const rohan = await loginAs('rohan.patil@extroly.local');
    const admin = await loginAs('moderator@extroly.local');

    const refRes = await pool.query<{ cat_id: string; hood_id: string }>(
      `SELECT (SELECT id FROM activity_categories LIMIT 1) AS cat_id,
              (SELECT id FROM neighborhoods WHERE slug = 'baner' LIMIT 1) AS hood_id`,
    );
    const { cat_id: categoryId, hood_id: neighborhoodId } = refRes.rows[0]!;

    // Host Aarav creates a capacity-2 Paid Hosted Experience
    const createRes = await api()
      .post('/api/v1/activities')
      .set('Authorization', `Bearer ${aarav.accessToken}`)
      .send({
        status: 'PUBLISHED',
        title: 'Pottery & Pour-over Workshop Baner',
        categoryId,
        description: 'Hands-on clay wheel session plus specialty coffee at a public Baner studio.',
        joinRule: 'OPEN',
        startTime: futureIso(48),
        endTime: futureIso(50),
        neighborhoodId,
        venueName: 'Studio Terracotta Cafe',
        venueAddress: 'High Street, Baner, Pune 411045',
        lat: 18.559,
        lng: 73.7868,
        isPublicVenueConfirmed: true,
        maxParticipants: 2,
        costType: 'PAID_EXPERIENCE',
        costAmountInr: 500,
        isPaidExperience: true,
        refundPolicy: 'FLEXIBLE_24H',
      })
      .expect(201);
    const activity = unwrap<{ id: string }>(createRes);

    // Experiences listing
    const expRes = await api()
      .get('/api/v1/experiences')
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .expect(200);
    expect(unwrap<Array<{ id: string }>>(expRes).some((e) => e.id === activity.id)).toBe(true);

    // Priya books 1 seat (fills capacity to 2/2 -> FULL)
    const orderRes = await api()
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .send({ activityId: activity.id, seats: 1, paymentMethod: 'UPI' })
      .expect(201);
    const order = unwrap<{ booking: ExperienceBookingDto }>(orderRes);
    expect(order.booking.subtotalInr).toBe(500);

    const confirmRes = await api()
      .post(`/api/v1/bookings/${order.booking.id}/confirm`)
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .send({})
      .expect(200);
    expect(unwrap<ExperienceBookingDto>(confirmRes).status).toBe('CONFIRMED');

    // Check-in pass for Priya
    const passRes = await api()
      .get(`/api/v1/activities/${activity.id}/check-in`)
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .expect(200);
    const pass = unwrap<ActivityCheckInPassDto>(passRes);
    expect(pass.checkinCode.length).toBeGreaterThanOrEqual(4);

    const checkedInRes = await api()
      .post(`/api/v1/activities/${activity.id}/check-in`)
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .send({ code: pass.checkinCode, method: 'CODE' })
      .expect(200);
    expect(unwrap<ActivityCheckInPassDto>(checkedInRes).checkedInAt).toBeTruthy();

    // Rohan joins waitlist since 2/2 spots are full
    const waitRes = await api()
      .post(`/api/v1/activities/${activity.id}/waitlist`)
      .set('Authorization', `Bearer ${rohan.accessToken}`)
      .expect(200);
    expect(unwrap<{ outcome: string; waitlistPosition: number }>(waitRes).outcome).toBe('WAITLISTED');

    // Review + Group Kudos by Priya
    const revRes = await api()
      .post(`/api/v1/activities/${activity.id}/reviews`)
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .send({ rating: 5, comment: 'Warmest studio atmosphere in Baner!', kudosTags: ['GREAT_HOST'] })
      .expect(200);
    expect(unwrap<{ rating: number }>(revRes).rating).toBe(5);

    await api()
      .post(`/api/v1/activities/${activity.id}/kudos`)
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .send({ toUserId: aarav.user.id, badge: 'GREAT_HOST' })
      .expect(200);

    // Host Payout Account & Dashboard
    await api()
      .put('/api/v1/host/payout-account')
      .set('Authorization', `Bearer ${aarav.accessToken}`)
      .send({ method: 'UPI', upiId: 'aarav.pune@okicici', accountHolderName: 'Aarav Mehta' })
      .expect(200);

    const dashRes = await api()
      .get('/api/v1/host/dashboard')
      .set('Authorization', `Bearer ${aarav.accessToken}`)
      .expect(200);
    const hostDash = unwrap<HostDashboardDto>(dashRes);
    expect(hostDash.grossEarningsInr).toBeGreaterThanOrEqual(500);
    expect(hostDash.ratingAvg).toBe(5);

    // Priya refunds ->Waitlist check
    await api()
      .post(`/api/v1/bookings/${order.booking.id}/refund`)
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .send({ reason: 'Schedule conflict' })
      .expect(200);

    // Verification submit + Admin Console queue & actions
    const kyRes = await api()
      .post('/api/v1/verification')
      .set('Authorization', `Bearer ${aarav.accessToken}`)
      .send({ verificationType: 'HOST_VERIFICATION', documentType: 'PAN', documentLast4: '1234' })
      .expect(201);
    const verId = unwrap<{ id: string }>(kyRes).id;

    const admDash = await api()
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .expect(200);
    expect(unwrap<AdminDashboardSummaryDto>(admDash).metrics.totalUsers).toBeGreaterThanOrEqual(5);

    await api()
      .post(`/api/v1/admin/verifications/${verId}/decision`)
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ decision: 'APPROVED' })
      .expect(200);

    await api()
      .post('/api/v1/admin/announcements')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({
        title: 'Pune Monsoon Walk Weekend',
        body: 'Join curated trails across Pashan & Taljai this Sunday!',
        targetAudience: 'ALL',
      })
      .expect(201);

    await api()
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ key: 'platform_fee_bps', valueJson: 500 })
      .expect(200);

    const logsRes = await api()
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .expect(200);
    expect(unwrap<Array<{ action: string }>>(logsRes).some((l) => l.action === 'VERIFICATION_APPROVED')).toBe(
      true,
    );
  });
});
