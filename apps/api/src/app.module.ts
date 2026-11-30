import {
  type DynamicModule,
  type MiddlewareConsumer,
  Module,
  type NestModule,
  RequestMethod,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { LoggerModule } from 'nestjs-pino';
import { ScheduleModule } from '@nestjs/schedule';
import type { DestinationStream } from 'pino';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { buildPinoHttpOptions } from './common/logging/logger.options';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { SanitizeTextPipe } from './common/pipes/sanitize-text.transform';
import { SchemaValidationPipe } from './common/pipes/schema-validation.pipe';
import { GuardsModule } from './common/guards/guards.module';
import { AppConfigModule } from './config/app-config.module';
import { loadAppConfig } from './config/env.config';
import { DatabaseModule } from './infrastructure/database/database.module';
import { RedisModule } from './infrastructure/redis/redis.module';
import { DOMAIN_MODULES } from './modules/domain-modules';
import { HealthModule } from './modules/health/health.module';

export interface AppModuleOptions {
  /** Raw environment variables. Validated synchronously, so a bad env fails before boot. */
  env: NodeJS.ProcessEnv;
  /** Optional log sink (tests capture output here); defaults to stdout. */
  logDestination?: DestinationStream;
}

@Module({})
export class AppModule implements NestModule {
  static forRoot(options: AppModuleOptions): DynamicModule {
    const config = loadAppConfig(options.env);
    const pinoHttp = buildPinoHttpOptions(config);

    return {
      module: AppModule,
      imports: [
        AppConfigModule.forRoot(config),
        LoggerModule.forRoot({
          pinoHttp: options.logDestination ? [pinoHttp, options.logDestination] : pinoHttp,
        }),
        DatabaseModule,
        RedisModule,
        GuardsModule,
        EventEmitterModule.forRoot(),
        ScheduleModule.forRoot(),
        HealthModule,
        ...DOMAIN_MODULES,
      ],
      providers: [
        // Global pipes run in registration order: sanitize first, then validate.
        { provide: APP_PIPE, useClass: SanitizeTextPipe },
        { provide: APP_PIPE, useClass: SchemaValidationPipe },
        { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    };
  }

  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes({ path: '{*splat}', method: RequestMethod.ALL });
  }
}
