import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@extroly/contracts';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import type { RequestWithUser } from '../../../common/auth/authenticated-user';
import { DomainException } from '../../../common/exceptions/domain.exception';

@Injectable()
export class CollectionOwnerGuard implements CanActivate {
  constructor(private readonly database: DatabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<RequestWithUser & { params: { id?: string } }>();
    const collectionId = request.params.id;
    const viewerId = request.user?.id;
    if (!collectionId || !viewerId) {
      throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Authentication is required.');
    }

    const result = await this.database.db.execute<{ userId: string }>(sql`
      SELECT user_id AS "userId"
      FROM saved_collections
      WHERE id = ${collectionId}::uuid
      LIMIT 1`);
    const collection = result.rows[0];
    if (!collection) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'This collection is unavailable.');
    }
    if (collection.userId !== viewerId) {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Only the collection owner can do that.');
    }
    return true;
  }
}
