import { apiClient } from '../../../shared/api/client';
import type { SpontaneousAvailabilityDto } from '@extroly/contracts';

export interface ActivateSpontaneousInput {
  neighborhoodId?: string;
  moodTag: 'coffee' | 'walk' | 'badminton' | 'board_games' | 'coworking' | 'chill';
  durationMinutes: number;
  note?: string;
  lat?: number;
  lng?: number;
}

export interface ConnectResponse {
  conversationId: string;
}

export interface ListResponse {
  mine: SpontaneousAvailabilityDto | null;
  items: SpontaneousAvailabilityDto[];
}

export const spontaneousApi = {
  /**
   * Activate your spontaneous availability ("Go Live")
   */
  activate: (input: ActivateSpontaneousInput) =>
    apiClient.post<SpontaneousAvailabilityDto>('/spontaneous', input),

  /**
   * Deactivate your current availability
   */
  deactivate: () =>
    apiClient.delete<{ cancelled: boolean }>('/spontaneous'),

  /**
   * Connect with another spontaneous user (creates direct conversation)
   */
  connect: (availabilityId: string) =>
    apiClient.post<ConnectResponse>(`/spontaneous/${availabilityId}/connect`, {}),

  /**
   * List live spontaneous users (includes your own if active)
   */
  listLive: (filters?: { neighborhoodId?: string; moodTag?: string }) =>
    apiClient.get<ListResponse>('/spontaneous', {
      query: filters || {},
    }),
};
