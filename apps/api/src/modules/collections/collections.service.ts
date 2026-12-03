import { Injectable } from '@nestjs/common';
import {
  type CreateSavedCollectionInput,
  ERROR_CODES,
  type SavedCollectionDto,
} from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { translatePgError } from '../../infrastructure/database/pg-errors';
import {
  mapActivitySummary,
  type ActivitySummaryRow,
} from '../discovery/mappers/activity-summary.mapper';

interface CollectionRow {
  id: string;
  name: string;
  description: string | null;
  coverIcon: string;
  itemsCount: number;
  createdAt: Date | string;
}

function toDto(row: CollectionRow): SavedCollectionDto {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    coverIcon: row.coverIcon,
    itemsCount: Number(row.itemsCount ?? 0),
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : new Date(row.createdAt).toISOString(),
  };
}

@Injectable()
export class CollectionsService {
  constructor(private readonly database: DatabaseService) {}

  async list(userId: string): Promise<SavedCollectionDto[]> {
    const res = await this.database.pool.query<CollectionRow>(
      `SELECT c.id,
              c.name,
              c.description,
              c.cover_icon AS "coverIcon",
              COUNT(i.activity_id)::int AS "itemsCount",
              c.created_at AS "createdAt"
       FROM saved_collections c
       LEFT JOIN saved_collection_items i ON i.collection_id = c.id
       WHERE c.user_id = $1
       GROUP BY c.id
       ORDER BY c.created_at DESC`,
      [userId],
    );
    return res.rows.map(toDto);
  }

  async create(userId: string, input: CreateSavedCollectionInput): Promise<SavedCollectionDto> {
    try {
      const res = await this.database.pool.query<CollectionRow>(
        `INSERT INTO saved_collections (user_id, name, description, cover_icon)
         VALUES ($1, $2, $3, $4)
         RETURNING id,
                   name,
                   description,
                   cover_icon AS "coverIcon",
                   0::int AS "itemsCount",
                   created_at AS "createdAt"`,
        [userId, input.name, input.description ?? null, input.coverIcon],
      );
      const row = res.rows[0];
      if (!row) throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not create collection.');
      return toDto(row);
    } catch (error) {
      throw translatePgError(error, {
        unique: {
          uq_saved_collections_user_name: () =>
            new DomainException(
              ERROR_CODES.ALREADY_EXISTS,
              'You already have a collection with this name.',
            ),
        },
      });
    }
  }

  async deleteCollection(userId: string, collectionId: string): Promise<{ deleted: boolean }> {
    const res = await this.database.pool.query(
      `DELETE FROM saved_collections WHERE id = $1 AND user_id = $2`,
      [collectionId, userId],
    );
    if ((res.rowCount ?? 0) === 0) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Collection not found.');
    }
    return { deleted: true };
  }

  async listItems(userId: string, collectionId: string) {
    const own = await this.database.pool.query(
      `SELECT id FROM saved_collections WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [collectionId, userId],
    );
    if (own.rows.length === 0) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Collection not found.');
    }

    const res = await this.database.pool.query<ActivitySummaryRow>(
      `SELECT a.id,
              a.title,
              a.status,
              a.join_rule AS "joinRule",
              a.cost_type AS "costType",
              a.cost_amount_inr AS "costAmountInr",
              a.vibe_tags AS "vibeTags",
              a.start_time AS "startTime",
              a.end_time AS "endTime",
              a.venue_name AS "venueName",
              a.joined_count AS "joinedCount",
              a.max_participants AS "maxParticipants",
              c.id AS "categoryId",
              c.slug AS "categorySlug",
              c.name AS "categoryName",
              c.icon_name AS "categoryIconName",
              c.color_token AS "categoryColorToken",
              c.default_cover_key AS "defaultCoverKey",
              n.id AS "neighborhoodId",
              n.name AS "neighborhoodName",
              ma.public_url AS "coverUrl",
              hp.display_name AS "hostDisplayName",
              hma.public_url AS "hostAvatarUrl",
              (hu.email_verified_at IS NOT NULL) AS "hostEmailVerified",
              ap.status AS "viewerParticipantStatus",
              ap.role AS "viewerParticipantRole",
              ajr.status AS "viewerRequestStatus",
              TRUE AS "isSaved",
              NULL::double precision AS "distanceMeters"
       FROM saved_collection_items sci
       INNER JOIN activities a ON a.id = sci.activity_id AND a.deleted_at IS NULL
       INNER JOIN activity_categories c ON c.id = a.category_id
       INNER JOIN neighborhoods n ON n.id = a.neighborhood_id
       INNER JOIN users hu ON hu.id = a.host_user_id
       INNER JOIN user_profiles hp ON hp.user_id = a.host_user_id
       LEFT JOIN media_assets ma ON ma.id = a.cover_asset_id AND ma.status = 'ACTIVE'
       LEFT JOIN media_assets hma ON hma.id = hp.avatar_asset_id AND hma.status = 'ACTIVE'
       LEFT JOIN activity_participants ap ON ap.activity_id = a.id AND ap.user_id = $1 AND ap.status = 'CONFIRMED'
       LEFT JOIN activity_join_requests ajr ON ajr.activity_id = a.id AND ajr.requester_user_id = $1 AND ajr.status = 'PENDING'
       WHERE sci.collection_id = $2
       ORDER BY sci.created_at DESC`,
      [userId, collectionId],
    );
    return res.rows.map(mapActivitySummary);
  }

  async addItem(userId: string, collectionId: string, activityId: string): Promise<{ added: boolean }> {
    const own = await this.database.pool.query(
      `SELECT id FROM saved_collections WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [collectionId, userId],
    );
    if (own.rows.length === 0) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Collection not found.');
    }
    const act = await this.database.pool.query(
      `SELECT id FROM activities WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [activityId],
    );
    if (act.rows.length === 0) {
      throw new DomainException(ERROR_CODES.ACTIVITY_UNAVAILABLE, 'Activity not found.');
    }
    await this.database.pool.query(
      `INSERT INTO saved_collection_items (collection_id, activity_id)
       VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [collectionId, activityId],
    );
    await this.database.pool.query(
      `INSERT INTO saved_activities (user_id, activity_id)
       VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [userId, activityId],
    );
    return { added: true };
  }

  async removeItem(userId: string, collectionId: string, activityId: string): Promise<{ removed: boolean }> {
    const own = await this.database.pool.query(
      `SELECT id FROM saved_collections WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [collectionId, userId],
    );
    if (own.rows.length === 0) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Collection not found.');
    }
    await this.database.pool.query(
      `DELETE FROM saved_collection_items WHERE collection_id = $1 AND activity_id = $2`,
      [collectionId, activityId],
    );
    return { removed: true };
  }
}
