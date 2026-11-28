import { Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { APP_CONFIG } from '../../config/app-config.module';
import type { AppConfig } from '../../config/env.config';
import { createPgPool } from './pg-pool';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;

export interface DatabaseHealth {
  database: boolean;
  postgis: boolean;
}

/** Owns the PostgreSQL pool and the typed Drizzle client built on it. */
@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  readonly pool: Pool;
  readonly db: Database;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.pool = createPgPool(config);
    // An idle client can error (for example when PostgreSQL restarts). Without a listener
    // the 'error' event would crash the process.
    this.pool.on('error', (error) => {
      this.logger.warn({ err: error }, 'Idle PostgreSQL client error');
    });
    this.db = drizzle(this.pool, { schema });
  }

  /** Readiness probe: can we query, and is PostGIS installed? Never throws. */
  async checkHealth(): Promise<DatabaseHealth> {
    try {
      const result = await this.db.execute<{ postgis: string | null }>(
        sql`SELECT (SELECT extversion FROM pg_extension WHERE extname = 'postgis') AS postgis`,
      );
      return { database: true, postgis: Boolean(result.rows[0]?.postgis) };
    } catch {
      return { database: false, postgis: false };
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
