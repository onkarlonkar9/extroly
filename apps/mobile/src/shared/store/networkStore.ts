import { addEventListener, type NetInfoState } from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import { create } from 'zustand';

export interface NetworkStoreState {
  /** `null` until NetInfo reports its first reading. */
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
  setNetworkState: (state: Pick<NetInfoState, 'isConnected' | 'isInternetReachable'>) => void;
}

export const useNetworkStore = create<NetworkStoreState>()((set) => ({
  isConnected: null,
  isInternetReachable: null,
  setNetworkState: ({ isConnected, isInternetReachable }) =>
    set({ isConnected: isConnected ?? null, isInternetReachable: isInternetReachable ?? null }),
}));

/** The offline banner shows only on a definite "not connected" reading (TASK-011 §9). */
export function selectIsOffline(state: Pick<NetworkStoreState, 'isConnected'>): boolean {
  return state.isConnected === false;
}

/**
 * Subscribe NetInfo to the network store and TanStack Query's `onlineManager`, so queries pause
 * while offline and refetch on reconnect. Returns the unsubscribe function.
 */
export function startNetworkMonitoring(): () => void {
  const unsubscribe = addEventListener((state) => {
    useNetworkStore.getState().setNetworkState(state);
    onlineManager.setOnline(state.isConnected !== false);
  });
  return () => {
    unsubscribe();
  };
}
