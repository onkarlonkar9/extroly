import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';
import { APP_CONFIG } from './config/app-config.module';
import type { AppConfig } from './config/env.config';
import { loadLocalEnvFile } from './config/load-env-file';

async function bootstrap(): Promise<void> {
  loadLocalEnvFile();

  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.forRoot({ env: process.env }),
    { bufferLogs: true },
  );
  configureApp(app);

  const config = app.get<AppConfig>(APP_CONFIG);
  await app.listen(config.PORT);
}

bootstrap().catch((error: unknown) => {
  // The logger may not exist yet (for example on invalid env), so write directly to stderr.
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`[extroly-api] Failed to start.\n${message}\n`);
  process.exit(1);
});
