import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@extroly/contracts';
import { sql } from 'drizzle-orm';
import type { RequestWithUser } from '../../../common/auth/authenticated-user';
import { DomainException } from '../../../common/exceptions/domain.exception';
import { DatabaseService } from '../../../infrastructure/database/database.service';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class CommunityAdminGuard implements CanActivate {
  constructor(private readonly database: DatabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<RequestWithUser & { params: { id?: string } }>();
    const viewer = request.user;
    const communityId = request.params.id;
    if (!viewer || !communityId) {
      throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Authentication is required.');
    }
    if (!UUID_PATTERN.test(communityId)) {
      throw new DomainException(ERROR_CODES.BAD_REQUEST, 'The community ID is invalid.');
    }

    const result = await this.database.db.execute<{ id: string; role: string | null }>(sql`
      SELECT community.id, membership.role
      FROM communities AS community
      LEFT JOIN community_members AS membership
        ON membership.community_id = community.id AND membership.user_id = ${viewer.id}::uuid
      WHERE community.id = ${communityId}::uuid
        AND community.status = 'ACTIVE' AND community.deleted_at IS NULL
      LIMIT 1`);
    const community = result.rows[0];
    if (!community) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'This community is unavailable.');
    }
    if (viewer.role === 'ADMIN' || viewer.role === 'MODERATOR' || community.role === 'ADMIN') {
      return true;
    }
    throw new DomainException(
      ERROR_CODES.FORBIDDEN,
      'Only a community admin or moderator can remove members.',
    );
  }
}
