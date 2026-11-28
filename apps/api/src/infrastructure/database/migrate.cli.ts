import { loadAppConfig } from '../../config/env.config';
import { loadLocalEnvFile } from '../../config/load-env-file';
import { runMigrations } from './migrator';
import { createPgPool } from './pg-pool';

/** `npm run db:migrate`: apply pending migrations to DATABASE_URL. */
async function main(): Promise<void> {
  loadLocalEnvFile();
  const config = loadAppConfig(process.env);
  const pool = createPgPool(config);

  try {
    const { applied, alreadyApplied } = await runMigrations(pool);
    for (const name of alreadyApplied) {
      process.stdout.write(`  = ${name} (already applied)\n`);
    }
    for (const name of applied) {
      process.stdout.write(`  + ${name}\n`);
    }
    process.stdout.write(
      applied.length > 0
        ? `Applied ${applied.length} migration(s).\n`
        : 'Database schema is up to date.\n',
    );
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`[db:migrate] ${message}\n`);
  process.exit(1);
});
