import { loadAppConfig } from '../../../config/env.config';
import { loadLocalEnvFile } from '../../../config/load-env-file';
import { createPgPool } from '../pg-pool';
import { SEED_PASSWORD, USERS } from './pune-seed-data';
import { seedDatabase } from './seed';

/** `npm run db:seed`: upsert the synthetic Pune dataset into DATABASE_URL (never production). */
async function main(): Promise<void> {
  loadLocalEnvFile();
  const config = loadAppConfig(process.env);
  const pool = createPgPool(config);

  try {
    const { counts } = await seedDatabase(pool, { nodeEnv: config.NODE_ENV });
    process.stdout.write('Seeded synthetic Pune data. Row counts:\n');
    for (const [table, count] of Object.entries(counts)) {
      process.stdout.write(`  ${table.padEnd(26)} ${count}\n`);
    }
    process.stdout.write(
      `\nDEVELOPMENT ONLY: seed accounts (${USERS.map((u) => u.email).join(', ')})\n` +
        `sign in with the password "${SEED_PASSWORD}".\n`,
    );
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`[db:seed] ${message}\n`);
  process.exit(1);
});
