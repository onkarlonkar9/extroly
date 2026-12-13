#!/usr/bin/env node
import pg from 'pg';

const client = new pg.Client(process.env.DATABASE_URL);

try {
  await client.connect();
  
  const tables = ['users', 'activities', 'profiles', 'communities'];
  
  console.log('\nData counts:');
  for (const table of tables) {
    try {
      const result = await client.query(`SELECT COUNT(*) FROM ${table}`);
      console.log(`  ${table}: ${result.rows[0].count} rows`);
    } catch (err) {
      console.log(`  ${table}: error - ${err.message}`);
    }
  }
  
} catch (error) {
  console.error('Error:', error.message);
} finally {
  await client.end();
}
