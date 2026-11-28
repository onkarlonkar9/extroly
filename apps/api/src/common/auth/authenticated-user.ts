import type { UserRole } from '@extroly/contracts';
import type { RequestWithId } from '../request-id/request-id';

/** The caller, as resolved by JwtAuthGuard. Role comes from the database, not the token. */
export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  jti: string;
  sessionFamilyId: string;
  tokenExpiresAt: Date;
}

export type RequestWithUser = RequestWithId & { user?: AuthenticatedUser; ip?: string };
