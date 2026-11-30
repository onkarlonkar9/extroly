import { create } from 'zustand';

interface PushTokenState {
  expoToken: string | null;
  setExpoToken: (token: string) => void;
  clearExpoToken: () => void;
}

export const usePushTokenStore = create<PushTokenState>()((set) => ({
  expoToken: null,
  setExpoToken: (expoToken) => set({ expoToken }),
  clearExpoToken: () => set({ expoToken: null }),
}));
