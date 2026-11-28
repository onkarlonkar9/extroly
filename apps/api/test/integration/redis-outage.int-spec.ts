import { ERROR_CODES, type ApiErrorResponse } from '@extroly/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Pool } from 'pg';
import request from 'supertest';
import { signAccessToken } from '../../src/common/auth/access-token';
import { OtpService } from '../../src/modules/auth/otp.service';
import { createTestApp } from '../support/create-test-app';
import { buildTestEnv } from '../support/test-env';
import { GuardProbeController } from './support/guard-probe.controller';
import { freshMigratedDatabase, insertSession, insertUser } from './support/integration-db';

jest.setTimeout(30_000);

// Nothing listens on this port, so every Redis command fails immediately.
const env = buildTestEnv({ REDIS_URL: 'redis://127.0.0.1:6390' });
const SECRET = env.JWT_ACCESS_SECRET as string;

function errorOf(res: request.Response): ApiErrorResponse['error'] {
  return (res.body as ApiErrorResponse).error;
}

describe('Behavior while Redis is down', () => {
  let pool: Pool;
  let app: NestExpressApplication;

  beforeAll(async () => {
    ({ pool } = await freshMigratedDatabase());
    app = await createTestApp({ env, controllers: [GuardProbeController] });
  });

  afterAll(async () => {
    await app?.close();
    await pool.end();
  });

  const get = (path: string, token?: string) => {
    const req = request(app.getHttpServer()).get(path);
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  it('reports redis as down on the readiness probe (503) but stays live', async () => {
    await get('/api/v1/health').expect(200);
    const res = await get('/api/v1/health/ready').expect(503);
    expect(errorOf(res)).toMatchObject({
      code: ERROR_CODES.SERVICE_UNAVAILABLE,
      details: [{ field: 'redis', message: 'down' }],
    });
  });

  it('fails closed on rate-limited routes by default', async () => {
    const res = await get('/api/v1/__guards/limited').expect(503);
    expect(errorOf(res).code).toBe(ERROR_CODES.SERVICE_UNAVAILABLE);
  });

  it('fails open on routes marked failOpen', async () => {
    await get('/api/v1/__guards/limited-fail-open').expect(200);
  });

  it('fails closed on sign-up, OTP, and login instead of skipping verification', async () => {
    const before = (await pool.query('SELECT COUNT(*) AS c FROM users')).rows[0]?.c;
    const post = (path: string, body: object) =>
      request(app.getHttpServer()).post(`/api/v1/auth/${path}`).send(body);

    const register = await post('register', {
      fullName: 'Neha Kulkarni',
      email: 'outage@example.in',
      password: 'Sunrise!Walk26',
      dob: '1995-06-01',
      neighborhoodId: '00000000-0000-4000-8000-000000000000',
      acceptedTerms: true,
    }).expect(503);
    expect(errorOf(register).code).toBe(ERROR_CODES.SERVICE_UNAVAILABLE);
    await post('verify-otp', { email: 'outage@example.in', otp: '123456', platform: 'IOS' }).expect(
      503,
    );
    await post('login', { email: 'outage@example.in', password: 'x', platform: 'IOS' }).expect(503);
    expect((await pool.query('SELECT COUNT(*) AS c FROM users')).rows[0]?.c).toBe(before);

    const otp = app.get(OtpService);
    await expect(otp.issue('VERIFY_EMAIL', 'outage@example.in')).rejects.toMatchObject({
      code: ERROR_CODES.SERVICE_UNAVAILABLE,
    });
    await expect(otp.verify('VERIFY_EMAIL', 'outage@example.in', '123456')).rejects.toMatchObject({
      code: ERROR_CODES.SERVICE_UNAVAILABLE,
    });
  });

  it('falls back to the session table for revocation checks', async () => {
    const userId = await insertUser(pool);
    const activeFamily = await insertSession(pool, userId);
    const revokedFamily = await insertSession(pool, userId, { revoked: true });
    const sign = (sessionFamilyId: string) =>
      signAccessToken({ userId, sessionFamilyId, secret: SECRET, ttlSec: 900 });

    await get('/api/v1/__guards/me', await sign(activeFamily)).expect(200);

    const revoked = await get('/api/v1/__guards/me', await sign(revokedFamily)).expect(401);
    expect(errorOf(revoked).code).toBe(ERROR_CODES.TOKEN_INVALID);
  });
});
