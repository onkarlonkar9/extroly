import { sql } from 'drizzle-orm';
import type { Database } from '../../src/infrastructure/database/database.service';

/**
 * Database cleanup utilities for tests
 * Ensures clean state before each test
 */
export class DatabaseCleanup {
  /**
   * Truncate all tables (use in beforeEach)
   * Preserves table structure, removes all data
   */
  static async truncateAll(db: Database): Promise<void> {
    await db.execute(sql`
      TRUNCATE TABLE 
        activity_participants,
        activities,
        messages,
        user_connections,
        community_members,
        communities,
        user_blocks,
        reports,
        notifications,
        user_interests,
        activity_categories,
        users
      CASCADE
    `);
  }

  /**
   * Truncate specific tables
   */
  static async truncate(db: Database, ...tables: string[]): Promise<void> {
    const tableList = tables.join(', ');
    await db.execute(sql.raw(`TRUNCATE TABLE ${tableList} CASCADE`));
  }

  /**
   * Reset sequences (auto-increment IDs)
   */
  static async resetSequences(db: Database): Promise<void> {
    // Most tables use UUIDs, but reset sequences if needed
    await db.execute(sql`
      SELECT setval(pg_get_serial_sequence('activity_categories', 'id'), 1, false)
    `);
  }

  /**
   * Delete all data but keep seed data (categories, etc.)
   */
  static async deleteUserData(db: Database): Promise<void> {
    await db.execute(sql`
      TRUNCATE TABLE 
        activity_participants,
        activities,
        messages,
        user_connections,
        community_members,
        communities,
        user_blocks,
        reports,
        notifications,
        user_interests,
        users
      CASCADE
    `);
    // Keep activity_categories (seed data)
  }
}
