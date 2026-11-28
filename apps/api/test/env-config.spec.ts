import { EnvValidationError, loadAppConfig } from '../src/config/env.config';
import { AppModule } from '../src/app.module';
import { buildTestEnv } from './support/test-env';

function problemsFor(env: NodeJS.ProcessEnv): string[] {
  try {
    loadAppConfig(env);
  } catch (error) {
    if (error instanceof EnvValidationError) {
      return [...error.problems];
    }
    throw error;
  }
  throw new Error('Expected loadAppConfig to throw EnvValidationError');
}

describe('environment config validation', () => {
  it('parses a valid env, coerces numbers, applies defaults, and freezes the result', () => {
    const config = loadAppConfig(buildTestEnv());

    expect(config.PORT).toBe(3999);
    expect(config.JWT_ACCESS_TTL_SEC).toBe(900);
    expect(config.JWT_REFRESH_TTL_DAYS).toBe(30);
    expect(config.DEFAULT_LAUNCH_CITY).toBe('pune');
    expect(Object.isFrozen(config)).toBe(true);
  });

  it('fails fast when DATABASE_URL is missing', () => {
    expect(problemsFor(buildTestEnv({ DATABASE_URL: undefined }))).toContain(
      'DATABASE_URL is required.',
    );
  });

  it('refuses to build AppModule (boot) when DATABASE_URL is missing', () => {
    expect(() => AppModule.forRoot({ env: buildTestEnv({ DATABASE_URL: undefined }) })).toThrow(
      /DATABASE_URL is required/,
    );
  });

  it('treats blank variables as missing', () => {
    expect(problemsFor(buildTestEnv({ REDIS_URL: '   ' }))).toContain('REDIS_URL is required.');
  });

  it('rejects connection URLs with the wrong protocol', () => {
    const problems = problemsFor(
      buildTestEnv({
        DATABASE_URL: 'mysql://u:p@localhost/db',
        REDIS_URL: 'http://localhost:6379',
      }),
    );

    expect(problems).toEqual(
      expect.arrayContaining([
        'DATABASE_URL must use one of: postgres://, postgresql://.',
        'REDIS_URL must use one of: redis://, rediss://.',
      ]),
    );
  });

  it('rejects short JWT secrets without echoing the secret value', () => {
    const weakSecret = 'weak-secret-value';
    const env = buildTestEnv({ JWT_ACCESS_SECRET: weakSecret });

    expect(problemsFor(env)).toContain('JWT_ACCESS_SECRET must be at least 32 characters.');
    expect(() => loadAppConfig(env)).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(weakSecret) }),
    );
  });

  it('requires EMAIL_API_KEY for real email providers only', () => {
    expect(() => loadAppConfig(buildTestEnv({ EMAIL_API_KEY: '' }))).not.toThrow();
    expect(problemsFor(buildTestEnv({ EMAIL_PROVIDER: 'resend' }))).toContain(
      'EMAIL_API_KEY is required when EMAIL_PROVIDER is "resend".',
    );
  });

  it('rejects .env.example placeholders and console email in production', () => {
    const problems = problemsFor(
      buildTestEnv({
        NODE_ENV: 'production',
        R2_SECRET_ACCESS_KEY: 'replace_with_r2_secret_access_key',
      }),
    );

    expect(problems).toEqual(
      expect.arrayContaining([
        'R2_SECRET_ACCESS_KEY still holds the .env.example placeholder value.',
        'EMAIL_PROVIDER "console" is not allowed in production.',
      ]),
    );
  });
});
