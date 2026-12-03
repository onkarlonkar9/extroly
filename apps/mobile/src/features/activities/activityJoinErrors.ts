import { isApiClientError } from '../../shared/api/types';

export function joinErrorMessage(error: unknown): string {
  if (!isApiClientError(error)) {
    return 'We couldn’t update your spot. Please try again.';
  }
  if (error.isNetworkError) {
    return 'You’re offline. Reconnect before joining this plan.';
  }
  switch (error.code) {
    case 'EMAIL_UNVERIFIED':
      return 'Verify your email before joining a plan.';
    case 'ALREADY_JOINED':
      return 'You already have a spot in this plan.';
    case 'PENDING_EXISTS':
      return 'Your join request is already waiting for the host.';
    case 'HOST_REMOVED_CANNOT_REJOIN':
      return 'The host removed you from this plan, so you cannot rejoin.';
    case 'JOIN_LIMIT_EXCEEDED':
      return 'You have reached the limit for upcoming plans on a new account.';
    case 'ALREADY_STARTED':
      return 'This plan has already started.';
    case 'ACTIVITY_UNAVAILABLE':
    case 'NOT_FOUND':
      return 'This plan is no longer available.';
    default:
      return error.message || 'We couldn’t update your spot. Please try again.';
  }
}
