import pino from 'pino';
import { buildBaseLoggerOptions, LOG_REDACT_CENSOR } from '../src/common/logging/logger.options';
import { loadAppConfig } from '../src/config/env.config';
import { createLogCapture } from './support/create-test-app';
import { buildTestEnv } from './support/test-env';

describe('pino PII redaction', () => {
  const config = loadAppConfig(buildTestEnv({ LOG_LEVEL: 'info' }));

  it('never serializes sensitive fields in plaintext, at any nesting depth', () => {
    const capture = createLogCapture();
    const logger = pino(buildBaseLoggerOptions(config), capture.stream);

    logger.info(
      {
        email: 'priya.kulkarni@example.com',
        password: 'Sup3r$ecretPass',
        otp: '482913',
        dob: '1999-04-12',
        lat: 18.520431,
        lng: 73.856743,
        refreshToken: 'rt_live_7f3c9a',
        body: { currentPassword: 'Old$ecret1', newPassword: 'New$ecret2', token: 'tok_91ab' },
        user: { profile: { contact: { email: 'deep.nested@example.com' } } },
        activityId: 'b8f6c7de-2f4b-4d36-9a58-55c1f0f4c7a1',
      },
      'redaction probe',
    );

    const output = capture.text();
    const secrets = [
      'priya.kulkarni@example.com',
      'Sup3r$ecretPass',
      '482913',
      '1999-04-12',
      '18.520431',
      '73.856743',
      'rt_live_7f3c9a',
      'Old$ecret1',
      'New$ecret2',
      'tok_91ab',
      'deep.nested@example.com',
    ];
    for (const secret of secrets) {
      expect(output).not.toContain(secret);
    }

    const entry = JSON.parse(capture.lines[0] ?? '{}') as Record<string, unknown>;
    expect(entry.email).toBe(LOG_REDACT_CENSOR);
    expect((entry.body as Record<string, unknown>).currentPassword).toBe(LOG_REDACT_CENSOR);
    // Non-sensitive fields stay readable for debugging.
    expect(entry.activityId).toBe('b8f6c7de-2f4b-4d36-9a58-55c1f0f4c7a1');
    expect(entry.service).toBe('extroly-api');
  });

  it('is silent by default under NODE_ENV=test', () => {
    const capture = createLogCapture();
    const logger = pino(buildBaseLoggerOptions(loadAppConfig(buildTestEnv())), capture.stream);

    logger.info('should not appear');
    expect(capture.lines).toHaveLength(0);
  });
});
