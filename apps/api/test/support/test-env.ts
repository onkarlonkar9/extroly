/**
 * Integration tests use a dedicated `*_test` database. Override with TEST_DATABASE_URL /
 * TEST_REDIS_URL; the defaults match the local Docker setup in apps/api/README.md.
 */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://extroly:extroly_dev_pass@localhost:5432/extroly_test';
export const TEST_REDIS_URL = process.env.TEST_REDIS_URL ?? 'redis://localhost:6379';

/** A complete, valid test environment. Pass `{ KEY: undefined }` to remove a variable. */
export function buildTestEnv(overrides: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  return {
    NODE_ENV: 'test',
    PORT: '3999',
    DATABASE_URL: TEST_DATABASE_URL,
    REDIS_URL: TEST_REDIS_URL,
    JWT_ACCESS_SECRET: 'test-access-secret-0123456789abcdefghijkl',
    JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789abcdefghijk',
    EMAIL_PROVIDER: 'console',
    EMAIL_FROM: 'noreply@extroly.local',
    R2_ACCOUNT_ID: 'test-account',
    R2_BUCKET_NAME: 'extroly-test-media',
    R2_ACCESS_KEY_ID: 'test-access-key',
    R2_SECRET_ACCESS_KEY: 'test-secret-key',
    R2_PUBLIC_BASE_URL: 'https://media-test.extroly.local',
    ...overrides,
  };
}
