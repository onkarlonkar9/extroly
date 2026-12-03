import { ApiClientError, CLIENT_ERROR_CODES } from '../../../shared/api/types';
import { joinErrorMessage } from '../activityJoinErrors';

describe('activity join errors', () => {
  it('maps network failures to a retryable offline message', () => {
    expect(
      joinErrorMessage(
        new ApiClientError({
          status: 0,
          code: CLIENT_ERROR_CODES.NETWORK_ERROR,
          message: 'Network unavailable.',
        }),
      ),
    ).toBe('You’re offline. Reconnect before joining this plan.');
  });

  it('maps specific join states instead of hiding the reason', () => {
    expect(
      joinErrorMessage(
        new ApiClientError({
          status: 403,
          code: 'JOIN_LIMIT_EXCEEDED',
          message: 'Join limit reached.',
        }),
      ),
    ).toBe('You have reached the limit for upcoming plans on a new account.');

    expect(
      joinErrorMessage(
        new ApiClientError({
          status: 409,
          code: 'PENDING_EXISTS',
          message: 'Pending request.',
        }),
      ),
    ).toBe('Your join request is already waiting for the host.');
  });

  it('falls back to a server message or generic failure', () => {
    expect(
      joinErrorMessage(
        new ApiClientError({
          status: 500,
          code: 'INTERNAL_ERROR',
          message: 'The server could not join you.',
        }),
      ),
    ).toBe('The server could not join you.');
    expect(joinErrorMessage(new Error('unexpected'))).toBe(
      'We couldn’t update your spot. Please try again.',
    );
  });
});
