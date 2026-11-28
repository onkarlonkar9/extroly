import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { ERROR_CODES } from '@extroly/contracts';
import type { AuthenticatedUser, RequestWithUser } from '../auth/authenticated-user';
import { DomainException } from '../exceptions/domain.exception';

/**
 * Inject the authenticated caller. Always use this (never a body/query `userId`) as the
 * acting user (TRD §9.3). Throws 401 if used on a route without an authenticated user.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const user = context.switchToHttp().getRequest<RequestWithUser>().user;
    if (!user) {
      throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Authentication is required.');
    }
    return user;
  },
);
