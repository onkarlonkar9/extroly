import type { InferInsertModel } from 'drizzle-orm';
import type { Database } from '../../src/infrastructure/database/database.service';
import { users, userProfiles } from '../../src/infrastructure/database/schema/identity.schema';

export interface UserFactoryOptions {
  displayName?: string;
  email?: string;
  bio?: string | null;
  status?: 'UNVERIFIED' | 'ACTIVE' | 'SUSPENDED' | 'BANNED' | 'DELETED';
  neighborhoodId?: string | null;
}

type UserInsert = InferInsertModel<typeof users>;
type UserProfileInsert = InferInsertModel<typeof userProfiles>;

/**
 * Factory for creating test users with profiles
 * Uses realistic Indian names and emails
 */
export class UserFactory {
  private static counter = 0;

  /**
   * Build user + profile objects without persisting
   */
  static build(overrides?: UserFactoryOptions): { user: UserInsert; profile: Omit<UserProfileInsert, 'userId'> } {
    this.counter++;
    const baseEmail = `user${this.counter}@extroly.test`;
    const now = new Date();

    const user: UserInsert = {
      email: overrides?.email ?? baseEmail,
      status: overrides?.status ?? 'ACTIVE',
      tosAcceptedAt: now,
      privacyAcceptedAt: now,
    };

    const profile: Omit<UserProfileInsert, 'userId'> = {
      displayName: overrides?.displayName ?? `Test User ${this.counter}`,
      bio: overrides?.bio ?? null,
      neighborhoodId: overrides?.neighborhoodId ?? null,
    };

    return { user, profile };
  }

  /**
   * Create a user with profile in the database
   */
  static async create(db: Database, overrides?: UserFactoryOptions) {
    const { user: userData, profile: profileData } = this.build(overrides);

    // Insert user first
    const [user] = await db.insert(users).values(userData).returning();
    if (!user) throw new Error('Failed to create user');

    // Then insert profile
    const [profile] = await db
      .insert(userProfiles)
      .values({ ...profileData, userId: user.id })
      .returning();

    return { ...user, profile };
  }

  /**
   * Create multiple users with profiles
   */
  static async createMany(db: Database, count: number, overrides?: UserFactoryOptions) {
    const results = [];
    for (let i = 0; i < count; i++) {
      results.push(await this.create(db, overrides));
    }
    return results;
  }

  /**
   * Create a user with specific display name
   */
  static async createWithDisplayName(db: Database, displayName: string) {
    return this.create(db, { displayName });
  }

  /**
   * Create a suspended user
   */
  static async createSuspended(db: Database, overrides?: UserFactoryOptions) {
    return this.create(db, { ...overrides, status: 'SUSPENDED' });
  }

  /**
   * Create a deleted user
   */
  static async createDeleted(db: Database, overrides?: UserFactoryOptions) {
    return this.create(db, { ...overrides, status: 'DELETED' });
  }

  /**
   * Create an unverified user (just signed up)
   */
  static async createUnverified(db: Database, overrides?: UserFactoryOptions) {
    return this.create(db, { ...overrides, status: 'UNVERIFIED' });
  }

  /**
   * Reset counter (for test isolation)
   */
  static resetCounter(): void {
    this.counter = 0;
  }
}
