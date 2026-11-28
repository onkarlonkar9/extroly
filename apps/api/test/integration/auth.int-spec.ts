import {
  AUTH_NEXT_ROUTES,
  ERROR_CODES,
  type ApiErrorResponse,
  type ApiSuccessResponse,
  type AuthMe,
  type AuthSessionResponse,
  type RegisterResponse,
  type TokenPairResponse,
} from '@extroly/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Redis } from 'ioredis';
import type { Pool } from 'pg';
import request from 'supertest';
import { emailDigest } from '../../src/modules/auth/auth-helpers';
import { EMAIL_SENDER } from '../../src/modules/auth/email/email-sender';
import { createLogCapture, createTestApp } from '../support/create-test-app';
import { buildTestEnv } from '../support/test-env';
import { EmailCapture, flushBackgroundWork } from './support/email-capture';
import {
  clearTestRedisKeys,
  freshMigratedDatabase,
  insertNeighborhoods,
  rawTestRedis,
} from './support/integration-db';

jest.setTimeout(60_000);

const PASSWORD = 'Sunrise!Walk26';
const NEW_PASSWORD = 'Monsoon#Trek27';

function dobYearsAgo(years: number, extraDays = 0): string {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - years);
  date.setUTCDate(date.getUTCDate() + extraDays);
  return date.toISOString().slice(0, 10);
}

describe('TASK-010 authentication against PostgreSQL + Redis', () => {
  const emails = new EmailCapture();
  const logs = createLogCapture();
  let pool: Pool;
  let redis: Redis;
  let app: NestExpressApplication;
  let neighborhoodId: string;
  let emailCounter = 0;

  beforeAll(async () => {
    ({ pool } = await freshMigratedDatabase());
    await insertNeighborhoods(pool);
    neighborhoodId = (
      await pool.query<{ id: string }>(`SELECT id FROM neighborhoods WHERE slug = 'baner'`)
    ).rows[0]?.id as string;
    redis = rawTestRedis();
    await redis.connect();
    app = await createTestApp({
      env: buildTestEnv({ LOG_LEVEL: 'info' }),
      logCapture: logs,
      overrides: [{ token: EMAIL_SENDER, value: emails }],
    });
  });

  // Rate-limit counters and OTP state start fresh for every test.
  beforeEach(async () => {
    await clearTestRedisKeys(redis);
  });

  afterAll(async () => {
    await app?.close();
    await clearTestRedisKeys(redis);
    redis.disconnect();
    await pool.end();
  });

  const nextEmail = () => `member${(emailCounter += 1)}@example.in`;

  const post = (path: string, body: object, token?: string) => {
    const req = request(app.getHttpServer()).post(`/api/v1/auth/${path}`).send(body);
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };
  const getMe = (token: string) =>
    request(app.getHttpServer()).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);

  const data = <T>(res: request.Response): T => (res.body as ApiSuccessResponse<T>).data;
  const error = (res: request.Response) => (res.body as ApiErrorResponse).error;
  const countUsers = async () =>
    Number((await pool.query('SELECT COUNT(*) AS c FROM users')).rows[0]?.c);

  const registration = (email: string, overrides: object = {}) => ({
    fullName: 'Neha Kulkarni',
    email,
    password: PASSWORD,
    dob: dobYearsAgo(25),
    neighborhoodId,
    acceptedTerms: true,
    ...overrides,
  });

  /** Register, verify, and return an active session. */
  async function activeMember(): Promise<{ email: string; session: AuthSessionResponse }> {
    const email = nextEmail();
    await post('register', registration(email)).expect(201);
    const res = await post('verify-otp', {
      email,
      otp: emails.lastCode(email, 'VERIFY_EMAIL'),
      platform: 'ANDROID',
    }).expect(200);
    return { email, session: data<AuthSessionResponse>(res) };
  }

  const login = (email: string, password = PASSWORD) =>
    post('login', { email, password, platform: 'IOS', deviceName: 'Pixel 9' });

  describe('POST /auth/register', () => {
    it('rejects under-18 sign-ups with 422 AGE_UNDER_18 and stores nothing', async () => {
      const before = await countUsers();
      const email = nextEmail();
      // Turns 18 tomorrow: still under 18 today in IST.
      const res = await post('register', registration(email, { dob: dobYearsAgo(18, 1) })).expect(
        422,
      );

      expect(error(res)).toMatchObject({
        code: ERROR_CODES.AGE_UNDER_18,
        details: [{ field: 'dob', message: 'Minimum age requirement is 18 years.' }],
      });
      expect(await countUsers()).toBe(before);
      expect(emails.countFor(email)).toBe(0);
      expect(await redis.exists(`extroly:test:otp:verify:VERIFY_EMAIL:${emailDigest(email)}`)).toBe(
        0,
      );
    });

    it('validates the request against the shared contract', async () => {
      const email = nextEmail();
      const cases: [object, string][] = [
        [{ acceptedTerms: false }, 'acceptedTerms'],
        [{ password: 'short' }, 'password'],
        [{ dob: '2001-02-30' }, 'dob'],
        [{ role: 'ADMIN' }, 'role'],
      ];
      for (const [override, field] of cases) {
        const res = await post('register', registration(email, override)).expect(400);
        expect(error(res).details.map((d) => d.field)).toContain(field);
      }
      const unknownArea = await post(
        'register',
        registration(email, { neighborhoodId: '00000000-0000-4000-8000-000000000000' }),
      ).expect(400);
      expect(error(unknownArea).details[0]?.field).toBe('neighborhoodId');
    });

    it('creates an UNVERIFIED account with profile and preferences, and emails a code', async () => {
      const email = nextEmail();
      const res = await post(
        'register',
        registration(email, { email: `  ${email.toUpperCase()} ` }),
      ).expect(201);
      const body = data<RegisterResponse>(res);

      expect(body).toEqual({
        userId: expect.any(String),
        emailMasked: `${email.slice(0, 2)}***@example.in`,
        verificationRequired: true,
        resendCooldownSec: 60,
      });
      const { rows } = await pool.query(
        `SELECT u.email, u.status, u.password_hash, u.dob_date::text AS dob, p.display_name,
                p.neighborhood_id, (SELECT COUNT(*) FROM notification_preferences n WHERE n.user_id = u.id) AS prefs
         FROM users u JOIN user_profiles p ON p.user_id = u.id WHERE u.id = $1`,
        [body.userId],
      );
      expect(rows[0]).toMatchObject({
        email,
        status: 'UNVERIFIED',
        display_name: 'Neha Kulkarni',
        neighborhood_id: neighborhoodId,
        prefs: '1',
      });
      expect(String(rows[0]?.password_hash)).toMatch(/^\$argon2id\$/);
      expect(emails.lastCode(email, 'VERIFY_EMAIL')).toMatch(/^\d{6}$/);
    });

    it('returns 409 EMAIL_EXISTS for an email that is already registered', async () => {
      const email = nextEmail();
      await post('register', registration(email)).expect(201);
      await clearTestRedisKeys(redis);
      const res = await post('register', registration(email)).expect(409);
      expect(error(res).code).toBe(ERROR_CODES.EMAIL_EXISTS);
    });

    it('rolls the account back if the verification email cannot be sent', async () => {
      const before = await countUsers();
      emails.failNext = true;
      const res = await post('register', registration(nextEmail())).expect(503);
      expect(error(res).code).toBe(ERROR_CODES.SERVICE_UNAVAILABLE);
      expect(await countUsers()).toBe(before);
    });
  });

  describe('email OTP verification', () => {
    it('locks after 5 wrong codes, enforces the resend cooldown, then verifies and signs in', async () => {
      const email = nextEmail();
      await post('register', registration(email)).expect(201);
      const firstCode = emails.lastCode(email, 'VERIFY_EMAIL');
      const wrong = firstCode === '000000' ? '111111' : '000000';
      const verify = (otp: string) => post('verify-otp', { email, otp, platform: 'ANDROID' });

      for (let attempt = 1; attempt <= 4; attempt += 1) {
        const res = await verify(wrong).expect(400);
        expect(error(res)).toMatchObject({
          code: ERROR_CODES.OTP_INVALID,
          details: [{ field: 'otp', message: expect.stringContaining(`${5 - attempt} attempt`) }],
        });
      }
      expect(error(await verify(wrong).expect(429)).code).toBe(ERROR_CODES.OTP_LOCKED);
      // The locked code is gone, even when the right digits arrive afterwards.
      expect(error(await verify(firstCode).expect(410)).code).toBe(ERROR_CODES.OTP_EXPIRED);

      const tooSoon = await post('resend-otp', { email, purpose: 'VERIFY_EMAIL' }).expect(429);
      expect(error(tooSoon).code).toBe(ERROR_CODES.COOLDOWN_ACTIVE);
      expect(Number(tooSoon.headers['retry-after'])).toBeGreaterThan(0);

      // Simulate the 60-second cooldown elapsing.
      await redis.del(`extroly:test:otp:cooldown:VERIFY_EMAIL:${emailDigest(email)}`);
      await post('resend-otp', { email, purpose: 'VERIFY_EMAIL' }).expect(200);
      await flushBackgroundWork();
      const freshCode = emails.lastCode(email, 'VERIFY_EMAIL');

      const res = await verify(freshCode).expect(200);
      const session = data<AuthSessionResponse>(res);
      expect(session).toMatchObject({
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        expiresIn: 900,
        onboardingCompleted: false,
        nextRoute: AUTH_NEXT_ROUTES.ONBOARDING,
        user: {
          email,
          status: 'ACTIVE',
          emailVerified: true,
          onboardingCompleted: false,
          role: 'MEMBER',
        },
      });
      // Codes are single use.
      expect(error(await verify(freshCode).expect(410)).code).toBe(ERROR_CODES.OTP_EXPIRED);

      const me = data<AuthMe>(await getMe(session.accessToken).expect(200));
      expect(me).toEqual({
        id: session.user.id,
        email,
        displayName: 'Neha Kulkarni',
        role: 'MEMBER',
        status: 'ACTIVE',
        emailVerified: true,
        onboardingCompleted: false,
        neighborhoodId,
        lifetimeJoinsCount: 0,
      });
      expect(Object.keys(me)).not.toContain('dob');

      const loggedIn = data<AuthSessionResponse>(await login(email).expect(200));
      expect(loggedIn.nextRoute).toBe(AUTH_NEXT_ROUTES.ONBOARDING);
    });

    it('answers resend identically for unknown emails and sends nothing', async () => {
      const unknown = nextEmail();
      const res = await post('resend-otp', { email: unknown, purpose: 'VERIFY_EMAIL' }).expect(200);
      expect(data(res)).toEqual({ sent: true, cooldownSec: 60 });
      await flushBackgroundWork();
      expect(emails.countFor(unknown)).toBe(0);
    });
  });

  describe('POST /auth/login', () => {
    it('distinguishes wrong credentials, unverified, suspended, and banned accounts', async () => {
      const { email, session } = await activeMember();

      expect(error(await login(email, 'Wrong!Pass99').expect(401)).code).toBe(
        ERROR_CODES.INVALID_CREDENTIALS,
      );
      expect(error(await login(nextEmail()).expect(401)).code).toBe(
        ERROR_CODES.INVALID_CREDENTIALS,
      );

      const unverified = nextEmail();
      await post('register', registration(unverified)).expect(201);
      expect(error(await login(unverified).expect(403)).code).toBe(ERROR_CODES.EMAIL_UNVERIFIED);

      await pool.query(
        `UPDATE users SET status = 'SUSPENDED', suspended_until = NOW() + INTERVAL '3 days',
                status_reason = 'Repeated no-shows' WHERE id = $1`,
        [session.user.id],
      );
      const suspended = await login(email).expect(403);
      expect(error(suspended)).toMatchObject({
        code: ERROR_CODES.ACCOUNT_SUSPENDED,
        details: [{ field: 'status', message: 'Repeated no-shows' }],
      });
      // Tokens issued before the suspension stop working immediately.
      expect(error(await getMe(session.accessToken).expect(403)).code).toBe(
        ERROR_CODES.ACCOUNT_SUSPENDED,
      );

      await pool.query(`UPDATE users SET status = 'BANNED' WHERE id = $1`, [session.user.id]);
      expect(error(await login(email).expect(403)).code).toBe(ERROR_CODES.ACCOUNT_BANNED);
    });

    it('records the device and a truncated IP on the session', async () => {
      const { email } = await activeMember();
      await login(email).expect(200);
      const { rows } = await pool.query(
        `SELECT s.device_name, s.platform, s.ip_prefix FROM user_sessions s
         JOIN users u ON u.id = s.user_id WHERE u.email = $1 AND s.platform = 'IOS'`,
        [email],
      );
      expect(rows[0]).toMatchObject({ device_name: 'Pixel 9', platform: 'IOS' });
      expect(String(rows[0]?.ip_prefix)).toMatch(/^(127\.0\.0\.0\/24|[0-9a-f:]+::\/48)$/);
    });

    it('limits login attempts per email and IP', async () => {
      const { email } = await activeMember();
      for (let i = 0; i < 10; i += 1) {
        await login(email, 'Wrong!Pass99').expect(401);
      }
      const res = await login(email).expect(429);
      expect(error(res).code).toBe(ERROR_CODES.RATE_LIMITED);
      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    });
  });

  describe('POST /auth/refresh', () => {
    it('rotates tokens and revokes the whole family when a rotated token is replayed', async () => {
      const { session } = await activeMember();
      const second = data<TokenPairResponse>(
        await post('refresh', { refreshToken: session.refreshToken }).expect(200),
      );
      expect(second.refreshToken).not.toBe(session.refreshToken);
      const third = data<TokenPairResponse>(
        await post('refresh', { refreshToken: second.refreshToken }).expect(200),
      );
      await getMe(third.accessToken).expect(200);

      const replay = await post('refresh', { refreshToken: session.refreshToken }).expect(401);
      expect(error(replay).code).toBe(ERROR_CODES.TOKEN_REUSE_DETECTED);

      // Every token in that login is now dead, including the newest pair.
      expect(
        error(await post('refresh', { refreshToken: third.refreshToken }).expect(401)).code,
      ).toBe(ERROR_CODES.TOKEN_INVALID);
      expect(error(await getMe(third.accessToken).expect(401)).code).toBe(
        ERROR_CODES.TOKEN_INVALID,
      );

      const { rows } = await pool.query<{ live: string; reuse: string }>(
        `SELECT COUNT(*) FILTER (WHERE revoked_at IS NULL) AS live,
                COUNT(*) FILTER (WHERE revoke_reason = 'TOKEN_REUSE') AS reuse
         FROM user_sessions WHERE user_id = $1`,
        [session.user.id],
      );
      expect(rows[0]).toEqual({ live: '0', reuse: '1' });
    });

    it('rejects unknown refresh tokens', async () => {
      const res = await post('refresh', { refreshToken: 'not-a-real-token' }).expect(401);
      expect(error(res).code).toBe(ERROR_CODES.TOKEN_INVALID);
    });
  });

  describe('password recovery and change', () => {
    it('answers forgot-password identically whether or not the account exists', async () => {
      const { email } = await activeMember();
      const unknown = nextEmail();

      const known = await post('forgot-password', { email }).expect(200);
      const missing = await post('forgot-password', { email: unknown }).expect(200);
      expect(missing.body.data).toEqual(known.body.data);

      await flushBackgroundWork();
      expect(emails.countFor(email, 'RESET_PASSWORD')).toBe(1);
      expect(emails.countFor(unknown)).toBe(0);
    });

    it('resets the password and signs out every device', async () => {
      const { email, session } = await activeMember();
      const otherDevice = data<AuthSessionResponse>(await login(email).expect(200));

      await post('forgot-password', { email }).expect(200);
      await flushBackgroundWork();
      await post('reset-password', {
        email,
        otp: emails.lastCode(email, 'RESET_PASSWORD'),
        newPassword: NEW_PASSWORD,
      }).expect(200);

      for (const old of [session, otherDevice]) {
        await getMe(old.accessToken).expect(401);
        await post('refresh', { refreshToken: old.refreshToken }).expect(401);
      }
      await login(email).expect(401);
      await login(email, NEW_PASSWORD).expect(200);
    });

    it('changes the password, keeping this device and signing out the others', async () => {
      const { email, session } = await activeMember();
      const otherDevice = data<AuthSessionResponse>(await login(email).expect(200));

      const wrong = await post(
        'change-password',
        { currentPassword: 'Nope!Nope1', newPassword: NEW_PASSWORD },
        session.accessToken,
      ).expect(401);
      expect(error(wrong).code).toBe(ERROR_CODES.WRONG_PASSWORD);
      await post(
        'change-password',
        { currentPassword: PASSWORD, newPassword: PASSWORD },
        session.accessToken,
      ).expect(400);

      await post(
        'change-password',
        { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
        session.accessToken,
      ).expect(200);
      await getMe(session.accessToken).expect(200);
      await getMe(otherDevice.accessToken).expect(401);
      await post('refresh', { refreshToken: otherDevice.refreshToken }).expect(401);
      await login(email, NEW_PASSWORD).expect(200);
    });
  });

  describe('POST /auth/logout', () => {
    it('revokes the session, the access token, and the push token', async () => {
      const { session } = await activeMember();
      await pool.query(
        `INSERT INTO push_tokens (user_id, token, platform) VALUES ($1, 'ExponentPushToken[test-device]', 'ANDROID')`,
        [session.user.id],
      );

      const res = await post(
        'logout',
        { refreshToken: session.refreshToken, pushToken: 'ExponentPushToken[test-device]' },
        session.accessToken,
      ).expect(200);
      expect(data(res)).toEqual({ loggedOut: true });

      await getMe(session.accessToken).expect(401);
      expect(
        error(await post('refresh', { refreshToken: session.refreshToken }).expect(401)).code,
      ).toBe(ERROR_CODES.TOKEN_INVALID);
      const { rows } = await pool.query(`SELECT is_active FROM push_tokens WHERE user_id = $1`, [
        session.user.id,
      ]);
      expect(rows[0]?.is_active).toBe(false);
    });

    it('requires authentication', async () => {
      await post('logout', { refreshToken: 'x' }).expect(401);
      await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
    });
  });

  it('never writes passwords or OTP codes to the logs', async () => {
    await flushBackgroundWork();
    const output = logs.text();
    expect(output.length).toBeGreaterThan(0);
    expect(output).not.toContain(PASSWORD);
    expect(output).not.toContain(NEW_PASSWORD);
    // Match whole 6-digit runs only: the same digits can occur by chance inside hex IDs.
    for (const { code } of emails.sent) {
      expect(output).not.toMatch(new RegExp(`(?<![0-9a-fA-F])${code}(?![0-9a-fA-F])`));
    }
  });
});
