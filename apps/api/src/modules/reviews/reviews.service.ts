import { Injectable } from '@nestjs/common';
import {
  type ActivityReviewDto,
  type CreateActivityReviewInput,
  type CreateGroupKudosInput,
  ERROR_CODES,
  type KudosSummaryDto,
} from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';

interface ReviewRow {
  id: string;
  activityId: string;
  activityTitle: string;
  reviewerUserId: string;
  reviewerName: string;
  reviewerAvatarUrl: string | null;
  hostUserId: string;
  rating: number;
  comment: string | null;
  kudosTags: string[];
  moderationStatus: ActivityReviewDto['moderationStatus'];
  createdAt: Date | string;
}

function mapReview(row: ReviewRow): ActivityReviewDto {
  return {
    id: row.id,
    activityId: row.activityId,
    activityTitle: row.activityTitle,
    reviewerUserId: row.reviewerUserId,
    reviewerName: row.reviewerName,
    reviewerAvatarUrl: row.reviewerAvatarUrl,
    hostUserId: row.hostUserId,
    rating: Number(row.rating),
    comment: row.comment,
    kudosTags: row.kudosTags ?? [],
    moderationStatus: row.moderationStatus,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : new Date(row.createdAt).toISOString(),
  };
}

@Injectable()
export class ReviewsService {
  constructor(private readonly database: DatabaseService) {}

  async submitReview(
    userId: string,
    activityId: string,
    input: CreateActivityReviewInput,
  ): Promise<ActivityReviewDto> {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const act = await client.query<{ id: string; host_user_id: string }>(
        `SELECT id, host_user_id FROM activities WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
        [activityId],
      );
      const activity = act.rows[0];
      if (!activity) {
        throw new DomainException(ERROR_CODES.ACTIVITY_UNAVAILABLE, 'Activity not found.');
      }
      if (activity.host_user_id === userId) {
        throw new DomainException(ERROR_CODES.FORBIDDEN, 'Hosts cannot review their own activity.');
      }

      const part = await client.query(
        `SELECT id FROM activity_participants
         WHERE activity_id = $1 AND user_id = $2 AND status = 'CONFIRMED' LIMIT 1`,
        [activityId, userId],
      );
      if (part.rows.length === 0) {
        throw new DomainException(ERROR_CODES.NOT_ATTENDEE, 'Only participants can leave a review.');
      }

      const res = await client.query<{ id: string }>(
        `INSERT INTO activity_reviews (
           activity_id, reviewer_user_id, host_user_id, rating, comment, kudos_tags
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (activity_id, reviewer_user_id) DO UPDATE
         SET rating = EXCLUDED.rating,
             comment = EXCLUDED.comment,
             kudos_tags = EXCLUDED.kudos_tags,
             updated_at = NOW()
         RETURNING id`,
        [
          activityId,
          userId,
          activity.host_user_id,
          input.rating,
          input.comment ?? null,
          input.kudosTags,
        ],
      );

      await client.query(
        `UPDATE activities a
         SET rating_avg = agg.avg_rating,
             review_count = agg.cnt
         FROM (
           SELECT ROUND(AVG(rating)::numeric, 2) AS avg_rating, COUNT(*)::int AS cnt
           FROM activity_reviews
           WHERE activity_id = $1 AND moderation_status = 'VISIBLE'
         ) agg
         WHERE a.id = $1`,
        [activityId],
      );

      await client.query(
        `UPDATE user_profiles p
         SET rating_avg = agg.avg_rating,
             review_count = agg.cnt
         FROM (
           SELECT ROUND(AVG(rating)::numeric, 2) AS avg_rating, COUNT(*)::int AS cnt
           FROM activity_reviews
           WHERE host_user_id = $1 AND moderation_status = 'VISIBLE'
         ) agg
         WHERE p.user_id = $1`,
        [activity.host_user_id],
      );

      await client.query('COMMIT');
      const reviewId = res.rows[0]?.id;
      const rows = await this.database.pool.query<ReviewRow>(
        `SELECT r.id,
                r.activity_id AS "activityId",
                a.title AS "activityTitle",
                r.reviewer_user_id AS "reviewerUserId",
                p.display_name AS "reviewerName",
                ma.public_url AS "reviewerAvatarUrl",
                r.host_user_id AS "hostUserId",
                r.rating,
                r.comment,
                r.kudos_tags AS "kudosTags",
                r.moderation_status AS "moderationStatus",
                r.created_at AS "createdAt"
         FROM activity_reviews r
         INNER JOIN activities a ON a.id = r.activity_id
         INNER JOIN user_profiles p ON p.user_id = r.reviewer_user_id
         LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
         WHERE r.id = $1`,
        [reviewId],
      );
      const row = rows.rows[0];
      if (!row) throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not load review.');
      return mapReview(row);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listActivityReviews(activityId: string): Promise<{
    ratingAvg: number | null;
    reviewCount: number;
    items: ActivityReviewDto[];
  }> {
    const [actRes, revRes] = await Promise.all([
      this.database.pool.query<{ ratingAvg: string | number | null; reviewCount: number }>(
        `SELECT rating_avg AS "ratingAvg", review_count AS "reviewCount" FROM activities WHERE id = $1`,
        [activityId],
      ),
      this.database.pool.query<ReviewRow>(
        `SELECT r.id,
                r.activity_id AS "activityId",
                a.title AS "activityTitle",
                r.reviewer_user_id AS "reviewerUserId",
                p.display_name AS "reviewerName",
                ma.public_url AS "reviewerAvatarUrl",
                r.host_user_id AS "hostUserId",
                r.rating,
                r.comment,
                r.kudos_tags AS "kudosTags",
                r.moderation_status AS "moderationStatus",
                r.created_at AS "createdAt"
         FROM activity_reviews r
         INNER JOIN activities a ON a.id = r.activity_id
         INNER JOIN user_profiles p ON p.user_id = r.reviewer_user_id
         LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
         WHERE r.activity_id = $1 AND r.moderation_status = 'VISIBLE'
         ORDER BY r.created_at DESC
         LIMIT 50`,
        [activityId],
      ),
    ]);
    const act = actRes.rows[0];
    return {
      ratingAvg: act?.ratingAvg !== null && act?.ratingAvg !== undefined ? Number(act.ratingAvg) : null,
      reviewCount: Number(act?.reviewCount ?? 0),
      items: revRes.rows.map(mapReview),
    };
  }

  async listHostReviews(hostUserId: string): Promise<{
    ratingAvg: number | null;
    reviewCount: number;
    kudosSummary: KudosSummaryDto[];
    items: ActivityReviewDto[];
  }> {
    const [profRes, revRes, kudosRes] = await Promise.all([
      this.database.pool.query<{ ratingAvg: string | number | null; reviewCount: number }>(
        `SELECT rating_avg AS "ratingAvg", review_count AS "reviewCount"
         FROM user_profiles WHERE user_id = $1 LIMIT 1`,
        [hostUserId],
      ),
      this.database.pool.query<ReviewRow>(
        `SELECT r.id,
                r.activity_id AS "activityId",
                a.title AS "activityTitle",
                r.reviewer_user_id AS "reviewerUserId",
                p.display_name AS "reviewerName",
                ma.public_url AS "reviewerAvatarUrl",
                r.host_user_id AS "hostUserId",
                r.rating,
                r.comment,
                r.kudos_tags AS "kudosTags",
                r.moderation_status AS "moderationStatus",
                r.created_at AS "createdAt"
         FROM activity_reviews r
         INNER JOIN activities a ON a.id = r.activity_id
         INNER JOIN user_profiles p ON p.user_id = r.reviewer_user_id
         LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
         WHERE r.host_user_id = $1 AND r.moderation_status = 'VISIBLE'
         ORDER BY r.created_at DESC
         LIMIT 50`,
        [hostUserId],
      ),
      this.database.pool.query<{ badge: KudosSummaryDto['badge']; count: number }>(
        `SELECT badge, COUNT(*)::int AS count
         FROM group_kudos
         WHERE to_user_id = $1
         GROUP BY badge
         ORDER BY count DESC`,
        [hostUserId],
      ),
    ]);
    const prof = profRes.rows[0];
    return {
      ratingAvg: prof?.ratingAvg !== null && prof?.ratingAvg !== undefined ? Number(prof.ratingAvg) : null,
      reviewCount: Number(prof?.reviewCount ?? 0),
      kudosSummary: kudosRes.rows,
      items: revRes.rows.map(mapReview),
    };
  }

  async giveKudos(fromUserId: string, activityId: string, input: CreateGroupKudosInput) {
    if (fromUserId === input.toUserId) {
      throw new DomainException(ERROR_CODES.CONFLICT, 'You cannot send kudos to yourself.');
    }
    const res = await this.database.pool.query<{ id: string }>(
      `INSERT INTO group_kudos (activity_id, from_user_id, to_user_id, badge, note)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (activity_id, from_user_id, to_user_id, badge) DO NOTHING
       RETURNING id`,
      [activityId, fromUserId, input.toUserId, input.badge, input.note ?? null],
    );
    return { sent: true, id: res.rows[0]?.id ?? null };
  }

  async getMyReviews(viewerId: string): Promise<{
    reviewsGiven: ActivityReviewDto[];
    reviewsReceived: ActivityReviewDto[];
    kudosReceived: KudosSummaryDto[];
  }> {
    const [givenRes, receivedRes, kudosRes] = await Promise.all([
      this.database.pool.query<ReviewRow>(
        `SELECT r.id,
                r.activity_id AS "activityId",
                a.title AS "activityTitle",
                r.reviewer_user_id AS "reviewerUserId",
                p.display_name AS "reviewerName",
                ma.public_url AS "reviewerAvatarUrl",
                r.host_user_id AS "hostUserId",
                r.rating,
                r.comment,
                r.kudos_tags AS "kudosTags",
                r.moderation_status AS "moderationStatus",
                r.created_at AS "createdAt"
         FROM activity_reviews r
         INNER JOIN activities a ON a.id = r.activity_id
         INNER JOIN user_profiles p ON p.user_id = r.reviewer_user_id
         LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
         WHERE r.reviewer_user_id = $1
         ORDER BY r.created_at DESC
         LIMIT 50`,
        [viewerId],
      ),
      this.database.pool.query<ReviewRow>(
        `SELECT r.id,
                r.activity_id AS "activityId",
                a.title AS "activityTitle",
                r.reviewer_user_id AS "reviewerUserId",
                p.display_name AS "reviewerName",
                ma.public_url AS "reviewerAvatarUrl",
                r.host_user_id AS "hostUserId",
                r.rating,
                r.comment,
                r.kudos_tags AS "kudosTags",
                r.moderation_status AS "moderationStatus",
                r.created_at AS "createdAt"
         FROM activity_reviews r
         INNER JOIN activities a ON a.id = r.activity_id
         INNER JOIN user_profiles p ON p.user_id = r.reviewer_user_id
         LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
         WHERE r.host_user_id = $1 AND r.moderation_status = 'VISIBLE'
         ORDER BY r.created_at DESC
         LIMIT 50`,
        [viewerId],
      ),
      this.database.pool.query<{ badge: KudosSummaryDto['badge']; count: number }>(
        `SELECT badge, COUNT(*)::int AS count
         FROM group_kudos
         WHERE to_user_id = $1
         GROUP BY badge
         ORDER BY count DESC`,
        [viewerId],
      ),
    ]);
    return {
      reviewsGiven: givenRes.rows.map(mapReview),
      reviewsReceived: receivedRes.rows.map(mapReview),
      kudosReceived: kudosRes.rows,
    };
  }
}
