import type {
  ActivityVibeTag,
  ActivityVisibility,
  CostType,
  JoinRule,
  SkillLevel,
} from '@extroly/contracts';
import type { ActivityDetail } from './api/activitiesApi';
import { useCreateActivityDraftStore } from './store/createDraftStore';

/** Prepares a new, reviewable draft using the completed activity as a template. */
export function startRepeatActivityDraft(activity: ActivityDetail, userId: string): boolean {
  const originalStart = new Date(activity.startTime);
  const originalEnd = new Date(activity.endTime);
  const durationMs = originalEnd.getTime() - originalStart.getTime();
  if (!Number.isFinite(durationMs) || durationMs <= 0) return false;

  const nextStart = new Date(originalStart);
  const nextStartAfter = Date.now() + 60 * 60 * 1000;
  const oneWeekMs = 7 * 24 * 60 * 60 * 1000;
  while (nextStart.getTime() <= nextStartAfter) {
    nextStart.setTime(nextStart.getTime() + oneWeekMs);
  }
  const nextEnd = new Date(nextStart.getTime() + durationMs);
  const isHost = activity.viewerStatus === 'HOST';
  const draftStore = useCreateActivityDraftStore.getState();

  draftStore.resetDraft();
  draftStore.ensureDraft(userId, {
    title: activity.title,
    categorySlug: activity.category.slug,
    neighborhoodId: activity.neighborhood.id,
    lat: activity.latitude ?? undefined,
    lng: activity.longitude ?? undefined,
  });
  draftStore.update('categoryId', activity.category.id);
  draftStore.update('description', isHost ? activity.description : '');
  draftStore.update('joinRule', activity.joinRule as JoinRule);
  draftStore.update('vibeTags', activity.vibeTags as ActivityVibeTag[]);
  draftStore.update('startTime', nextStart.toISOString());
  draftStore.update('endTime', nextEnd.toISOString());
  draftStore.update('neighborhoodId', activity.neighborhood.id);
  draftStore.update('venueName', isHost ? activity.venueName : '');
  draftStore.update('venueAddress', isHost ? activity.venueAddress : '');
  draftStore.update('lat', isHost ? activity.latitude : null);
  draftStore.update('lng', isHost ? activity.longitude : null);
  draftStore.update(
    'meetingPointInstructions',
    isHost ? (activity.meetingPointInstructions ?? '') : '',
  );
  draftStore.update('isPublicVenueConfirmed', false);
  draftStore.update('maxParticipants', activity.maxParticipants);
  draftStore.update('skillLevel', activity.skillLevel as SkillLevel);
  draftStore.update('costType', isHost ? (activity.costType as CostType) : 'FREE');
  draftStore.update('costAmountInr', isHost ? activity.costAmountInr : null);
  draftStore.update('costNote', isHost ? (activity.costNote ?? '') : '');
  draftStore.update('guidelines', isHost ? (activity.guidelines ?? '') : '');
  draftStore.update('communityId', isHost ? (activity.community?.id ?? null) : null);
  draftStore.update(
    'visibility',
    isHost ? ((activity.visibility as ActivityVisibility | undefined) ?? 'PUBLIC') : 'PUBLIC',
  );
  draftStore.update('waitlistEnabled', activity.waitlistEnabled ?? true);
  return true;
}
