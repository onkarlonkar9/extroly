import { ERROR_CODES, type ApiErrorResponse, type ApiSuccessResponse } from '@extroly/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';
import type { Redis } from 'ioredis';
import type { Pool } from 'pg';
import request from 'supertest';
import {
  ACCESS_TOKEN_AUDIENCE,
  ACCESS_TOKEN_ISSUER,
  signAccessToken,
} from '../../src/common/auth/access-token';
import { RateLimiterService } from '../../src/infrastructure/redis/rate-limiter.service';
import { RedisKeys } from '../../src/infrastructure/redis/redis-keys';
import { RedisService } from '../../src/infrastructure/redis/redis.service';
import type { ReadinessStatus } from '../../src/modules/health/health.controller';
import { createTestApp } from '../support/create-test-app';
import { buildTestEnv } from '../support/test-env';
import { GuardProbeController } from './support/guard-probe.controller';
import {
  clearTestRedisKeys,
  freshMigratedDatabase,
  insertSession,
  insertUser,
  rawTestRedis,
  scanKeys,
  type TestUserInput,
} from './support/integration-db';

jest.setTimeout(30_000);

const env = buildTestEnv();
const SECRET = env.JWT_ACCESS_SECRET as string;

function errorCode(res: request.Response): string {
  return (res.body as ApiErrorResponse).error.code;
}

describe('TASK-007 guards against real PostgreSQL and Redis', () => {
  let pool: Pool;
  let redis: Redis;
  let app: NestExpressApplication;

  beforeAll(async () => {
    ({ pool } = await freshMigratedDatabase());
    redis = rawTestRedis();
    await redis.connect();
    await clearTestRedisKeys(redis);
    app = await createTestApp({ env, controllers: [GuardProbeController] });
  });

  afterAll(async () => {
    await app?.close();
    await clearTestRedisKeys(redis);
    redis.disconnect();
    await pool.end();
  });

  /** Create a user with an active session and return a valid access token for it. */
  async function tokenFor(input: TestUserInput = {}, jti?: string) {
    const userId = await insertUser(pool, input);
    const sessionFamilyId = await insertSession(pool, userId);
    const token = await signAccessToken({
      userId,
      sessionFamilyId,
      secret: SECRET,
      ttlSec: 900,
      jti,
    });
    return { userId, token };
  }

  const get = (path: string, token?: string) => {
    const req = request(app.getHttpServer()).get(`/api/v1/__guards${path}`);
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  describe('GET /api/v1/health/ready', () => {
    it('reports PostgreSQL, PostGIS, and Redis as up without auth', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/health/ready').expect(200);
      expect((res.body as ApiSuccessResponse<ReadinessStatus>).data.checks).toEqual({
        database: 'up',
        postgis: 'up',
        redis: 'up',
      });
      expect(res.text).not.toContain('postgresql://');
    });
  });

  describe('JwtAuthGuard', () => {
    it('requires a bearer token on routes that are not @Public()', async () => {
      const res = await get('/me').expect(401);
      expect(errorCode(res)).toBe(ERROR_CODES.UNAUTHORIZED);
    });

    it('accepts a valid token and exposes the caller via @CurrentUser()', async () => {
      const { userId, token } = await tokenFor();
      const res = await get('/me', token).expect(200);
      expect((res.body as ApiSuccessResponse<unknown>).data).toEqual({
        id: userId,
        role: 'MEMBER',
      });
    });

    it.each([
      ['garbage', 'not-a-jwt'],
      ['a token signed with another secret', 'other'],
      ['an expired token', 'expired'],
      ['an HS512 token', 'hs512'],
    ])('rejects %s with 401 TOKEN_INVALID', async (_label, kind) => {
      const userId = await insertUser(pool);
      const now = Math.floor(Date.now() / 1000);
      const base = () =>
        new SignJWT({ sid: randomUUID() })
          .setSubject(userId)
          .setJti(randomUUID())
          .setIssuer(ACCESS_TOKEN_ISSUER)
          .setAudience(ACCESS_TOKEN_AUDIENCE)
          .setIssuedAt(now - 1000);
      const key = (secret: string) => new TextEncoder().encode(secret);

      const tokens: Record<string, () => Promise<string>> = {
        'not-a-jwt': async () => 'abc.def.ghi',
        other: () =>
          base()
            .setProtectedHeader({ alg: 'HS256' })
            .setExpirationTime(now + 900)
            .sign(key('another-secret-0123456789abcdefghijklmnop')),
        expired: () =>
          base()
            .setProtectedHeader({ alg: 'HS256' })
            .setExpirationTime(now - 60)
            .sign(key(SECRET)),
        hs512: () =>
          base()
            .setProtectedHeader({ alg: 'HS512' })
            .setExpirationTime(now + 900)
            .sign(key(SECRET)),
      };

      const res = await get('/me', await tokens[kind]?.()).expect(401);
      expect(errorCode(res)).toBe(ERROR_CODES.TOKEN_INVALID);
    });

    it('rejects a token whose jti is on the Redis denylist', async () => {
      const jti = randomUUID();
      const { token } = await tokenFor({}, jti);
      await get('/me', token).expect(200);

      await app.get(RedisService).client.set(RedisKeys.revokedJti(jti), '1', 'EX', 900);
      // The key lands under the environment namespace.
      expect(await redis.exists(`extroly:test:auth:revoked:jti:${jti}`)).toBe(1);

      const res = await get('/me', token).expect(401);
      expect(errorCode(res)).toBe(ERROR_CODES.TOKEN_INVALID);
    });

    it('rejects a valid token for a user that does not exist', async () => {
      const token = await signAccessToken({
        userId: randomUUID(),
        sessionFamilyId: randomUUID(),
        secret: SECRET,
        ttlSec: 900,
      });
      const res = await get('/me', token).expect(401);
      expect(errorCode(res)).toBe(ERROR_CODES.TOKEN_INVALID);
    });

    it.each([
      [{ status: 'UNVERIFIED' }, 403, ERROR_CODES.EMAIL_UNVERIFIED],
      [
        { status: 'SUSPENDED', suspendedUntil: new Date(Date.now() + 3_600_000) },
        403,
        ERROR_CODES.ACCOUNT_SUSPENDED,
      ],
      [{ status: 'SUSPENDED', suspendedUntil: null }, 403, ERROR_CODES.ACCOUNT_SUSPENDED],
      [{ status: 'BANNED' }, 403, ERROR_CODES.ACCOUNT_BANNED],
      [{ status: 'DELETED', deletedAt: new Date() }, 403, ERROR_CODES.ACCOUNT_DELETED],
    ] as const)('blocks %o with %i %s', async (input, status, code) => {
      const { token } = await tokenFor(input);
      const res = await get('/me', token).expect(status);
      expect(errorCode(res)).toBe(code);
    });

    it('lets a user through once their suspension has lapsed', async () => {
      const { token } = await tokenFor({
        status: 'SUSPENDED',
        suspendedUntil: new Date(Date.now() - 60_000),
      });
      await get('/me', token).expect(200);
    });

    it('applies a ban immediately, without waiting for the token to expire', async () => {
      const { userId, token } = await tokenFor();
      await get('/me', token).expect(200);
      await pool.query(`UPDATE users SET status = 'BANNED' WHERE id = $1`, [userId]);
      await get('/me', token).expect(403);
    });
  });

  describe('RolesGuard', () => {
    it.each([
      ['MEMBER', 403],
      ['COMMUNITY_ADMIN', 403],
      ['MODERATOR', 200],
      ['ADMIN', 200],
    ])('%s gets %i on a MODERATOR/ADMIN route', async (role, status) => {
      const { token } = await tokenFor({ role });
      const res = await get('/moderation', token).expect(status);
      if (status === 403) {
        expect(errorCode(res)).toBe(ERROR_CODES.FORBIDDEN);
      }
    });

    it('uses the role from the database, so a demotion applies immediately', async () => {
      const { userId, token } = await tokenFor({ role: 'MODERATOR' });
      await get('/moderation', token).expect(200);
      await pool.query(`UPDATE users SET role = 'MEMBER' WHERE id = $1`, [userId]);
      await get('/moderation', token).expect(403);
    });
  });

  describe('RateLimitGuard', () => {
    it('returns 429 RATE_LIMITED with Retry-After once the limit is exceeded', async () => {
      await get('/limited').expect(200);
      await get('/limited').expect(200);
      const res = await get('/limited').expect(429);

      expect(errorCode(res)).toBe(ERROR_CODES.RATE_LIMITED);
      const retryAfter = Number(res.headers['retry-after']);
      expect(retryAfter).toBeGreaterThanOrEqual(1);
      expect(retryAfter).toBeLessThanOrEqual(60);
    });

    it('stores counters under hashed identifiers, never raw IPs', async () => {
      const keys = await scanKeys(redis, 'extroly:test:rl:test:probe:*');
      expect(keys).toHaveLength(1);
      expect(keys[0]).toMatch(/^extroly:test:rl:test:probe:ip:[0-9a-f]{32}$/);
    });

    it('counts per user when configured with by: "user"', async () => {
      const first = await tokenFor();
      const second = await tokenFor();

      await get('/limited-per-user', first.token).expect(200);
      await get('/limited-per-user', first.token).expect(429);
      await get('/limited-per-user', second.token).expect(200);
    });
  });

  describe('RateLimiterService sliding window', () => {
    it('resets once the window has passed', async () => {
      const limiter = app.get(RateLimiterService);
      const id = randomUUID();

      expect((await limiter.consume('test:window', id, 2, 1000)).allowed).toBe(true);
      expect((await limiter.consume('test:window', id, 2, 1000)).allowed).toBe(true);
      const blocked = await limiter.consume('test:window', id, 2, 1000);
      expect(blocked).toMatchObject({ allowed: false, remaining: 0 });
      expect(blocked.retryAfterMs).toBeGreaterThan(0);
      expect(blocked.retryAfterMs).toBeLessThanOrEqual(1000);

      await new Promise((resolve) => setTimeout(resolve, 1_100));
      expect((await limiter.consume('test:window', id, 2, 1000)).allowed).toBe(true);
    });

    it('is atomic under concurrent requests', async () => {
      const limiter = app.get(RateLimiterService);
      const id = randomUUID();
      const results = await Promise.all(
        Array.from({ length: 20 }, () => limiter.consume('test:race', id, 5, 60_000)),
      );
      expect(results.filter((result) => result.allowed)).toHaveLength(5);
    });
  });
});
