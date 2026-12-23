import { Injectable, Logger } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../infrastructure/database/database.service';

// Host reliability score: composite metric from 0-100.
// Factors: hosted completed count, late cancellations, attendance ratio, feedback.
// Higher = more reliable host.

@Injectable()
export class HostReliabilityService {
  private readonly logger = new Logger(HostReliabilityService.name);

  constructor(private readonly database: DatabaseService) {}

  async computeReliabilityScore(hostUserId: string): Promise<{ score: number; tier: 'NEW' | 'RELIABLE' | 'TRUSTED' | 'ELITE' }> {
    const result = await this.database.db.execute<{
      hostedCompleted: number;
      lateCancel30d: number;
      attendedCount: number;
      lifetimeJoins: number;
      avgFeedback: number | null;
    }>(sql`
      SELECT COALESCE(profile.hosted_completed_count, 0)::int AS "hostedCompleted",
             COALESCE(profile.late_cancel_count_30d, 0)::int AS "lateCancel30d",
             COALESCE(profile.attended_count, 0)::int AS "attendedCount",
             COALESCE(profile.lifetime_joins_count, 0)::int AS "lifetimeJoins",
             (SELECT AVG(CASE WHEN feedback.matched_description THEN 1 ELSE 0 END)::float
              FROM activity_feedback feedback
              INNER JOIN activities a ON a.id = feedback.activity_id
              WHERE a.host_user_id = ${hostUserId}::uuid) AS "avgFeedback"
      FROM user_profiles profile
      WHERE profile.user_id = ${hostUserId}::uuid`);

    const row = result.rows[0];
    if (!row) return { score: 0, tier: 'NEW' };

    let score = 50; // Base score

    // Hosted completed: +2 per activity, max +20
    score += Math.min(row.hostedCompleted * 2, 20);

    // Late cancellation penalty: -10 per late cancel in 30d, max -30
    score -= Math.min(row.lateCancel30d * 10, 30);

    // Attendance ratio as participant: +10 if >80%
    if (row.lifetimeJoins > 0) {
      const ratio = row.attendedCount / row.lifetimeJoins;
      if (ratio > 0.8) score += 10;
      else if (ratio < 0.5) score -= 10;
    }

    // Feedback quality: +10 if avg > 0.8
    if (row.avgFeedback !== null && row.avgFeedback > 0.8) score += 10;

    // Cap between 0 and 100
    score = Math.max(0, Math.min(100, score));

    const tier: 'NEW' | 'RELIABLE' | 'TRUSTED' | 'ELITE' =
      row.hostedCompleted === 0 ? 'NEW' :
      score >= 80 ? 'ELITE' :
      score >= 60 ? 'TRUSTED' :
      'RELIABLE';

    return { score, tier };
  }
}
