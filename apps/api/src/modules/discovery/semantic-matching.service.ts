import { Injectable, Logger } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../infrastructure/database/database.service';

// Lightweight semantic matching using PostgreSQL full-text search.
// No external AI/ML dependencies required. Uses tsvector/tsquery for
// relevance scoring based on activity title, description, and category.
// Falls back to deterministic scoring when no text matches found.

@Injectable()
export class SemanticMatchingService {
  private readonly logger = new Logger(SemanticMatchingService.name);

  constructor(private readonly database: DatabaseService) {}

  /**
   * Find activities semantically similar to a search query.
   * Uses PostgreSQL full-text search with ranking.
   */
  async searchActivities(
    query: string,
    _cityCode: string = 'pune',
    limit: number = 20,
  ): Promise<{ activityId: string; title: string; rank: number }[]> {
    if (!query.trim()) return [];

    const result = await this.database.db.execute<{
      activityId: string;
      title: string;
      rank: number;
    }>(sql`
      SELECT a.id AS "activityId",
             a.title AS "title",
             ts_rank(
               to_tsvector('english', COALESCE(a.title, '') || ' ' || COALESCE(a.description, '') || ' ' || COALESCE(ac.name, '')),
               plainto_tsquery('english', ${query})
             )::float AS "rank"
      FROM activities a
      LEFT JOIN activity_categories ac ON ac.id = a.category_id
      WHERE a.deleted_at IS NULL
        AND a.status IN ('PUBLISHED', 'FULL')
        AND to_tsvector('english', COALESCE(a.title, '') || ' ' || COALESCE(a.description, '') || ' ' || COALESCE(ac.name, ''))
            @@ plainto_tsquery('english', ${query})
      ORDER BY "rank" DESC
      LIMIT ${limit}`);

    return result.rows;
  }

  /**
   * Compute text similarity between two strings using trigram similarity.
   * Requires pg_trgm extension (available in Postgres).
   */
  async computeSimilarity(text1: string, text2: string): Promise<number> {
    const result = await this.database.db.execute<{ similarity: number }>(sql`
      SELECT similarity(${text1}, ${text2})::float AS "similarity"`);
    return result.rows[0]?.similarity ?? 0;
  }
}
