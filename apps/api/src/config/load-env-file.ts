import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/** apps/api root, valid from both src/config (ts-jest) and dist/config (compiled). */
export const API_ROOT = resolve(__dirname, '..', '..');

/** Load apps/api/.env when present. Variables already set in the environment win. */
export function loadLocalEnvFile(): void {
  const envPath = resolve(API_ROOT, '.env');
  if (existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }
}
