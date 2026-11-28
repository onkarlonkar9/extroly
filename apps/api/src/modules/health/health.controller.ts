import { Controller, Get } from '@nestjs/common';
import { ERROR_CODES } from '@extroly/contracts';
import { Public } from '../../common/decorators/public.decorator';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { RedisService } from '../../infrastructure/redis/redis.service';

export interface HealthStatus {
  status: 'ok';
  service: 'extroly-api';
  timestamp: string;
}

export type DependencyState = 'up' | 'down';

export interface ReadinessStatus extends HealthStatus {
  checks: { database: DependencyState; postgis: DependencyState; redis: DependencyState };
}

@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly database: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  /** Liveness: the process is serving HTTP. Does not touch dependencies. */
  @Get()
  getHealth(): HealthStatus {
    return { status: 'ok', service: 'extroly-api', timestamp: new Date().toISOString() };
  }

  /**
   * Readiness: PostgreSQL, PostGIS, and Redis all reachable. Returns 503 SERVICE_UNAVAILABLE
   * naming the failed checks otherwise. Never exposes connection strings or driver errors.
   */
  @Get('ready')
  async getReadiness(): Promise<ReadinessStatus> {
    const [db, redisUp] = await Promise.all([this.database.checkHealth(), this.redis.isHealthy()]);
    const checks = {
      database: db.database ? 'up' : 'down',
      postgis: db.postgis ? 'up' : 'down',
      redis: redisUp ? 'up' : 'down',
    } as const;

    const down = Object.entries(checks).filter(([, state]) => state === 'down');
    if (down.length > 0) {
      throw new DomainException(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'One or more dependencies are unavailable.',
        down.map(([field]) => ({ field, message: 'down' })),
      );
    }
    return { ...this.getHealth(), checks };
  }
}
