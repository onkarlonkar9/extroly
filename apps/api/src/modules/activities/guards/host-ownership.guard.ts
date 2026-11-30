import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@extroly/contracts';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import type { RequestWithUser } from '../../../common/auth/authenticated-user';
import { DomainException } from '../../../common/exceptions/domain.exception';

@Injectable()
export class HostOwnershipGuard implements CanActivate {
  constructor(private readonly database: DatabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<RequestWithUser & { params: { id?: string } }>();
    const activityId = request.params.id;
    const viewerId = request.user?.id;
    if (!activityId || !viewerId) {
      throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Authentication is required.');
    }

    const result = await this.database.db.execute<{ hostUserId: string }>(sql`
        SELECT host_user_id AS "hostUserId"
        FROM activities
        WHERE id = ${activityId}::uuid AND deleted_at IS NULL
        LIMIT 1`);
    const activity = result.rows[0];
    if (!activity) {
      throw new DomainException(ERROR_CODES.ACTIVITY_UNAVAILABLE, 'This activity is unavailable.');
    }
    if (activity.hostUserId !== viewerId) {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Only the activity host can do that.');
    }
    return true;
  }
}
