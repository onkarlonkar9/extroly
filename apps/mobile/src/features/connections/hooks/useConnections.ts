import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  connectionsApi,
  type ConnectionDirection,
  type CreateConnectionRequestInput,
} from '../api/connectionsApi';

export const connectionQueryKeys = {
  root: ['connections'] as const,
  list: (query: string) => ['connections', 'list', query] as const,
  requests: (direction: ConnectionDirection) => ['connections', 'requests', direction] as const,
};

async function invalidateConnections(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: connectionQueryKeys.root }),
    queryClient.invalidateQueries({ queryKey: ['profiles', 'public'] }),
    queryClient.invalidateQueries({ queryKey: ['profiles', 'me'] }),
    queryClient.invalidateQueries({ queryKey: ['inbox'] }),
    queryClient.invalidateQueries({ queryKey: ['chat'] }),
  ]);
}

export function useConnectionsQuery(query: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: connectionQueryKeys.list(query),
    queryFn: ({ pageParam, signal }) => connectionsApi.connections(query, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.cursor ? lastPage.cursor : undefined,
    staleTime: 30_000,
    meta: { persist: true },
    enabled,
  });
}

export function useConnectionRequestsQuery(direction: ConnectionDirection) {
  return useInfiniteQuery({
    queryKey: connectionQueryKeys.requests(direction),
    queryFn: ({ pageParam, signal }) => connectionsApi.requests(direction, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.cursor ? lastPage.cursor : undefined,
    staleTime: 15_000,
  });
}

export function useCreateConnectionRequestMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateConnectionRequestInput) => connectionsApi.createRequest(input),
    onSuccess: () => invalidateConnections(queryClient),
  });
}

export function useAcceptConnectionRequestMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) => connectionsApi.accept(requestId),
    onSuccess: () => invalidateConnections(queryClient),
  });
}

export function useDeclineConnectionRequestMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) => connectionsApi.decline(requestId),
    onSuccess: () => invalidateConnections(queryClient),
  });
}

export function useWithdrawConnectionRequestMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) => connectionsApi.withdraw(requestId),
    onSuccess: () => invalidateConnections(queryClient),
  });
}

export function useRemoveConnectionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => connectionsApi.remove(userId),
    onSuccess: () => invalidateConnections(queryClient),
  });
}
