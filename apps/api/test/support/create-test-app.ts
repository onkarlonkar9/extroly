import type { Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap';
import { buildTestEnv } from './test-env';

export interface LogCapture {
  stream: { write: (line: string) => void };
  lines: string[];
  text: () => string;
}

/** In-memory pino destination so tests can assert on exactly what would be logged. */
export function createLogCapture(): LogCapture {
  const lines: string[] = [];
  return {
    stream: { write: (line: string) => void lines.push(line) },
    lines,
    text: () => lines.join(''),
  };
}

export interface TestAppOptions {
  env?: NodeJS.ProcessEnv;
  logCapture?: LogCapture;
  controllers?: Type<unknown>[];
  /** Replace providers by token, e.g. the email sender. */
  overrides?: { token: string | symbol | Type<unknown>; value: unknown }[];
}

/** Boot the real AppModule with the production HTTP configuration from bootstrap.ts. */
export async function createTestApp(options: TestAppOptions = {}): Promise<NestExpressApplication> {
  let builder = Test.createTestingModule({
    imports: [
      AppModule.forRoot({
        env: options.env ?? buildTestEnv(),
        logDestination: options.logCapture?.stream,
      }),
    ],
    controllers: options.controllers ?? [],
  });
  for (const { token, value } of options.overrides ?? []) {
    builder = builder.overrideProvider(token).useValue(value);
  }
  const moduleRef = await builder.compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>({ bufferLogs: true });
  configureApp(app);
  await app.init();
  return app;
}
