#!/usr/bin/env node
import pg from 'pg';
import fs from 'fs';

const client = new pg.Client(process.env.DATABASE_URL);

try {
  await client.connect();
  
  // Export critical data counts
  const activities = await client.query('SELECT COUNT(*) FROM activities');
  const profiles = await client.query('SELECT COUNT(*) FROM profiles');
  const communities = await client.query('SELECT COUNT(*) FROM communities');
  
  const backup = {
    timestamp: new Date().toISOString(),
    tables: {
      activities: activities.rows[0].count,
      profiles: profiles.rows[0].count,
      communities: communities.rows[0].count
    }
  };
  
  fs.writeFileSync('database-backup-counts.json', JSON.stringify(backup, null, 2));
  console.log('Backup counts saved to database-backup-counts.json');
  console.log(JSON.stringify(backup, null, 2));
  
} catch (error) {
  console.error('Backup error:', error.message);
} finally {
  await client.end();
}
