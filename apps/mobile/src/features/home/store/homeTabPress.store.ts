import { create } from 'zustand';

interface HomeTabPressState {
  pressCount: number;
  signalRetap: () => void;
}

export const useHomeTabPressStore = create<HomeTabPressState>()((set) => ({
  pressCount: 0,
  signalRetap: () => set((state) => ({ pressCount: state.pressCount + 1 })),
}));
