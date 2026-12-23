import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  ActivityVibeTag,
  ActivityVisibility,
  CostType,
  JoinRule,
  RecurrenceRule,
  SkillLevel,
} from '@extroly/contracts';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createRequestId } from '../../../shared/api/client';
import { refreshStaleSchedule } from '../utils/scheduleSelection';

export interface ActivityCreateDraft {
  ownerUserId: string;
  idempotencyKey: string;
  title: string;
  categoryId: string | null;
  categorySlug: string | null;
  description: string;
  joinRule: JoinRule;
  vibeTags: ActivityVibeTag[];
  coverAssetId: string | null;
  coverUrl: string | null;
  startTime: string;
  endTime: string;
  neighborhoodId: string | null;
  venueName: string;
  venueAddress: string;
  lat: number | null;
  lng: number | null;
  meetingPointInstructions: string;
  isPublicVenueConfirmed: boolean;
  maxParticipants: number;
  skillLevel: SkillLevel;
  costType: CostType;
  costAmountInr: number | null;
  costNote: string;
  guidelines: string;
  communityId: string | null;
  visibility: ActivityVisibility;
  waitlistEnabled: boolean;
  recurrence: { rule: RecurrenceRule; count: number | null; until: string | null };
}

export type ActivityCreateDraftField = keyof Omit<
  ActivityCreateDraft,
  'ownerUserId' | 'idempotencyKey'
>;

interface CreateActivityDraftState {
  draft: ActivityCreateDraft | null;
  hydrated: boolean;
  ensureDraft: (ownerUserId: string, prefill?: ActivityDraftPrefill) => void;
  update: <K extends ActivityCreateDraftField>(field: K, value: ActivityCreateDraft[K]) => void;
  setHydrated: () => void;
  resetDraft: () => void;
}

export interface ActivityDraftPrefill {
  title?: string;
  categorySlug?: string;
  neighborhoodId?: string;
  lat?: number;
  lng?: number;
}

function newDraft(ownerUserId: string, prefill?: ActivityDraftPrefill): ActivityCreateDraft {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(10, 0, 0, 0);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  return {
    ownerUserId,
    idempotencyKey: createRequestId(),
    title: prefill?.title?.trim().slice(0, 70) ?? '',
    categoryId: null,
    categorySlug: prefill?.categorySlug ?? null,
    description: '',
    joinRule: 'OPEN',
    vibeTags: [],
    coverAssetId: null,
    coverUrl: null,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    neighborhoodId: prefill?.neighborhoodId ?? null,
    venueName: '',
    venueAddress: '',
    lat: prefill?.lat ?? null,
    lng: prefill?.lng ?? null,
    meetingPointInstructions: '',
    isPublicVenueConfirmed: false,
    maxParticipants: 6,
    skillLevel: 'ALL_LEVELS',
    costType: 'FREE',
    costAmountInr: null,
    costNote: '',
    guidelines: '',
    communityId: null,
    visibility: 'PUBLIC',
    waitlistEnabled: true,
    recurrence: { rule: 'NONE', count: null, until: null },
  };
}

export const useCreateActivityDraftStore = create<CreateActivityDraftState>()(
  persist(
    (set) => ({
      draft: null,
      hydrated: false,
      ensureDraft: (ownerUserId, prefill) =>
        set((state) => {
          if (state.draft?.ownerUserId === ownerUserId) {
            const categorySlug = prefill?.categorySlug;
            const title = prefill?.title?.trim();
            const schedule = refreshStaleSchedule(state.draft.startTime, state.draft.endTime);
            const scheduleChanged =
              schedule.startTime !== state.draft.startTime ||
              schedule.endTime !== state.draft.endTime;
            if (!categorySlug && !title && !scheduleChanged) return state;
            return {
              draft: {
                ...state.draft,
                startTime: schedule.startTime,
                endTime: schedule.endTime,
                categorySlug: state.draft.categorySlug ?? categorySlug ?? null,
                title: state.draft.title || title?.slice(0, 70) || '',
                neighborhoodId: state.draft.neighborhoodId ?? prefill?.neighborhoodId ?? null,
                lat: state.draft.lat ?? prefill?.lat ?? null,
                lng: state.draft.lng ?? prefill?.lng ?? null,
              },
            };
          }
          return { draft: newDraft(ownerUserId, prefill) };
        }),
      update: (field, value) =>
        set((state) => (state.draft ? { draft: { ...state.draft, [field]: value } } : state)),
      setHydrated: () => set({ hydrated: true }),
      resetDraft: () => set({ draft: null }),
    }),
    {
      name: 'extroly:activity-create-draft:v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ draft: state.draft }) as CreateActivityDraftState,
      onRehydrateStorage: () => (state) => state?.setHydrated(),
    },
  ),
);
