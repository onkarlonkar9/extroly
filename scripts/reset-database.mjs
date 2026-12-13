#!/usr/bin/env node
import pg from 'pg';

const client = new pg.Client(process.env.DATABASE_URL);

console.log('⚠️  WARNING: This will DROP ALL TABLES in the database!');
console.log('Proceeding in 2 seconds...\n');

await new Promise(resolve => setTimeout(resolve, 2000));

try {
  await client.connect();
  console.log('✓ Connected to database');
  
  // Drop schema cascade (removes all tables)
  console.log('\n🗑️  Dropping public schema...');
  await client.query('DROP SCHEMA IF EXISTS public CASCADE');
  console.log('✓ Schema dropped');
  
  // Recreate schema
  console.log('\n🔨 Creating fresh public schema...');
  await client.query('CREATE SCHEMA public');
  console.log('✓ Schema created');
  
  // Grant permissions
  console.log('\n🔐 Granting permissions...');
  await client.query('GRANT ALL ON SCHEMA public TO neondb_owner');
  await client.query('GRANT ALL ON SCHEMA public TO PUBLIC');
  console.log('✓ Permissions granted');
  
  console.log('\n✅ Database reset complete!');
  console.log('Next step: Run migrations with: npm run db:migrate --workspace=@extroly/api');
  
} catch (error) {
  console.error('\n❌ Error:', error.message);
  process.exit(1);
} finally {
  await client.end();
}
