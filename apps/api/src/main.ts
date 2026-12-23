import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';
import { APP_CONFIG } from './config/app-config.module';
import type { AppConfig } from './config/env.config';
import { loadLocalEnvFile } from './config/load-env-file';
import { RedisService } from './infrastructure/redis/redis.service';
import { RedisIoAdapter } from './modules/messaging/adapters/redis-io.adapter';
import { initSentry, closeSentry } from './infrastructure/monitoring/sentry';
import { PerformanceInterceptor } from './infrastructure/monitoring/performance.interceptor';

async function bootstrap(): Promise<void> {
  loadLocalEnvFile();

  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.forRoot({ env: process.env }),
    { bufferLogs: true, rawBody: true },
  );

  // Initialize Sentry BEFORE other middleware (to catch all errors)
  initSentry(app);

  // Apply performance monitoring to all routes
  app.useGlobalInterceptors(new PerformanceInterceptor());

  configureApp(app);

  const socketAdapter = new RedisIoAdapter(
    app,
    app.get(RedisService).client,
    app.get<AppConfig>(APP_CONFIG),
  );
  await socketAdapter.connectToRedis();
  app.useWebSocketAdapter(socketAdapter);

  const config = app.get<AppConfig>(APP_CONFIG);
  await app.listen(config.PORT);
  console.log(`[extroly-api] Listening on http://localhost:${config.PORT}/api/v1`);
  console.log(`[extroly-api] Health check: http://localhost:${config.PORT}/health`);
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('[extroly-api] SIGTERM received, shutting down gracefully...');
  await closeSentry();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('[extroly-api] SIGINT received, shutting down gracefully...');
  await closeSentry();
  process.exit(0);
});

bootstrap().catch((error: unknown) => {
  // The logger may not exist yet (for example on invalid env), so write directly to stderr.
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`[extroly-api] Failed to start.\n${message}\n`);
  process.exit(1);
});
