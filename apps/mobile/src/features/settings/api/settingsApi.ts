import { apiClient } from '../../../shared/api/client';

export interface DeleteAccountResult {
  scheduledPurgeAt: string;
  cancelledHostedCount: number;
}

export const settingsApi = {
  deleteAccount: (input: { password: string; reason?: string }) =>
    apiClient.request<DeleteAccountResult>('/users/me', {
      method: 'DELETE',
      body: input,
      timeoutMs: 30_000,
    }),
};
