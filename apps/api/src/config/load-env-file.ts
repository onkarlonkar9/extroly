import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

function resolveApiRoot(): string {
  if (typeof __dirname !== 'undefined') {
    return resolve(__dirname, '..', '..');
  }
  const argvDir = process.argv[1] ? dirname(resolve(process.argv[1])) : null;
  const candidates = [
    process.cwd(),
    resolve(process.cwd(), 'apps', 'api'),
    ...(argvDir ? [resolve(argvDir, '..'), resolve(argvDir, '..', '..'), argvDir] : []),
  ];
  for (const dir of candidates) {
    if (existsSync(resolve(dir, 'migrations'))) {
      return dir;
    }
  }
  return process.cwd();
}

/** apps/api root, valid from both src/config (ts-jest) and dist/config (compiled). */
export const API_ROOT = resolveApiRoot();

/** Load apps/api/.env when present. Variables already set in the environment win. */
export function loadLocalEnvFile(): void {
  const envPath = resolve(API_ROOT, '.env');
  if (existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }
}
