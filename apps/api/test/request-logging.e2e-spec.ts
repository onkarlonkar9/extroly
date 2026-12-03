import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { Public } from '../src/common/decorators/public.decorator';
import { createLogCapture, createTestApp } from './support/create-test-app';
import { buildTestEnv } from './support/test-env';

/*
 * Kept in its own file on purpose: nestjs-pino builds one process-wide pino-http instance on
 * first use, so the first app booted in a test file decides the log level and destination.
 * Jest gives every test file a fresh module registry.
 */

@Public()
@Controller('__probe')
class CrashController {
  @Get('crash')
  crash(): never {
    throw new Error('relation "users" does not exist');
  }
}

describe('TASK-006 request logging (e2e)', () => {
  const capture = createLogCapture();
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp({
      env: buildTestEnv({ LOG_LEVEL: 'info' }),
      logCapture: capture,
      controllers: [CrashController],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    capture.lines.length = 0;
  });

  async function flushLogs(): Promise<void> {
    await new Promise((resolve) => setImmediate(resolve));
  }

  it('logs the request ID but never tokens, cookies, or query-string coordinates', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .query({ lat: '18.520431', lng: '73.856743' })
      .set('Authorization', 'Bearer eyJhbGciOi.secret-access-token.sig')
      .set('Cookie', 'session=cookie-secret-value')
      .expect(200);
    await flushLogs();

    const output = capture.text();
    expect(output).toContain(`"requestId":"${res.headers['x-request-id'] as string}"`);
    expect(output).toContain('"url":"/api/v1/health"');
    for (const secret of ['secret-access-token', 'cookie-secret-value', '18.520431', '73.856743']) {
      expect(output).not.toContain(secret);
    }
  });

  it('logs unexpected errors with stack frames server-side without message text, tagged with request ID', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/__probe/crash').expect(500);
    await flushLogs();

    const output = capture.text();
    expect(res.text).not.toContain('relation "users"');
    expect(output).not.toContain('relation');
    expect(output).toContain('CrashController');
    expect(output).toContain('"type":"Error"');
    expect(output).toContain(res.headers['x-request-id'] as string);
    expect(output).toContain('"level":50');
  });
});
