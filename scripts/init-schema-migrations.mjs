#!/usr/bin/env node
import pg from 'pg';
import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { join } from 'path';

const client = new pg.Client(process.env.DATABASE_URL);

function checksumOf(sql) {
  return createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');
}

try {
  await client.connect();
  
  // Drop drizzle_migrations if it exists (we created it by mistake)
  await client.query('DROP TABLE IF EXISTS drizzle_migrations');
  
  // Create schema_migrations table (the correct one)
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version     VARCHAR(16) PRIMARY KEY,
      name        TEXT NOT NULL,
      checksum    CHAR(64) NOT NULL,
      applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  
  console.log('✓ Created schema_migrations table');
  
  // Mark migrations 0001 and 0002 as already applied (these tables exist)
  const appliedMigrations = [
    { version: '0001', name: '0001_extensions_ref.sql' },
    { version: '0002', name: '0002_identity_media.sql' }
  ];
  
  for (const { version, name } of appliedMigrations) {
    // Read the actual migration file to get correct checksum
    const sql = readFileSync(join('apps', 'api', 'migrations', name), 'utf8');
    const checksum = checksumOf(sql);
    
    await client.query(`
      INSERT INTO schema_migrations (version, name, checksum, applied_at)
      VALUES ($1, $2, $3, NOW())
      ON CONFLICT (version) DO NOTHING
    `, [version, name, checksum]);
    console.log(`✓ Marked ${name} as applied`);
  }
  
  console.log('\n✓ Migration tracking initialized');
  
} catch (error) {
  console.error('Error:', error.message);
  process.exit(1);
} finally {
  await client.end();
}
