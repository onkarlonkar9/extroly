import { EXTROLY_API_PREFIX } from '@extroly/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { APP_CONFIG } from './config/app-config.module';
import type { AppConfig } from './config/env.config';

const LOCAL_WEB_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export function isCorsOriginAllowed(origin: string | undefined, config: AppConfig): boolean {
  const configuredOrigins = new Set(
    (config.CORS_ORIGINS ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
  );
  return (
    !origin ||
    configuredOrigins.has(origin) ||
    (config.NODE_ENV === 'development' && LOCAL_WEB_ORIGIN.test(origin))
  );
}

/**
 * Apply app-wide HTTP settings. Shared by main.ts and the e2e tests so tests exercise the
 * exact production configuration.
 */
export function configureApp(app: NestExpressApplication): NestExpressApplication {
  app.useLogger(app.get(Logger));
  app.setGlobalPrefix(EXTROLY_API_PREFIX.replace(/^\//, ''));
  app.disable('x-powered-by');
  const config = app.get<AppConfig>(APP_CONFIG);
  app.enableCors({
    origin: (origin, callback) => {
      callback(null, isCorsOriginAllowed(origin, config));
    },
  });
  app.enableShutdownHooks();
  return app;
}
