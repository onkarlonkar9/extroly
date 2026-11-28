import { EXTROLY_API_PREFIX } from '@extroly/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';

/**
 * Apply app-wide HTTP settings. Shared by main.ts and the e2e tests so tests exercise the
 * exact production configuration.
 */
export function configureApp(app: NestExpressApplication): NestExpressApplication {
  app.useLogger(app.get(Logger));
  app.setGlobalPrefix(EXTROLY_API_PREFIX.replace(/^\//, ''));
  app.disable('x-powered-by');
  app.enableShutdownHooks();
  return app;
}
