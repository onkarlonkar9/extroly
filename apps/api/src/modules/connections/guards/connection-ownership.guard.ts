import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@extroly/contracts';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import type { RequestWithUser } from '../../../common/auth/authenticated-user';
import { DomainException } from '../../../common/exceptions/domain.exception';

/** Ensures the current user is the recipient of the connection request (for accept/decline). */
@Injectable()
export class ConnectionRequestRecipientGuard implements CanActivate {
  constructor(private readonly database: DatabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<RequestWithUser & { params: { requestId?: string } }>();
    const requestId = request.params.requestId;
    const viewerId = request.user?.id;
    if (!requestId || !viewerId) {
      throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Authentication is required.');
    }

    const result = await this.database.db.execute<{ recipientId: string }>(sql`
      SELECT recipient_id AS "recipientId"
      FROM connection_requests
      WHERE id = ${requestId}::uuid
      LIMIT 1`);
    const row = result.rows[0];
    if (!row) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'This connection request is unavailable.');
    }
    if (row.recipientId !== viewerId) {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Only the recipient can do that.');
    }
    return true;
  }
}

/** Ensures the current user is the requester of the connection request (for withdraw). */
@Injectable()
export class ConnectionRequestRequesterGuard implements CanActivate {
  constructor(private readonly database: DatabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<RequestWithUser & { params: { requestId?: string } }>();
    const requestId = request.params.requestId;
    const viewerId = request.user?.id;
    if (!requestId || !viewerId) {
      throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Authentication is required.');
    }

    const result = await this.database.db.execute<{ requesterId: string }>(sql`
      SELECT requester_id AS "requesterId"
      FROM connection_requests
      WHERE id = ${requestId}::uuid
      LIMIT 1`);
    const row = result.rows[0];
    if (!row) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'This connection request is unavailable.');
    }
    if (row.requesterId !== viewerId) {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Only the requester can do that.');
    }
    return true;
  }
}

/** Ensures the current user is part of the connection (for removal). */
@Injectable()
export class ConnectionOwnerGuard implements CanActivate {
  constructor(private readonly database: DatabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<RequestWithUser & { params: { connectionUserId?: string } }>();
    const connectionUserId = request.params.connectionUserId;
    const viewerId = request.user?.id;
    if (!connectionUserId || !viewerId) {
      throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Authentication is required.');
    }

    const result = await this.database.db.execute<{ cnt: number }>(sql`
      SELECT COUNT(*)::int AS cnt
      FROM user_connections
      WHERE (user_a_id = ${viewerId}::uuid AND user_b_id = ${connectionUserId}::uuid)
         OR (user_a_id = ${connectionUserId}::uuid AND user_b_id = ${viewerId}::uuid)`);
    if (result.rows[0]?.cnt === 0) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'This connection is unavailable.');
    }
    return true;
  }
}
