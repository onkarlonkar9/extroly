import { useEffect } from 'react';
import { useAuthStore } from '../../auth/store/authStore';
import { useOwnProfileQuery } from './useProfileQueries';
import { useOnboardingStore } from '../store/onboardingStore';

export function useOnboardingDraftHydration() {
  const profileQuery = useOwnProfileQuery();
  const fallbackDisplayName = useAuthStore((state) => state.userMeta?.displayName ?? '');
  const hydrateFromProfile = useOnboardingStore((state) => state.hydrateFromProfile);

  useEffect(() => {
    if (profileQuery.data) {
      hydrateFromProfile(profileQuery.data, fallbackDisplayName);
    }
  }, [fallbackDisplayName, hydrateFromProfile, profileQuery.data]);

  return profileQuery;
}
