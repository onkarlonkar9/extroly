import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type {
  ActivityVisibility,
  HostCancellationReason,
  UpdateActivityInput,
} from '@extroly/contracts';
import { ACTIVITY_VISIBILITIES, containsResidentialKeywords } from '@extroly/contracts';
import type { ActivityDetail } from '../../../src/features/activities/api/activitiesApi';
import { CancelReasonSheet } from '../../../src/features/activities/components/CancelReasonSheet';
import { CapacityStepper } from '../../../src/features/activities/components/CapacityStepper';
import { DateTimePickerControl } from '../../../src/features/activities/components/DateTimePickerControl';
import { VenuePinPickerModal } from '../../../src/features/activities/components/VenuePinPickerModal';
import {
  useActivityDetailQuery,
  useCancelActivityMutation,
  useUpdateActivityMutation,
  useUpdateActivityVisibilityMutation,
} from '../../../src/features/activities/hooks/useActivityDetail';
import { useNeighborhoodsQuery } from '../../../src/features/auth/hooks/useAuthMutations';
import type { NeighborhoodDto } from '../../../src/features/auth/api/authApi';
import {
  BottomSheet,
  Button,
  ConfirmDialog,
  FilterChip,
  IconButton,
  OfflineStatusBanner,
  PickerField,
  SkeletonLoader,
  TextInputField,
} from '../../../src/shared/components';
import { isApiClientError } from '../../../src/shared/api/types';
import { selectIsOffline, useNetworkStore } from '../../../src/shared/store/networkStore';
import { getTextStyle, useTheme } from '../../../src/shared/theme';

type PickerMode = 'date' | 'start' | 'end' | null;

interface EditForm {
  title: string;
  description: string;
  meetingPointInstructions: string;
  startTime: string;
  endTime: string;
  neighborhoodId: string;
  venueName: string;
  venueAddress: string;
  lat: number;
  lng: number;
  maxParticipants: number;
  visibility: ActivityVisibility;
  waitlistEnabled: boolean;
}

const VISIBILITY_LABELS: Record<ActivityVisibility, string> = {
  PUBLIC: 'Public in Pune',
  CONNECTIONS: 'Connections only',
  COMMUNITY_ONLY: 'Community only',
  UNLISTED: 'Unlisted link',
};

function resolveActivityVisibility(value?: string): ActivityVisibility {
  return ACTIVITY_VISIBILITIES.includes(value as ActivityVisibility)
    ? (value as ActivityVisibility)
    : 'PUBLIC';
}

function createEditForm(activity: ActivityDetail): EditForm {
  return {
    title: activity.title,
    description: activity.description,
    meetingPointInstructions: activity.meetingPointInstructions ?? '',
    startTime: activity.startTime,
    endTime: activity.endTime,
    neighborhoodId: activity.neighborhood.id,
    venueName: activity.venueName,
    venueAddress: activity.venueAddress,
    lat: activity.latitude ?? 18.5204,
    lng: activity.longitude ?? 73.8567,
    maxParticipants: activity.maxParticipants,
    visibility: resolveActivityVisibility(activity.visibility),
    waitlistEnabled: activity.waitlistEnabled ?? true,
  };
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

function errorMessage(error: unknown): string {
  if (!isApiClientError(error)) return 'We couldn’t save that change. Try again when connected.';
  if (error.isNetworkError) return 'You’re offline. Reconnect before saving this plan.';
  if (error.code === 'RESIDENTIAL_VENUE_DETECTED') {
    return 'That looks like a private residence. Choose a public cafe, park, or venue.';
  }
  if (error.code === 'CAPACITY_TOO_LOW') {
    return 'Capacity cannot be lower than the number of people already confirmed.';
  }
  if (error.code === 'CONFIRM_IMPACT_REQUIRED') {
    return 'Confirm that joined attendees should be notified about this schedule or venue change.';
  }
  return error.details[0]?.message ?? error.message ?? 'The activity could not be updated.';
}

export default function EditActivityScreen(): React.JSX.Element {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const activityId = Array.isArray(params.id) ? (params.id[0] ?? '') : (params.id ?? '');
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const offline = useNetworkStore(selectIsOffline);
  const activityQuery = useActivityDetailQuery(activityId);
  const neighborhoodsQuery = useNeighborhoodsQuery();
  const updateActivity = useUpdateActivityMutation(activityId);
  const updateVisibility = useUpdateActivityVisibilityMutation(activityId);
  const cancelActivity = useCancelActivityMutation(activityId);
  const activity = activityQuery.data;
  const [form, setForm] = useState<EditForm | null>(null);
  const [formActivityId, setFormActivityId] = useState<string | null>(null);
  const [pickerMode, setPickerMode] = useState<PickerMode>(null);
  const [neighborhoodSheet, setNeighborhoodSheet] = useState(false);
  const [neighborhoodSearch, setNeighborhoodSearch] = useState('');
  const [pinSheet, setPinSheet] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [impactVisible, setImpactVisible] = useState(false);
  const [cancelVisible, setCancelVisible] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    if (activity && formActivityId !== activity.id) {
      setForm(createEditForm(activity));
      setFormActivityId(activity.id);
    }
  }, [activity, formActivityId]);

  const isHost = activity?.viewerRole === 'HOST' || activity?.viewerStatus === 'HOST';
  useEffect(() => {
    if (activity && !isHost) {
      router.replace({ pathname: '/activities/[id]', params: { id: activityId } });
    }
  }, [activity, activityId, isHost, router]);

  const neighborhoods = neighborhoodsQuery.data ?? [];
  const selectedNeighborhood = neighborhoods.find((item) => item.id === form?.neighborhoodId);
  const filteredNeighborhoods = useMemo(() => {
    const query = neighborhoodSearch.trim().toLowerCase();
    return neighborhoods.filter((item) => item.name.toLowerCase().includes(query));
  }, [neighborhoodSearch, neighborhoods]);

  if (activityQuery.isPending || !activity || !form) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.surface }]}>
        {activityQuery.isError ? (
          <>
            <Text
              style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              This activity could not be opened for editing.
            </Text>
            <Button
              label="Back to plan"
              onPress={() =>
                router.replace({ pathname: '/activities/[id]', params: { id: activityId } })
              }
            />
          </>
        ) : (
          <SkeletonLoader variant="card" count={2} accessibilityLabel="Loading plan to edit" />
        )}
      </View>
    );
  }

  if (!isHost) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.surface }]}>
        <ActivityIndicator color={colors.primaryContainer} />
        <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Returning to the plan…
        </Text>
      </View>
    );
  }

  const editable =
    ['DRAFT', 'PUBLISHED', 'FULL'].includes(activity.status) &&
    (activity.status === 'DRAFT' || new Date(activity.startTime).getTime() > Date.now());
  const start = new Date(form.startTime);
  const end = new Date(form.endTime);
  const minimumStart = Date.now() + 30 * 60 * 1000;
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + 60);
  const unsafeVenue = containsResidentialKeywords(
    `${form.venueName} ${form.venueAddress} ${form.meetingPointInstructions}`,
  );
  const validTitle = form.title.trim().length >= 5 && form.title.trim().length <= 70;
  const validDescription =
    form.description.trim().length >= 20 && form.description.trim().length <= 800;
  const validVenueName = form.venueName.trim().length >= 3;
  const validVenueAddress = form.venueAddress.trim().length >= 5;
  const startUnchanged = start.getTime() === new Date(activity.startTime).getTime();
  const validStart =
    ((startUnchanged && start.getTime() > Date.now()) || start.getTime() >= minimumStart) &&
    (startUnchanged || start.getTime() <= maxDate.getTime());
  const validEnd =
    end.getTime() > start.getTime() && end.getTime() - start.getTime() <= 12 * 60 * 60 * 1000;
  const validLocation = Boolean(
    form.neighborhoodId && Number.isFinite(form.lat) && Number.isFinite(form.lng),
  );
  const validForm =
    validTitle &&
    validDescription &&
    validVenueName &&
    validVenueAddress &&
    validStart &&
    validEnd &&
    validLocation &&
    !unsafeVenue;
  const participantCount = Math.max(0, activity.joinedCount - 1);
  const hasScheduleOrVenueChange =
    new Date(form.startTime).getTime() !== new Date(activity.startTime).getTime() ||
    new Date(form.endTime).getTime() !== new Date(activity.endTime).getTime() ||
    form.venueName.trim() !== activity.venueName ||
    form.venueAddress.trim() !== activity.venueAddress ||
    form.neighborhoodId !== activity.neighborhood.id ||
    form.lat !== (activity.latitude ?? 18.5204) ||
    form.lng !== (activity.longitude ?? 73.8567) ||
    form.meetingPointInstructions.trim() !== (activity.meetingPointInstructions ?? '');
  const initialVisibility = resolveActivityVisibility(activity.visibility);
  const initialWaitlist = activity.waitlistEnabled ?? true;
  const hasVisibilityChange =
    form.visibility !== initialVisibility || form.waitlistEnabled !== initialWaitlist;
  const formChanged =
    form.title.trim() !== activity.title ||
    form.description.trim() !== activity.description ||
    form.maxParticipants !== activity.maxParticipants ||
    hasScheduleOrVenueChange ||
    hasVisibilityChange;

  const setField = <K extends keyof EditForm>(key: K, value: EditForm[K]) => {
    setForm((current) => (current ? { ...current, [key]: value } : current));
  };

  const onSelectDateTime = (next: Date) => {
    if (pickerMode === 'date') {
      const nextStart = new Date(start);
      nextStart.setFullYear(next.getFullYear(), next.getMonth(), next.getDate());
      const duration = end.getTime() - start.getTime();
      setField('startTime', nextStart.toISOString());
      if (duration === 2 * 60 * 60 * 1000)
        setField('endTime', new Date(nextStart.getTime() + duration).toISOString());
    } else if (pickerMode === 'start') {
      const nextStart = new Date(start);
      nextStart.setHours(next.getHours(), next.getMinutes(), 0, 0);
      const duration = end.getTime() - start.getTime();
      setField('startTime', nextStart.toISOString());
      if (duration === 2 * 60 * 60 * 1000)
        setField('endTime', new Date(nextStart.getTime() + duration).toISOString());
    } else if (pickerMode === 'end') {
      const nextEnd = new Date(end);
      nextEnd.setHours(next.getHours(), next.getMinutes(), 0, 0);
      setField('endTime', nextEnd.toISOString());
    }
    setPickerMode(null);
  };

  const save = async (confirmNotifyParticipants: boolean) => {
    setAttempted(true);
    if (!validForm || !formChanged || offline) return;
    setSaveError(null);
    const input: UpdateActivityInput = {};
    if (form.title.trim() !== activity.title) input.title = form.title.trim();
    if (form.description.trim() !== activity.description)
      input.description = form.description.trim();
    if (form.meetingPointInstructions.trim() !== (activity.meetingPointInstructions ?? ''))
      input.meetingPointInstructions = form.meetingPointInstructions.trim() || null;
    if (new Date(form.startTime).getTime() !== new Date(activity.startTime).getTime())
      input.startTime = form.startTime;
    if (new Date(form.endTime).getTime() !== new Date(activity.endTime).getTime())
      input.endTime = form.endTime;
    if (form.neighborhoodId !== activity.neighborhood.id)
      input.neighborhoodId = form.neighborhoodId;
    if (form.venueName.trim() !== activity.venueName) input.venueName = form.venueName.trim();
    if (form.venueAddress.trim() !== activity.venueAddress)
      input.venueAddress = form.venueAddress.trim();
    const coordinatesChanged =
      form.lat !== (activity.latitude ?? 18.5204) || form.lng !== (activity.longitude ?? 73.8567);
    if (coordinatesChanged) {
      input.lat = form.lat;
      input.lng = form.lng;
    }
    if (hasScheduleOrVenueChange) input.isPublicVenueConfirmed = true;
    if (form.maxParticipants !== activity.maxParticipants)
      input.maxParticipants = form.maxParticipants;
    if (confirmNotifyParticipants) input.confirmNotifyParticipants = true;
    try {
      const hasCoreFieldChange = Object.keys(input).length > 0;
      if (hasCoreFieldChange) {
        await updateActivity.mutateAsync(input);
      }
      if (hasVisibilityChange) {
        await updateVisibility.mutateAsync({
          visibility: form.visibility,
          waitlistEnabled: form.waitlistEnabled,
        });
      }
      setImpactVisible(false);
      router.replace({ pathname: '/activities/[id]', params: { id: activityId } });
    } catch (error) {
      setSaveError(errorMessage(error));
      if (isApiClientError(error) && error.code === 'CONFIRM_IMPACT_REQUIRED') {
        setImpactVisible(true);
      }
    }
  };

  const requestSave = () => {
    setAttempted(true);
    if (!validForm || !formChanged || offline) return;
    if (activity.joinedCount > 1 && hasScheduleOrVenueChange) {
      setImpactVisible(true);
      return;
    }
    void save(false);
  };

  const cancel = async (reason: HostCancellationReason, note?: string) => {
    setCancelError(null);
    try {
      await cancelActivity.mutateAsync({ reason, ...(note ? { note } : {}) });
      setCancelVisible(false);
      router.replace({ pathname: '/activities/[id]', params: { id: activityId } });
    } catch (error) {
      setCancelError(errorMessage(error));
    }
  };

  const chooseNeighborhood = (item: NeighborhoodDto) => {
    setField('neighborhoodId', item.id);
    setField('lat', item.centroidLat);
    setField('lng', item.centroidLng);
    setNeighborhoodSearch('');
    setNeighborhoodSheet(false);
  };

  if (!editable) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.surface }]}>
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          This plan can no longer be edited.
        </Text>
        <Button
          label="Back to plan"
          onPress={() =>
            router.replace({ pathname: '/activities/[id]', params: { id: activityId } })
          }
        />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.surface }]}>
      <View
        style={[
          styles.header,
          { paddingTop: Math.max(insets.top, 10), borderBottomColor: colors.outlineVariant },
        ]}
      >
        <IconButton
          iconName="arrow_back"
          accessibilityLabel="Back to plan"
          onPress={() =>
            router.replace({ pathname: '/activities/[id]', params: { id: activityId } })
          }
          surface="neutral"
        />
        <Text
          accessibilityRole="header"
          style={[
            getTextStyle('headline-sm', fontsLoaded),
            styles.headerTitle,
            { color: colors.onSurface },
          ]}
        >
          Edit plan
        </Text>
        <Button
          label="Save"
          compact
          loading={updateActivity.isPending}
          disabled={!formChanged || !validForm || offline || updateActivity.isPending}
          onPress={requestSave}
        />
      </View>
      <OfflineStatusBanner
        visible={offline}
        message="You’re offline. Edits and cancellation are disabled."
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {participantCount > 0 ? (
          <View
            style={[
              styles.impactBanner,
              { backgroundColor: colors.warningContainer, borderRadius: radii.lg },
            ]}
          >
            <Text
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onWarningContainer }]}
            >
              {participantCount} {participantCount === 1 ? 'person has' : 'people have'} already
              joined — schedule or venue changes notify everyone.
            </Text>
          </View>
        ) : null}

        <TextInputField
          label="Plan title"
          value={form.title}
          onChangeText={(value) => setField('title', value)}
          maxLength={70}
          errorMessage={attempted && !validTitle ? 'Use 5–70 characters.' : null}
        />
        <TextInputField
          label="About this plan"
          value={form.description}
          onChangeText={(value) => setField('description', value)}
          multiline
          maxLength={800}
          showCharCount
          errorMessage={attempted && !validDescription ? 'Use 20–800 characters.' : null}
        />

        <View
          style={[
            styles.meetupCard,
            {
              backgroundColor: colors.surfaceContainerLow,
              borderColor: colors.secondary,
              borderRadius: radii.xl,
            },
          ]}
        >
          <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
            Meetup instructions
          </Text>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Only the host and confirmed attendees can see this private note.
          </Text>
          <TextInputField
            label="Exact meetup point"
            value={form.meetingPointInstructions}
            onChangeText={(value) => setField('meetingPointInstructions', value)}
            placeholder="For example: meet by the east gate"
            maxLength={160}
            showCharCount
            errorMessage={unsafeVenue ? 'Remove private residence details.' : null}
            testID="activity-edit-meetup-instructions"
          />
        </View>

        <View style={styles.dateRow}>
          <PickerField
            label="Activity date"
            value={formatDate(start)}
            placeholder="Choose a date"
            iconName="event"
            onPress={() => setPickerMode('date')}
            errorMessage={attempted && !validStart ? 'Choose a date within 60 days.' : null}
            style={styles.halfField}
          />
          <PickerField
            label="Starts"
            value={formatTime(start)}
            placeholder="Choose a start time"
            iconName="schedule"
            onPress={() => setPickerMode('start')}
            errorMessage={attempted && !validStart ? 'Start at least 30 minutes from now.' : null}
            style={styles.halfField}
          />
        </View>
        <PickerField
          label="Ends"
          value={formatTime(end)}
          placeholder="Choose an end time"
          iconName="schedule"
          onPress={() => setPickerMode('end')}
          errorMessage={attempted && !validEnd ? 'End after start, within 12 hours.' : null}
        />
        <PickerField
          label="Pune neighborhood"
          value={selectedNeighborhood?.name ?? activity.neighborhood.name}
          placeholder="Choose a neighborhood"
          iconName="location_on"
          onPress={() => setNeighborhoodSheet(true)}
        />
        <TextInputField
          label="Public venue name"
          value={form.venueName}
          onChangeText={(value) => setField('venueName', value)}
          maxLength={100}
          errorMessage={attempted && !validVenueName ? 'Use at least 3 characters.' : null}
          warningMessage={unsafeVenue ? 'Choose a public place, not a residence.' : null}
        />
        <TextInputField
          label="Public street address or landmark"
          value={form.venueAddress}
          onChangeText={(value) => setField('venueAddress', value)}
          maxLength={200}
          errorMessage={attempted && !validVenueAddress ? 'Use at least 5 characters.' : null}
        />
        <PickerField
          label="Change public venue pin"
          value={`${form.lat.toFixed(4)}, ${form.lng.toFixed(4)}`}
          placeholder="Choose a map pin"
          iconName="map"
          onPress={() => setPinSheet(true)}
          accessibilityHint="Place a pin at the public venue. Exact attendee directions remain private until they join."
        />
        {unsafeVenue ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[getTextStyle('label-sm', fontsLoaded), { color: colors.error }]}
          >
            Choose a public cafe, park, library, or sports venue. Private homes and PGs are not
            allowed.
          </Text>
        ) : null}

        <View
          style={[
            styles.capacityCard,
            { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.xl },
          ]}
        >
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Total spots (host included)
          </Text>
          <CapacityStepper
            value={form.maxParticipants}
            minimum={activity.joinedCount}
            maximum={50}
            onChange={(value) => setField('maxParticipants', value)}
          />
          <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Capacity cannot go below {activity.joinedCount} confirmed{' '}
            {activity.joinedCount === 1 ? 'spot' : 'spots'}.
          </Text>
        </View>

        <View
          style={[
            styles.capacityCard,
            { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.xl },
          ]}
        >
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Visibility & waitlist
          </Text>
          <View style={styles.visibilityChips}>
            {ACTIVITY_VISIBILITIES.map((option) => (
              <FilterChip
                key={option}
                label={VISIBILITY_LABELS[option]}
                selected={form.visibility === option}
                onPress={() => setField('visibility', option)}
                testID={`edit-visibility-${option.toLowerCase()}`}
              />
            ))}
          </View>
          <View style={styles.visibilityChips}>
            <FilterChip
              label={form.waitlistEnabled ? 'Waitlist enabled when full' : 'Waitlist off'}
              iconName="queue"
              selected={form.waitlistEnabled}
              onPress={() => setField('waitlistEnabled', !form.waitlistEnabled)}
              testID="edit-waitlist-toggle"
            />
          </View>
        </View>

        {saveError ? (
          <View
            style={[
              styles.errorCard,
              { backgroundColor: colors.errorContainer, borderRadius: radii.lg },
            ]}
          >
            <Text
              accessibilityRole="alert"
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onErrorContainer }]}
            >
              {saveError}
            </Text>
          </View>
        ) : null}
        <Button
          label="Save changes"
          fullWidth
          loading={updateActivity.isPending || updateVisibility.isPending}
          disabled={
            !formChanged ||
            !validForm ||
            offline ||
            updateActivity.isPending ||
            updateVisibility.isPending
          }
          onPress={requestSave}
          iconName="check"
          testID="activity-edit-save"
        />

        {activity.status !== 'DRAFT' ? (
          <View style={[styles.dangerZone, { borderTopColor: colors.outlineVariant }]}>
            <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.error }]}>
              Danger zone
            </Text>
            <Text
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              Cancelling alerts joined attendees and makes the group chat read-only.
            </Text>
            <Button
              label="Cancel plan"
              variant="destructiveOutline"
              fullWidth
              disabled={offline || cancelActivity.isPending}
              onPress={() => {
                setCancelError(null);
                setCancelVisible(true);
              }}
              iconName="warning"
              testID="activity-edit-cancel"
            />
          </View>
        ) : null}
      </ScrollView>

      <DateTimePickerControl
        visible={pickerMode !== null}
        mode={pickerMode === 'date' ? 'date' : 'time'}
        initialDate={pickerMode === 'end' ? end : start}
        minimumDate={pickerMode === 'date' ? new Date(new Date().setHours(0, 0, 0, 0)) : undefined}
        maximumDate={pickerMode === 'date' ? maxDate : undefined}
        onCancel={() => setPickerMode(null)}
        onSelect={onSelectDateTime}
      />
      <BottomSheet
        visible={neighborhoodSheet}
        onClose={() => setNeighborhoodSheet(false)}
        title="Choose a Pune neighborhood"
      >
        <TextInputField
          label="Search neighborhoods"
          value={neighborhoodSearch}
          onChangeText={setNeighborhoodSearch}
          placeholder="Kothrud, Baner, Koregaon Park…"
        />
        {neighborhoodsQuery.isLoading ? (
          <ActivityIndicator color={colors.primaryContainer} />
        ) : null}
        {neighborhoodsQuery.isError ? (
          <View style={styles.errorCard}>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}>
              Neighborhoods could not load. Check your connection and retry.
            </Text>
            <Button
              label="Retry"
              variant="secondary"
              compact
              onPress={() => void neighborhoodsQuery.refetch()}
            />
          </View>
        ) : (
          <ScrollView style={styles.neighborhoodList} keyboardShouldPersistTaps="handled">
            {filteredNeighborhoods.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: item.id === form.neighborhoodId }}
                onPress={() => chooseNeighborhood(item)}
                style={[styles.neighborhoodRow, { borderBottomColor: colors.outlineVariant }]}
              >
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  {item.name}
                </Text>
                <Text
                  style={[
                    getTextStyle('label-sm', fontsLoaded),
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  {item.zone}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </BottomSheet>
      <VenuePinPickerModal
        visible={pinSheet}
        latitude={form.lat}
        longitude={form.lng}
        initialLatitude={selectedNeighborhood?.centroidLat ?? 18.5204}
        initialLongitude={selectedNeighborhood?.centroidLng ?? 73.8567}
        onClose={() => setPinSheet(false)}
        onSelect={(lat, lng) => {
          setField('lat', lat);
          setField('lng', lng);
        }}
      />
      <ConfirmDialog
        visible={impactVisible}
        title="Notify joined attendees?"
        message={`Changing the time or venue will notify ${participantCount} ${participantCount === 1 ? 'person' : 'people'} already joined. Save and send the update?`}
        confirmLabel="Notify and save"
        cancelLabel="Keep editing"
        loading={updateActivity.isPending}
        onCancel={() => setImpactVisible(false)}
        onConfirm={() => void save(true)}
        testID="activity-edit-impact-confirm"
      />
      <CancelReasonSheet
        visible={cancelVisible}
        startTime={activity.startTime}
        joinedCount={activity.joinedCount}
        offline={offline}
        loading={cancelActivity.isPending}
        error={cancelError}
        onClose={() => setCancelVisible(false)}
        onConfirm={(reason, note) => void cancel(reason, note)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { flex: 1 },
  content: { padding: 16, paddingBottom: 48, gap: 16 },
  impactBanner: { padding: 14 },
  meetupCard: { borderWidth: 1, borderLeftWidth: 4, padding: 14, gap: 10 },
  dateRow: { flexDirection: 'row', gap: 10 },
  halfField: { flex: 1 },
  capacityCard: { padding: 16, gap: 12 },
  visibilityChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  errorCard: { padding: 12, gap: 10 },
  dangerZone: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 8, paddingTop: 24, gap: 12 },
  neighborhoodList: { maxHeight: 420 },
  neighborhoodRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
