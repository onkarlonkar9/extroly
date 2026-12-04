import { sql } from 'drizzle-orm';
import type { InferInsertModel } from 'drizzle-orm';
import type { Database } from '../../src/infrastructure/database/database.service';
import { activities } from '../../src/infrastructure/database/schema/activities.schema';
import { geographyPoint } from '../../src/infrastructure/database/spatial';

export interface ActivityFactoryOptions {
  title?: string;
  description?: string;
  categoryId?: string;
  startTime?: Date;
  endTime?: Date;
  venueName?: string;
  venueAddress?: string;
  venueLocation?: { lat: number; lng: number };
  maxParticipants?: number;
  costAmountInr?: number;
  status?: 'DRAFT' | 'PUBLISHED' | 'CANCELLED' | 'COMPLETED';
  neighborhoodId?: string;
}

type ActivityInsert = InferInsertModel<typeof activities>;

/**
 * Factory for creating test activities
 * Uses realistic Pune locations and Indian activity themes
 */
export class ActivityFactory {
  private static counter = 0;

  // Pune coordinates for realistic test data
  private static readonly PUNE_LOCATIONS = [
    {
      name: 'Sinhagad Fort',
      address: 'Sinhagad, Pune, Maharashtra 411025',
      lat: 18.3664,
      lng: 73.7554,
      neighborhood: 'sinhagad',
    },
    {
      name: 'Koregaon Park',
      address: 'Koregaon Park, Pune, Maharashtra 411001',
      lat: 18.5362,
      lng: 73.8958,
      neighborhood: 'koregaon-park',
    },
    {
      name: 'Viman Nagar',
      address: 'Viman Nagar, Pune, Maharashtra 411014',
      lat: 18.5679,
      lng: 73.9192,
      neighborhood: 'viman-nagar',
    },
    {
      name: 'Baner',
      address: 'Baner, Pune, Maharashtra 411045',
      lat: 18.5589,
      lng: 73.7794,
      neighborhood: 'baner',
    },
    {
      name: 'Hinjewadi',
      address: 'Hinjewadi Phase 1, Pune, Maharashtra 411057',
      lat: 18.5912,
      lng: 73.6991,
      neighborhood: 'hinjewadi',
    },
    {
      name: 'Kothrud',
      address: 'Kothrud, Pune, Maharashtra 411038',
      lat: 18.5074,
      lng: 73.8099,
      neighborhood: 'kothrud',
    },
  ];

  private static readonly CATEGORIES = [
    'hiking',
    'yoga',
    'coding',
    'food_tour',
    'cultural',
    'sports',
  ];

  /**
   * Build activity data for insertion
   * Returns object compatible with db.insert()
   */
  static buildInsertData(hostUserId: string, overrides?: ActivityFactoryOptions) {
    this.counter++;
    const location = this.PUNE_LOCATIONS[this.counter % this.PUNE_LOCATIONS.length]!;
    const startTime = overrides?.startTime ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const endTime = overrides?.endTime ?? new Date(startTime.getTime() + 2 * 60 * 60 * 1000);

    // Get venue location coordinates
    const venueLat = overrides?.venueLocation?.lat ?? location.lat;
    const venueLng = overrides?.venueLocation?.lng ?? location.lng;

    // Build the base insert data (without venueLocation)
    const baseData: Omit<ActivityInsert, 'venueLocation'> = {
      hostUserId,
      neighborhoodId: overrides?.neighborhoodId ?? location.neighborhood,
      categoryId: overrides?.categoryId ?? this.CATEGORIES[this.counter % this.CATEGORIES.length]!,
      title: overrides?.title ?? `Test Activity ${this.counter}`,
      description: overrides?.description ?? `This is a test activity description for activity ${this.counter}.`,
      startTime,
      endTime,
      venueName: overrides?.venueName ?? location.name,
      venueAddress: overrides?.venueAddress ?? location.address,
      maxParticipants: overrides?.maxParticipants ?? 15,
      costAmountInr: overrides?.costAmountInr ?? 299,
      costType: (overrides?.costAmountInr ?? 299) > 0 ? 'PAID_EXPERIENCE' : 'FREE',
      status: overrides?.status ?? 'PUBLISHED',
    };

    return { baseData, venueLat, venueLng };
  }

  /**
   * Create an activity in the database
   */
  static async create(db: Database, hostUserId: string, overrides?: ActivityFactoryOptions) {
    const { baseData, venueLat, venueLng } = this.buildInsertData(hostUserId, overrides);

    // Insert with SQL builder to handle geography point
    const [activity] = await db
      .insert(activities)
      .values({
        ...baseData,
        venueLocation: geographyPoint(venueLat, venueLng),
      })
      .returning();

    return activity;
  }

  /**
   * Create multiple activities for a host
   */
  static async createMany(db: Database, hostUserId: string, count: number, overrides?: ActivityFactoryOptions) {
    const results = [];
    for (let i = 0; i < count; i++) {
      results.push(await this.create(db, hostUserId, overrides));
    }
    return results;
  }

  /**
   * Create a draft activity
   */
  static async createDraft(db: Database, hostUserId: string, overrides?: ActivityFactoryOptions) {
    return this.create(db, hostUserId, { ...overrides, status: 'DRAFT' });
  }

  /**
   * Create a cancelled activity
   */
  static async createCancelled(db: Database, hostUserId: string, overrides?: ActivityFactoryOptions) {
    return this.create(db, hostUserId, { ...overrides, status: 'CANCELLED' });
  }

  /**
   * Create a completed activity (in the past)
   */
  static async createCompleted(db: Database, hostUserId: string, overrides?: ActivityFactoryOptions) {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const endTime = new Date(yesterday.getTime() + 2 * 60 * 60 * 1000);
    return this.create(db, hostUserId, {
      ...overrides,
      status: 'COMPLETED',
      startTime: yesterday,
      endTime,
    });
  }

  /**
   * Create a free activity (no cost)
   */
  static async createFree(db: Database, hostUserId: string, overrides?: ActivityFactoryOptions) {
    return this.create(db, hostUserId, { ...overrides, costAmountInr: 0 });
  }

  /**
   * Create a full activity (at capacity)
   */
  static async createFull(db: Database, hostUserId: string, overrides?: ActivityFactoryOptions) {
    return this.create(db, hostUserId, { ...overrides, maxParticipants: 1 });
  }

  /**
   * Reset counter (for test isolation)
   */
  static resetCounter(): void {
    this.counter = 0;
  }
}
