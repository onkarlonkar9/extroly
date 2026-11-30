import {
  DISCOVERY_RADIUS_OPTIONS,
  type AvailabilitySlot,
  type ComfortTag,
  type DiscoveryRadiusKm,
  type PreferredGroupSize,
  type ProfileVisibility,
} from '@extroly/contracts';
import { create } from 'zustand';
import type { OwnProfileDto } from '../api/profileApi';

interface OnboardingDraftState {
  profileHydrated: boolean;
  profileUserId: string | null;
  displayName: string;
  bio: string;
  selectedInterestIds: string[];
  neighborhoodId: string | null;
  discoveryRadiusKm: DiscoveryRadiusKm;
  profileVisibility: ProfileVisibility;
  preferredGroupSize: PreferredGroupSize;
  comfortTags: ComfortTag[];
  availabilitySlots: AvailabilitySlot[];
  hydrateFromProfile: (profile: OwnProfileDto, fallbackDisplayName?: string) => void;
  setDisplayName: (displayName: string) => void;
  setBio: (bio: string) => void;
  setSelectedInterestIds: (interestIds: string[]) => void;
  setNeighborhoodId: (neighborhoodId: string | null) => void;
  setDiscoveryRadiusKm: (radius: DiscoveryRadiusKm) => void;
  setProfileVisibility: (visibility: ProfileVisibility) => void;
  setPreferredGroupSize: (groupSize: PreferredGroupSize) => void;
  setComfortTags: (tags: ComfortTag[]) => void;
  setAvailabilitySlots: (slots: AvailabilitySlot[]) => void;
  reset: () => void;
}

const initialDraft = {
  profileHydrated: false,
  profileUserId: null as string | null,
  displayName: '',
  bio: '',
  selectedInterestIds: [] as string[],
  neighborhoodId: null as string | null,
  discoveryRadiusKm: DISCOVERY_RADIUS_OPTIONS[1],
  profileVisibility: 'CITY_MEMBERS' as ProfileVisibility,
  preferredGroupSize: 'ANY' as PreferredGroupSize,
  comfortTags: [] as ComfortTag[],
  availabilitySlots: [] as AvailabilitySlot[],
};

export const useOnboardingStore = create<OnboardingDraftState>()((set) => ({
  ...initialDraft,
  hydrateFromProfile: (profile, fallbackDisplayName) =>
    set((state) =>
      state.profileHydrated && state.profileUserId === profile.id
        ? state
        : {
            profileHydrated: true,
            profileUserId: profile.id,
            displayName: profile.displayName || fallbackDisplayName || '',
            bio: profile.bio ?? '',
            selectedInterestIds: profile.interests.map((interest) => interest.id),
            neighborhoodId: profile.neighborhood?.id ?? null,
            discoveryRadiusKm: profile.discoveryRadiusKm,
            profileVisibility: profile.profileVisibility,
            preferredGroupSize: profile.preferences.preferredGroupSize,
            comfortTags: profile.preferences.comfortTags,
            availabilitySlots: profile.preferences.availabilitySlots,
          },
    ),
  setDisplayName: (displayName) => set({ displayName }),
  setBio: (bio) => set({ bio }),
  setSelectedInterestIds: (selectedInterestIds) => set({ selectedInterestIds }),
  setNeighborhoodId: (neighborhoodId) => set({ neighborhoodId }),
  setDiscoveryRadiusKm: (discoveryRadiusKm) => set({ discoveryRadiusKm }),
  setProfileVisibility: (profileVisibility) => set({ profileVisibility }),
  setPreferredGroupSize: (preferredGroupSize) => set({ preferredGroupSize }),
  setComfortTags: (comfortTags) => set({ comfortTags }),
  setAvailabilitySlots: (availabilitySlots) => set({ availabilitySlots }),
  reset: () => set(initialDraft),
}));
