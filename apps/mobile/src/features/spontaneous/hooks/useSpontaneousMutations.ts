import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { spontaneousApi } from '../api/spontaneousApi';

export const spontaneousQueryKeys = {
  mine: () => ['spontaneous', 'mine'] as const,
  list: (filters?: { neighborhoodId?: string; moodTag?: string }) =>
    ['spontaneous', 'list', filters] as const,
};

/**
 * Activate spontaneous availability ("Go Live")
 * Invalidates map and mine queries on success
 */
export function useActivateSpontaneous() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: spontaneousApi.activate,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['discovery', 'map-spontaneous'] });
      void queryClient.invalidateQueries({ queryKey: ['spontaneous'] });
    },
  });
}

/**
 * Deactivate current availability
 */
export function useDeactivateSpontaneous() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: spontaneousApi.deactivate,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['discovery', 'map-spontaneous'] });
      void queryClient.invalidateQueries({ queryKey: ['spontaneous'] });
    },
  });
}

/**
 * Connect with a spontaneous user (creates direct conversation)
 * Returns conversationId
 */
export function useConnectSpontaneous() {
  const router = useRouter();
  return useMutation({
    mutationFn: spontaneousApi.connect,
    onSuccess: (data) => {
      router.push(`/chat/${data.conversationId}` as Href);
    },
  });
}

/**
 * Get current user's active availability (or null if not live)
 * Auto-refreshes every 30 seconds
 */
export function useMySpontaneous() {
  return useQuery({
    queryKey: spontaneousQueryKeys.mine(),
    queryFn: async () => {
      const result = await spontaneousApi.listLive();
      return result?.mine ?? null;
    },
    refetchInterval: 30_000, // Refresh every 30s
    staleTime: 20_000,
  });
}

/**
 * List all live spontaneous users with optional filters
 */
export function useSpontaneousList(filters?: { neighborhoodId?: string; moodTag?: string }) {
  return useQuery({
    queryKey: spontaneousQueryKeys.list(filters),
    queryFn: () => spontaneousApi.listLive(filters),
    refetchInterval: 30_000,
    staleTime: 20_000,
  });
}
