import type { UserRole } from '@extroly/contracts';
import { Reflector } from '@nestjs/core';

/**
 * Restrict a controller or route to the listed roles, checked by RolesGuard against the role
 * stored in the database. Roles are explicit: list ADMIN too if admins should pass.
 *
 * @example @Roles(['MODERATOR', 'ADMIN'])
 */
export const Roles = Reflector.createDecorator<readonly UserRole[]>();
