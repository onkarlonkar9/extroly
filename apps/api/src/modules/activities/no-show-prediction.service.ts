import { Injectable, Logger } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../infrastructure/database/database.service';

// Simple no-show prediction for MVP.
// Uses user history (attendance rate, late cancellations, join count)
// to predict likelihood of no-show. Replace with ML model in Phase 3.

@Injectable()
export class NoShowPredictionService {
  private readonly logger = new Logger(NoShowPredictionService.name);

  constructor(private readonly database: DatabaseService) {}

  /**
   * Predict no-show probability (0-1) for a user joining an activity.
   * Higher = more likely to no-show.
   */
  async predictNoShowProbability(userId: string): Promise<{ probability: number; riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' }> {
    const result = await this.database.db.execute<{
      attendedCount: number;
      lateCancelCount: number;
      lifetimeJoins: number;
    }>(sql`
      SELECT COALESCE(profile.attended_count, 0)::int AS "attendedCount",
             COALESCE(profile.late_cancel_count_30d, 0)::int AS "lateCancelCount",
             COALESCE(profile.lifetime_joins_count, 0)::int AS "lifetimeJoins"
      FROM user_profiles profile
      WHERE profile.user_id = ${userId}::uuid`);

    const row = result.rows[0];
    if (!row) return { probability: 0.5, riskLevel: 'MEDIUM' };

    const { attendedCount, lateCancelCount, lifetimeJoins } = row;

    // Base probability: 0.15 (15% average no-show rate)
    let probability = 0.15;

    // Users with no history: higher uncertainty
    if (lifetimeJoins === 0) probability += 0.1;

    // Attendance rate factor
    if (lifetimeJoins > 0) {
      const attendanceRate = attendedCount / lifetimeJoins;
      // Low attendance rate → higher no-show probability
      if (attendanceRate < 0.5) probability += 0.25;
      else if (attendanceRate < 0.7) probability += 0.1;
      else if (attendanceRate > 0.9) probability -= 0.05;
    }

    // Late cancellation penalty
    if (lateCancelCount > 0) probability += 0.1 * Math.min(lateCancelCount, 3);

    // Cap between 0 and 1
    probability = Math.max(0, Math.min(1, probability));

    const riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' =
      probability < 0.2 ? 'LOW' : probability < 0.5 ? 'MEDIUM' : 'HIGH';

    return { probability, riskLevel };
  }
}
