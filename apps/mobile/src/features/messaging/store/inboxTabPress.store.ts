import { create } from 'zustand';

interface InboxTabPressState {
  pressCount: number;
  signalRetap: () => void;
}

export const useInboxTabPressStore = create<InboxTabPressState>()((set) => ({
  pressCount: 0,
  signalRetap: () => set((state) => ({ pressCount: state.pressCount + 1 })),
}));
