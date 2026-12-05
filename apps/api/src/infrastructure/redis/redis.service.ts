import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { Redis } from 'ioredis';
import { APP_CONFIG } from '../../config/app-config.module';
import type { AppConfig } from '../../config/env.config';
import { redisKeyPrefix } from './redis-keys';

const READY_WAIT_MS = 2_000;

/**
 * Owns the shared ioredis client. Commands fail fast instead of queueing while Redis is down
 * (`enableOfflineQueue: false`), so callers can apply their fail-open or fail-closed policy
 * immediately rather than hanging a request.
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private errorLogged = false;
  readonly client: Redis;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    // Parse Upstash Redis URL if it's an HTTPS URL
    const redisUrl = config.REDIS_URL;
    const isUpstash = redisUrl.startsWith('https://');
    
    if (isUpstash) {
      // Upstash Redis - use REST API compatible mode
      // Extract host from URL
      const url = new URL(redisUrl);
      this.client = new Redis({
        host: url.hostname,
        port: 443,
        tls: {},
        password: process.env.UPSTASH_REDIS_REST_TOKEN,
        keyPrefix: redisKeyPrefix(config.NODE_ENV),
        connectionName: 'extroly-api',
        enableOfflineQueue: false,
        maxRetriesPerRequest: 1,
        connectTimeout: 5_000,
        commandTimeout: 3_000,
        retryStrategy: (attempt) => Math.min(attempt * 200, 2_000),
      });
    } else {
      // Local or standard Redis URL
      this.client = new Redis(redisUrl, {
        keyPrefix: redisKeyPrefix(config.NODE_ENV),
        connectionName: 'extroly-api',
        enableOfflineQueue: false,
        maxRetriesPerRequest: 1,
        connectTimeout: 2_000,
        commandTimeout: 1_000,
        retryStrategy: (attempt) => Math.min(attempt * 200, 2_000),
      });
    }

    // Without an 'error' listener ioredis would crash the process. Log once per outage.
    this.client.on('error', (error: Error) => {
      if (!this.errorLogged) {
        this.errorLogged = true;
        this.logger.warn({ err: error }, 'Redis connection error; retrying in the background');
      }
    });
    this.client.on('ready', () => {
      if (this.errorLogged) {
        this.logger.log('Redis connection restored');
      }
      this.errorLogged = false;
    });
  }

  /** Give the first connection a moment so early requests don't fail; never blocks boot. */
  async onModuleInit(): Promise<void> {
    if (this.client.status === 'ready') {
      return;
    }
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, READY_WAIT_MS);
      this.client.once('ready', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  /** Readiness probe. Never throws. */
  async isHealthy(): Promise<boolean> {
    try {
      return (await this.client.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.status === 'ready') {
      await this.client.quit().catch(() => this.client.disconnect());
    } else {
      this.client.disconnect();
    }
  }
}
