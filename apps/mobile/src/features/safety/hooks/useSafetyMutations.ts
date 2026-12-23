import { useMutation, useQueryClient } from '@tanstack/react-query';
import { safetyApi, type SafetyReportInput } from '../api/safetyApi';
import { safetyQueryKeys } from './useSafetyQueries';

type CacheIdentifier = { key: string; value: string };

function removeCachedEntities(
  queryClient: ReturnType<typeof useQueryClient>,
  identifiers: CacheIdentifier[],
) {
  const matches = (value: unknown): boolean =>
    typeof value === 'object' &&
    value !== null &&
    identifiers.some(({ key, value: id }) => (value as Record<string, unknown>)[key] === id);

  const prune = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.filter((item) => !matches(item)).map(prune);
    if (typeof value !== 'object' || value === null) return value;
    const record = value as Record<string, unknown>;
    const next: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(record)) {
      if (matches(child)) continue;
      next[key] = prune(child);
    }
    return next;
  };

  for (const query of queryClient.getQueryCache().getAll()) {
    if (query.state.data !== undefined) {
      queryClient.setQueryData(query.queryKey, prune(query.state.data));
    }
  }
}

function evictReportedTarget(
  queryClient: ReturnType<typeof useQueryClient>,
  targetType: SafetyReportInput['targetType'],
  targetId: string,
  reportedUserId?: string,
) {
  const identifiers: CacheIdentifier[] = [{ key: 'id', value: targetId }];
  if (targetType === 'MESSAGE') identifiers.push({ key: 'messageId', value: targetId });
  if (targetType === 'USER' || reportedUserId) {
    const userId = reportedUserId ?? targetId;
    identifiers.push({ key: 'userId', value: userId }, { key: 'hostUserId', value: userId });
  }
  removeCachedEntities(queryClient, identifiers);
  if (targetType === 'ACTIVITY') {
    queryClient.removeQueries({ queryKey: ['activities', targetId] });
    queryClient.removeQueries({ queryKey: ['discovery', 'map-preview', targetId] });
  }
  if (targetType === 'USER' || reportedUserId) {
    const userId = reportedUserId ?? targetId;
    queryClient.removeQueries({ queryKey: ['profiles', 'public', userId] });
  }
}

function invalidateSafetySurfaces(
  queryClient: ReturnType<typeof useQueryClient>,
  includeChat = true,
) {
  const invalidations = [
    queryClient.invalidateQueries({ queryKey: ['home', 'feed'] }),
    queryClient.invalidateQueries({ queryKey: ['explore'] }),
    queryClient.invalidateQueries({ queryKey: ['discovery', 'map'] }),
    queryClient.invalidateQueries({ queryKey: ['inbox'] }),
    queryClient.invalidateQueries({ queryKey: ['connections'] }),
    queryClient.invalidateQueries({ queryKey: ['profiles', 'public'] }),
    queryClient.invalidateQueries({ queryKey: safetyQueryKeys.root }),
  ];
  if (includeChat) invalidations.push(queryClient.invalidateQueries({ queryKey: ['chat'] }));
  return Promise.all(invalidations);
}

export function useCreateSafetyReportMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: safetyApi.createReport,
    onSuccess: async (result, input) => {
      evictReportedTarget(queryClient, input.targetType, input.targetId);
      if (result.autoBlocked && input.reportedUserId) {
        evictReportedTarget(queryClient, 'USER', input.reportedUserId);
      }
      await invalidateSafetySurfaces(queryClient, result.autoBlocked);
    },
  });
}

export function useBlockUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: safetyApi.block,
    onSuccess: async (_result, userId) => {
      evictReportedTarget(queryClient, 'USER', userId);
      await invalidateSafetySurfaces(queryClient);
    },
  });
}

export function useUnblockUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: safetyApi.unblock,
    onSuccess: () => invalidateSafetySurfaces(queryClient),
  });
}

export function useCreateSafetyCheckInMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: safetyApi.createSafetyCheckIn,
    onSuccess: (_result, input) => {
      queryClient.invalidateQueries({
        queryKey: safetyQueryKeys.checkIn(input.activityId),
      });
    },
  });
}

export function useConfirmSafetyCheckInMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: safetyApi.confirmSafetyCheckIn,
    onSuccess: (result) => {
      queryClient.invalidateQueries({
        queryKey: safetyQueryKeys.checkIn(result.activityId),
      });
    },
  });
}
