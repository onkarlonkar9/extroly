import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient, type Query } from '@tanstack/react-query';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';

/** Create the shared mobile TanStack Query client with resilient offline-friendly defaults. */
export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry: 1,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
      },
      mutations: {
        retry: 0,
      },
    },
  });
}

/** App-wide query cache. Server entities live here, never in Zustand (TRD §5.3). */
export const appQueryClient = createAppQueryClient();

export const QUERY_CACHE_STORAGE_KEY = 'extroly.queryCache.v1';
export const QUERY_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Only queries that explicitly opt in with `meta: { persist: true }` are written to AsyncStorage,
 * and only successful ones. Auth queries are excluded unconditionally. Tokens never pass through
 * the query cache (they live in RAM and expo-secure-store), so nothing secret can be dehydrated.
 */
export function shouldPersistQuery(query: Query): boolean {
  return (
    query.meta?.persist === true && query.state.status === 'success' && query.queryKey[0] !== 'auth'
  );
}

export const queryPersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: QUERY_CACHE_STORAGE_KEY,
  throttleTime: 1_000,
});

export const queryPersistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister: queryPersister,
  maxAge: QUERY_CACHE_MAX_AGE_MS,
  buster: 'extroly-cache-v1',
  dehydrateOptions: {
    shouldDehydrateQuery: shouldPersistQuery,
    shouldDehydrateMutation: () => false,
  },
};

/** Drop all server data from memory and disk (logout, session expiry, account switch). */
export async function clearQueryCache(): Promise<void> {
  await appQueryClient.cancelQueries();
  appQueryClient.clear();
  try {
    await queryPersister.removeClient();
  } catch {
    // Storage unavailable; the in-memory cache is already empty.
  }
}
