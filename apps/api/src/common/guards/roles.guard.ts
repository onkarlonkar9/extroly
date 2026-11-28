import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ERROR_CODES } from '@extroly/contracts';
import type { RequestWithUser } from '../auth/authenticated-user';
import { Roles } from '../decorators/roles.decorator';
import { DomainException } from '../exceptions/domain.exception';

/** Enforces `@Roles([...])`. Routes without the decorator are not restricted by role. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride(Roles, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles || roles.length === 0) {
      return true;
    }

    const user = context.switchToHttp().getRequest<RequestWithUser>().user;
    if (!user || !roles.includes(user.role)) {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'You do not have permission to perform this action.',
      );
    }
    return true;
  }
}
