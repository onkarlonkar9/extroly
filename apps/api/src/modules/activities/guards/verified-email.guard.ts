import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@extroly/contracts';
import { sql } from 'drizzle-orm';
import { DomainException } from '../../../common/exceptions/domain.exception';
import type { RequestWithUser } from '../../../common/auth/authenticated-user';
import { DatabaseService } from '../../../infrastructure/database/database.service';

@Injectable()
export class VerifiedEmailGuard implements CanActivate {
  constructor(private readonly database: DatabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const userId = request.user?.id;
    if (!userId) {
      throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Authentication is required.');
    }

    const result = await this.database.db.execute<{ verified: boolean }>(sql`
      SELECT email_verified_at IS NOT NULL AS verified
      FROM users
      WHERE id = ${userId}::uuid AND status = 'ACTIVE' AND deleted_at IS NULL
      LIMIT 1`);
    if (result.rows[0]?.verified !== true) {
      throw new DomainException(
        ERROR_CODES.EMAIL_UNVERIFIED,
        'Verify your email before creating an activity.',
      );
    }
    return true;
  }
}
