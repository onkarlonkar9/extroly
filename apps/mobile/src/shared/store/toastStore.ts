import { create } from 'zustand';

export interface ToastMessage {
  id: number;
  message: string;
  actionLabel?: string;
  onActionPress?: () => void;
  durationMs?: number;
}

export interface ToastStoreState {
  /** One toast at a time; a new toast replaces the current one (UI_UX_BRIEF §11.5). */
  current: ToastMessage | null;
  showToast: (toast: Omit<ToastMessage, 'id'>) => number;
  /** Dismiss the given toast, or the current one when no id is passed. */
  dismissToast: (id?: number) => void;
}

let nextToastId = 1;

export const useToastStore = create<ToastStoreState>()((set) => ({
  current: null,
  showToast: (toast) => {
    const id = nextToastId++;
    set({ current: { ...toast, id } });
    return id;
  },
  dismissToast: (id) =>
    set((state) => (id === undefined || state.current?.id === id ? { current: null } : state)),
}));
