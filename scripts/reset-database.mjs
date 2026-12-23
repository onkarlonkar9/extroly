import { Pool } from 'pg';
import { readFileSync } from 'node:fs';

const envContent = readFileSync('apps/api/.env', 'utf8');
const envMatch = envContent.match(/^DATABASE_URL=(.+)$/m);
const DATABASE_URL = envMatch ? envMatch[1].trim() : null;

if (!DATABASE_URL) {
  console.error('DATABASE_URL not found in apps/api/.env');
  process.exit(1);
}

const pool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });

async function reset() {
  const client = await pool.connect();
  try {
    await client.query('DROP TABLE IF EXISTS schema_migrations CASCADE');
    await client.query('DROP SCHEMA public CASCADE');
    await client.query('CREATE SCHEMA public');
    await client.query('GRANT ALL ON SCHEMA public TO pg_database_owner');
    await client.query('GRANT ALL ON SCHEMA public TO public');
    console.log('Database reset complete. All tables dropped.');
  } finally {
    client.release();
    await pool.end();
  }
}

reset().catch((err) => {
  console.error('Reset failed:', err.message);
  process.exit(1);
});
