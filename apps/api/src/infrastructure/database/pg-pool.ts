import { Pool } from 'pg';
import type { AppConfig } from '../../config/env.config';

/** Create the shared connection pool. Connections open lazily on first query. */
export function createPgPool(config: Pick<AppConfig, 'DATABASE_URL'>): Pool {
  return new Pool({
    connectionString: config.DATABASE_URL,
    application_name: 'extroly-api',
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    // Guards against runaway queries holding locks (TRD §15 targets <= 50 ms per query).
    statement_timeout: 15_000,
  });
}
