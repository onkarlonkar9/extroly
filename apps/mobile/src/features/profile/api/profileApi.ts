import type {
  AvailabilitySlot,
  ComfortTag,
  CreateSupportTicketInput,
  DiscoveryRadiusKm,
  MediaMimeType,
  PreferredGroupSize,
  ProfileVisibility,
  SupportTicketDto,
  UploadableMediaPurpose,
} from '@extroly/contracts';
import type { NeighborhoodDto } from '../../auth/api/authApi';
import { apiClient } from '../../../shared/api/client';

export interface InterestDto {
  id: string;
  slug: string;
  name: string;
  iconName: string;
}

export interface PublicProfileDto {
  id: string;
  displayName: string;
  bio?: string | null;
  avatarUrl: string | null;
  neighborhood: NeighborhoodDto | null;
  interests?: InterestDto[];
  sharedInterestIds: string[];
  mutualActivitiesCount: number;
  stats?: { hostedCompletedCount: number; attendedCount: number };
  emailVerified?: boolean;
  mutualActivities?: Array<{
    id: string;
    title: string;
    startTime: string;
    neighborhoodName: string;
  }>;
  sharedCommunities?: Array<{ id: string; slug: string; name: string }>;
  connectionState: 'NONE' | 'PENDING_SENT' | 'PENDING_RECEIVED' | 'CONNECTED';
  connectionRequestId?: string | null;
  isLimited: boolean;
}

export interface OwnProfileDto {
  id: string;
  displayName: string;
  bio: string | null;
  avatarAssetId: string | null;
  avatarUrl: string | null;
  neighborhood: NeighborhoodDto | null;
  discoveryRadiusKm: DiscoveryRadiusKm;
  profileVisibility: ProfileVisibility;
  onboardingCompletedAt: string | null;
  interests: InterestDto[];
  preferences: {
    preferredGroupSize: PreferredGroupSize;
    comfortTags: ComfortTag[];
    availabilitySlots: AvailabilitySlot[];
  };
  stats: {
    lifetimeJoinsCount: number;
    hostedCompletedCount: number;
    attendedCount: number;
    communitiesCount: number;
    connectionsCount: number;
  };
  profileCompletionPct: number;
}

export interface UpdateOwnProfileInput {
  displayName?: string;
  bio?: string | null;
  avatarAssetId?: string | null;
  neighborhoodId?: string;
  discoveryRadiusKm?: DiscoveryRadiusKm;
  profileVisibility?: ProfileVisibility;
}

export interface UpdateProfilePreferencesInput {
  preferredGroupSize?: PreferredGroupSize;
  comfortTags?: ComfortTag[];
  availabilitySlots?: AvailabilitySlot[];
}

export interface ResolvedNeighborhoodDto {
  neighborhood: NeighborhoodDto;
  roundedDistanceKm: number;
}

export interface PresignedUploadDto {
  assetId: string;
  uploadUrl: string;
  publicUrl: string;
  expiresAt: string;
}

export interface ConfirmedUploadDto {
  assetId: string;
  publicUrl: string;
  status: 'ACTIVE';
}

export const profileApi = {
  me: async (): Promise<OwnProfileDto> => {
    const profile = await apiClient.get<OwnProfileDto & { email?: string }>('/profiles/me');
    // Keep private email out of the persisted offline profile query.
    const { email: _privateEmail, ...offlineSafeProfile } = profile;
    return offlineSafeProfile;
  },
  public: (userId: string) => apiClient.get<PublicProfileDto>(`/profiles/${userId}`),
  interests: () => apiClient.get<InterestDto[]>('/interests'),
  updateMe: (input: UpdateOwnProfileInput) => apiClient.patch<OwnProfileDto>('/profiles/me', input),
  updatePreferences: (input: UpdateProfilePreferencesInput) =>
    apiClient.patch<unknown>('/profiles/me/preferences', input),
  replaceInterests: (interestIds: string[]) =>
    apiClient.put<{ interests: InterestDto[] }>('/profiles/me/interests', { interestIds }),
  resolveNeighborhood: (input: { lat: number; lng: number }) =>
    apiClient.post<ResolvedNeighborhoodDto>('/locations/resolve-neighborhood', input),
  presignUpload: (input: {
    purpose: UploadableMediaPurpose;
    mimeType: MediaMimeType;
    byteSize: number;
  }) => apiClient.post<PresignedUploadDto>('/media/presign', input),
  confirmUpload: (assetId: string) =>
    apiClient.post<ConfirmedUploadDto>('/media/confirm', { assetId }),
  completeOnboarding: () =>
    apiClient.post<{ onboardingCompleted: true; completedAt: string }>('/profiles/me/complete'),
  createSupportTicket: (input: CreateSupportTicketInput) =>
    apiClient.post<SupportTicketDto>('/profiles/me/support-tickets', input),
  supportTickets: () => apiClient.get<SupportTicketDto[]>('/profiles/me/support-tickets'),
};
