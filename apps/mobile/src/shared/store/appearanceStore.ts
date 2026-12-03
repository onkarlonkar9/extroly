import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export type AppearancePreference = 'light' | 'dark' | 'system';

const APPEARANCE_STORAGE_KEY = 'extroly:appearance';

interface AppearanceState {
  preference: AppearancePreference;
  hydrated: boolean;
  setPreference: (next: AppearancePreference) => Promise<void>;
  hydrate: () => Promise<void>;
}

/**
 * Persisted Light / Dark / System theme preference store matching Stitch appearance/code.html.
 * Starts cleanly in 'light' mode so first paint matches Stitch default crisp ice-blue UI.
 */
export const useAppearanceStore = create<AppearanceState>((set) => ({
  preference: 'light',
  hydrated: false,
  setPreference: async (next) => {
    set({ preference: next, hydrated: true });
    try {
      await AsyncStorage.setItem(APPEARANCE_STORAGE_KEY, next);
    } catch {
      // Non-fatal in ephemeral environments.
    }
  },
  hydrate: async () => {
    try {
      const saved = await AsyncStorage.getItem(APPEARANCE_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        set({ preference: saved, hydrated: true });
        return;
      }
    } catch {
      // Ignore storage read failure and stay in light mode.
    }
    set({ hydrated: true });
  },
}));
