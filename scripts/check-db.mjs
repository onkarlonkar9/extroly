#!/usr/bin/env node
import pg from 'pg';

const client = new pg.Client(process.env.DATABASE_URL);

try {
  await client.connect();
  
  const tablesResult = await client.query(`
    SELECT tablename 
    FROM pg_tables 
    WHERE schemaname='public' 
    ORDER BY tablename
  `);
  
  console.log('\nExisting tables:');
  tablesResult.rows.forEach(row => console.log(`  - ${row.tablename}`));
  
  const migrationsResult = await client.query(`
    SELECT version, name, applied_at 
    FROM schema_migrations 
    ORDER BY applied_at
  `);
  
  console.log('\nApplied migrations:');
  migrationsResult.rows.forEach(row => {
    console.log(`  ✓ ${row.name}`);
  });
  
} catch (error) {
  console.error('Error:', error.message);
} finally {
  await client.end();
}
