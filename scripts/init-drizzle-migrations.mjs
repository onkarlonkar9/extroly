#!/usr/bin/env node
import pg from 'pg';

const client = new pg.Client(process.env.DATABASE_URL);

try {
  await client.connect();
  
  // Create drizzle_migrations table
  await client.query(`
    CREATE TABLE IF NOT EXISTS drizzle_migrations (
      id SERIAL PRIMARY KEY,
      migration_name VARCHAR(255) NOT NULL UNIQUE,
      applied_at TIMESTAMP DEFAULT NOW()
    )
  `);
  
  console.log('✓ Created drizzle_migrations table');
  
  // Mark migrations 0001 and 0002 as already applied (these tables exist)
  const appliedMigrations = [
    '0001_extensions_ref.sql',
    '0002_identity_media.sql'
  ];
  
  for (const migration of appliedMigrations) {
    await client.query(`
      INSERT INTO drizzle_migrations (migration_name, applied_at)
      VALUES ($1, NOW())
      ON CONFLICT (migration_name) DO NOTHING
    `, [migration]);
    console.log(`✓ Marked ${migration} as applied`);
  }
  
  console.log('\n✓ Migration tracking initialized');
  
} catch (error) {
  console.error('Error:', error.message);
  process.exit(1);
} finally {
  await client.end();
}
