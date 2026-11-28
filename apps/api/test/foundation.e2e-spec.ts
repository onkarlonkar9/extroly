import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpException,
  HttpStatus,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  ERROR_CODES,
  VerifyOtpSchema,
  type ApiErrorResponse,
  type ApiSuccessResponse,
  type VerifyOtpInput,
} from '@extroly/contracts';
import request from 'supertest';
import { z } from 'zod';
import { Public } from '../src/common/decorators/public.decorator';
import { DomainException } from '../src/common/exceptions/domain.exception';
import type { HealthStatus } from '../src/modules/health/health.controller';
import { createTestApp } from './support/create-test-app';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const EchoSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters.'),
  note: z.string().optional(),
  venue: z.object({ name: z.string() }).optional(),
});
type EchoInput = z.infer<typeof EchoSchema>;

const SearchQuerySchema = z.object({
  q: z.string().max(80),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
type SearchQuery = z.infer<typeof SearchQuerySchema>;

const INTERNAL_DETAIL = 'relation "users" does not exist (SELECT password_hash FROM users)';

/** Test-only routes exercising the global pipes, interceptor, and filter. */
@Public()
@Controller('__probe')
class ProbeController {
  @Post('echo')
  echo(@Body({ schema: EchoSchema }) body: EchoInput): EchoInput {
    return body;
  }

  @Post('verify-otp')
  verifyOtp(@Body({ schema: VerifyOtpSchema }) body: VerifyOtpInput): VerifyOtpInput {
    return body;
  }

  @Get('search')
  search(@Query({ schema: SearchQuerySchema }) query: SearchQuery): SearchQuery {
    return query;
  }

  @Get('activity-full')
  activityFull(): never {
    throw new DomainException(
      ERROR_CODES.ACTIVITY_FULL,
      'This activity has reached its participant limit.',
    );
  }

  @Get('unauthorized')
  unauthorized(): never {
    throw new UnauthorizedException('Your session has expired.');
  }

  @Get('forbidden')
  forbidden(): never {
    throw new ForbiddenException('You cannot edit this activity.');
  }

  @Get('rate-limited')
  rateLimited(): never {
    throw new HttpException('Too many requests. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
  }

  @Get('crash')
  crash(): never {
    throw new Error(INTERNAL_DETAIL);
  }
}

function errorOf(res: request.Response): ApiErrorResponse['error'] {
  const body = res.body as ApiErrorResponse;
  expect(body.success).toBe(false);
  expect(body.error.requestId).toBe(res.headers['x-request-id']);
  expect(Number.isNaN(Date.parse(body.error.timestamp))).toBe(false);
  return body.error;
}

describe('TASK-006 API foundation (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp({ controllers: [ProbeController] });
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /api/v1/health', () => {
    it('returns the canonical success envelope with a generated X-Request-Id', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
      const body = res.body as ApiSuccessResponse<HealthStatus>;

      expect(res.headers['x-request-id']).toMatch(UUID_REGEX);
      expect(res.headers['x-powered-by']).toBeUndefined();
      expect(body).toEqual({
        success: true,
        data: { status: 'ok', service: 'extroly-api', timestamp: expect.any(String) },
        meta: { requestId: res.headers['x-request-id'] },
      });
      expect(Number.isNaN(Date.parse(body.data.timestamp))).toBe(false);
    });

    it('echoes a valid client X-Request-Id and replaces an invalid one', async () => {
      const clientId = '0f8fad5b-d9cb-469f-a165-70867728950e';
      const echoed = await request(app.getHttpServer())
        .get('/api/v1/health')
        .set('X-Request-Id', clientId)
        .expect(200);
      expect(echoed.headers['x-request-id']).toBe(clientId);
      expect((echoed.body as ApiSuccessResponse<unknown>).meta.requestId).toBe(clientId);

      const replaced = await request(app.getHttpServer())
        .get('/api/v1/health')
        .set('X-Request-Id', 'not-a-uuid<script>')
        .expect(200);
      expect(replaced.headers['x-request-id']).toMatch(UUID_REGEX);
    });

    it('is served only under the /api/v1 prefix', async () => {
      await request(app.getHttpServer()).get('/health').expect(404);
    });

    it('returns a NOT_FOUND envelope for unknown /api/v1 routes', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/does-not-exist').expect(404);
      expect(errorOf(res).code).toBe(ERROR_CODES.NOT_FOUND);
    });
  });

  describe('validation and sanitization', () => {
    it('rejects unknown body fields (top-level and nested) with 400 details', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/__probe/echo')
        .send({
          title: 'Morning run',
          isAdmin: true,
          venue: { name: 'Osho Teerth Park', zip: '411001' },
        })
        .expect(400);

      const error = errorOf(res);
      expect(error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
      expect(error.details).toEqual(
        expect.arrayContaining([
          { field: 'isAdmin', message: 'Unknown field is not allowed.' },
          { field: 'venue.zip', message: 'Unknown field is not allowed.' },
        ]),
      );
    });

    it('rejects unknown fields on shared @extroly/contracts schemas', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/__probe/verify-otp')
        .send({ email: 'priya@example.com', otp: '482913', platform: 'ANDROID', role: 'ADMIN' })
        .expect(400);

      expect(errorOf(res).details).toEqual([
        { field: 'role', message: 'Unknown field is not allowed.' },
      ]);
    });

    it('accepts a valid contracts payload and returns the normalized value', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/__probe/verify-otp')
        .send({ email: '  Priya@Example.COM ', otp: '482913', platform: 'ANDROID' })
        .expect(201);

      expect((res.body as ApiSuccessResponse<VerifyOtpInput>).data).toEqual({
        email: 'priya@example.com',
        otp: '482913',
        platform: 'ANDROID',
      });
    });

    it('returns field-level details for invalid and missing values', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/__probe/echo')
        .send({ title: 'ab' })
        .expect(400);
      expect(errorOf(res).details).toEqual([
        { field: 'title', message: 'Title must be at least 3 characters.' },
      ]);

      const empty = await request(app.getHttpServer()).post('/api/v1/__probe/echo').expect(400);
      expect(errorOf(empty).details).toEqual([{ field: 'title', message: 'Required' }]);
    });

    it('strips <script> tags, HTML, and control characters before validation', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/__probe/echo')
        .send({
          title: '<script>alert(1)</script>Sunrise walk',
          note: 'Meet at <b>gate 2</b>\u0007\nBring water',
        })
        .expect(201);

      expect((res.body as ApiSuccessResponse<EchoInput>).data).toEqual({
        title: 'alert(1)Sunrise walk',
        note: 'Meet at gate 2\nBring water',
      });
    });

    it('sanitizes, validates, and coerces query parameters', async () => {
      const ok = await request(app.getHttpServer())
        .get('/api/v1/__probe/search')
        .query({ q: '<i>chess</i>', limit: '10' })
        .expect(200);
      expect((ok.body as ApiSuccessResponse<SearchQuery>).data).toEqual({ q: 'chess', limit: 10 });

      const tooMany = await request(app.getHttpServer())
        .get('/api/v1/__probe/search')
        .query({ q: 'chess', limit: '500' })
        .expect(400);
      expect(errorOf(tooMany).details[0]?.field).toBe('limit');

      const unknown = await request(app.getHttpServer())
        .get('/api/v1/__probe/search')
        .query({ q: 'chess', userId: 'someone-else' })
        .expect(400);
      expect(errorOf(unknown).details).toEqual([
        { field: 'userId', message: 'Unknown field is not allowed.' },
      ]);
    });

    it('rejects malformed JSON with a 400 envelope', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/__probe/echo')
        .set('Content-Type', 'application/json')
        .send('{"title": "Morning')
        .expect(400);

      const error = errorOf(res);
      expect(error.code).toBe(ERROR_CODES.BAD_REQUEST);
      expect(error.message).toBe('Request body contains invalid JSON.');
    });
  });

  describe('error envelopes', () => {
    it('formats DomainException with its shared code and HTTP status', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/__probe/activity-full')
        .expect(409);

      expect(errorOf(res)).toEqual({
        code: ERROR_CODES.ACTIVITY_FULL,
        message: 'This activity has reached its participant limit.',
        details: [],
        requestId: res.headers['x-request-id'],
        timestamp: expect.any(String),
      });
    });

    it.each([
      ['unauthorized', 401, ERROR_CODES.UNAUTHORIZED, 'Your session has expired.'],
      ['forbidden', 403, ERROR_CODES.FORBIDDEN, 'You cannot edit this activity.'],
      ['rate-limited', 429, ERROR_CODES.RATE_LIMITED, 'Too many requests. Try again later.'],
    ])('maps %s to %i %s', async (route, status, code, message) => {
      const res = await request(app.getHttpServer()).get(`/api/v1/__probe/${route}`).expect(status);
      const error = errorOf(res);
      expect(error.code).toBe(code);
      expect(error.message).toBe(message);
    });

    it('returns a generic 500 without stack traces or SQL details', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/__probe/crash').expect(500);
      const error = errorOf(res);

      expect(error.code).toBe(ERROR_CODES.INTERNAL_ERROR);
      expect(error.message).toBe('An unexpected error occurred. Please try again.');
      expect(res.text).not.toContain('SELECT');
      expect(res.text).not.toContain('password_hash');
      expect(res.text).not.toMatch(/\bat\s.+\.ts:\d+/);
      expect(res.text).not.toContain('stack');
    });
  });
});
