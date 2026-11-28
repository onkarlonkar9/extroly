import { ERROR_CODES, type UserStatus } from '@extroly/contracts';
import { DomainException } from '../exceptions/domain.exception';

export interface AccountStanding {
  status: UserStatus;
  suspendedUntil: Date | null;
  deletedAt: Date | null;
}

/**
 * Map users.status to a refusal, or undefined when the account may use the app. Shared by the
 * auth guard (every request), login, and token refresh so they always agree.
 */
export function accountStandingError(
  account: AccountStanding,
  now: Date = new Date(),
): DomainException | undefined {
  if (account.deletedAt || account.status === 'DELETED') {
    return new DomainException(ERROR_CODES.ACCOUNT_DELETED, 'This account has been deleted.');
  }
  switch (account.status) {
    case 'ACTIVE':
      return undefined;
    case 'UNVERIFIED':
      return new DomainException(ERROR_CODES.EMAIL_UNVERIFIED, 'Please verify your email first.');
    case 'BANNED':
      return new DomainException(ERROR_CODES.ACCOUNT_BANNED, 'This account has been banned.');
    case 'SUSPENDED':
      // A lapsed suspension no longer blocks access, even before a job resets the status.
      return account.suspendedUntil && account.suspendedUntil <= now
        ? undefined
        : new DomainException(ERROR_CODES.ACCOUNT_SUSPENDED, 'This account is suspended.');
  }
}
