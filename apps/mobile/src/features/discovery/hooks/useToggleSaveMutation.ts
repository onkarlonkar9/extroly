import { useCallback, useRef, useState } from 'react';
import {
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryKey,
} from '@tanstack/react-query';
import type { ActivitySummary } from '../../../shared/models/activity';
import { useToastStore } from '../../../shared/store/toastStore';
import { selectIsOffline, useNetworkStore } from '../../../shared/store/networkStore';
import { TOAST_MESSAGES } from '../../../shared/constants/toastMessages';
import type { SavedActivitySummary, SavedActivitiesPage } from '../api/savedApi';
import { savedActivitiesApi } from '../api/savedApi';
import { savedActivitiesQueryKeys } from './useSavedActivities';

interface ToggleSaveInput {
  activity: ActivitySummary;
  saved: boolean;
}

interface SaveMutationContext {
  snapshots: Array<[QueryKey, unknown]>;
}

type SavedPages = InfiniteData<SavedActivitiesPage, string | null>;

function setActivitySaved(value: unknown, activityId: string, isSaved: boolean): unknown {
  if (!value || typeof value !== 'object') return value;
  const record = value as Record<string, unknown>;

  if (record.id === activityId && typeof record.isSaved === 'boolean') {
    return { ...record, isSaved };
  }

  if (Array.isArray(value)) {
    return value.map((item) => setActivitySaved(item, activityId, isSaved));
  }

  if ('pages' in record && Array.isArray(record.pages)) {
    return {
      ...record,
      pages: record.pages.map((page) => setActivitySaved(page, activityId, isSaved)),
    };
  }

  if ('items' in record && Array.isArray(record.items)) {
    return {
      ...record,
      items: record.items.map((item) => setActivitySaved(item, activityId, isSaved)),
    };
  }

  const next: Record<string, unknown> = {};
  let changed = false;
  for (const [key, child] of Object.entries(record)) {
    const updated = setActivitySaved(child, activityId, isSaved);
    next[key] = updated;
    changed ||= updated !== child;
  }
  return changed ? next : value;
}

function setSavedList(
  value: SavedPages | undefined,
  activity: ActivitySummary,
  isSaved: boolean,
): SavedPages | undefined {
  if (!value || value.pages.length === 0) return value;
  const pages = value.pages.map((page) => ({
    ...page,
    items: page.items.filter((item) => item.id !== activity.id),
  }));

  if (isSaved) {
    const first = pages[0];
    if (!first) return value;
    const savedItem: SavedActivitySummary = {
      ...activity,
      isSaved: true,
      isFeedbackEligible: false,
      savedAt: new Date().toISOString(),
    };
    pages[0] = { ...first, items: [savedItem, ...first.items] };
  }

  return { ...value, pages };
}

export function useToggleSaveMutation() {
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);
  const isOffline = useNetworkStore(selectIsOffline);
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());
  const retryRef = useRef<(input: ToggleSaveInput) => void>(() => undefined);

  const mutation = useMutation<{ saved: boolean }, Error, ToggleSaveInput, SaveMutationContext>({
    mutationFn: ({ activity, saved }) =>
      saved ? savedActivitiesApi.save(activity.id) : savedActivitiesApi.remove(activity.id),
    onMutate: async ({ activity, saved }) => {
      const keys = [
        ['home', 'feed'],
        ['explore'],
        ['activities', activity.id],
        savedActivitiesQueryKeys.root,
      ] as const;
      await Promise.all(keys.map((queryKey) => queryClient.cancelQueries({ queryKey })));
      const snapshots = keys.flatMap((queryKey) => queryClient.getQueriesData({ queryKey }));

      queryClient.setQueriesData({ queryKey: ['home', 'feed'] }, (current) =>
        setActivitySaved(current, activity.id, saved),
      );
      queryClient.setQueriesData({ queryKey: ['explore'] }, (current) =>
        setActivitySaved(current, activity.id, saved),
      );
      queryClient.setQueryData(['activities', activity.id], (current) =>
        setActivitySaved(current, activity.id, saved),
      );
      queryClient.setQueriesData<SavedPages>(
        { queryKey: savedActivitiesQueryKeys.root },
        (current) => setSavedList(current, activity, saved),
      );
      setPendingIds((current) => new Set(current).add(activity.id));

      return { snapshots };
    },
    onError: (_error, input, context) => {
      context?.snapshots.forEach(([queryKey, data]) => queryClient.setQueryData(queryKey, data));
      showToast({
        message: input.saved
          ? TOAST_MESSAGES.ACTIVITY_SAVE_ERROR
          : TOAST_MESSAGES.ACTIVITY_UNSAVE_ERROR,
        actionLabel: 'Retry',
        onActionPress: () => retryRef.current(input),
      });
    },
    onSuccess: async (_result, input) => {
      await queryClient.invalidateQueries({ queryKey: savedActivitiesQueryKeys.root });
      if (input.saved) {
        showToast({ message: TOAST_MESSAGES.ACTIVITY_SAVED });
      } else {
        showToast({
          message: TOAST_MESSAGES.ACTIVITY_UNSAVED,
          actionLabel: 'Undo',
          onActionPress: () => retryRef.current({ ...input, saved: true }),
        });
      }
    },
    onSettled: (_data, _error, input) => {
      setPendingIds((current) => {
        const next = new Set(current);
        next.delete(input.activity.id);
        return next;
      });
    },
  });

  retryRef.current = (input) => mutation.mutate(input);

  const toggle = useCallback(
    (activity: ActivitySummary) => {
      if (isOffline) {
        showToast({ message: TOAST_MESSAGES.OFFLINE });
        return;
      }
      mutation.mutate({ activity, saved: !activity.isSaved });
    },
    [isOffline, mutation, showToast],
  );

  return {
    toggle,
    isSaving: (activityId: string) => pendingIds.has(activityId),
  };
}
