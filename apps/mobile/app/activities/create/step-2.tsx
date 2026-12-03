import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { DateTimePickerControl as DateTimePicker } from '../../../src/features/activities/components/DateTimePickerControl';
import { VenuePinPickerModal } from '../../../src/features/activities/components/VenuePinPickerModal';
import { ActivityWizardFrame } from '../../../src/features/activities/components/ActivityWizardFrame';
import { useCreateActivityDraftStore } from '../../../src/features/activities/store/createDraftStore';
import { useNeighborhoodsQuery } from '../../../src/features/auth/hooks/useAuthMutations';
import { useOwnProfileQuery } from '../../../src/features/profile/hooks/useProfileQueries';
import { BottomSheet, Button, PickerField, TextInputField } from '../../../src/shared/components';
import type { NeighborhoodDto } from '../../../src/features/auth/api/authApi';
import { containsResidentialKeywords } from '@extroly/contracts';
import { getTextStyle, useTheme } from '../../../src/shared/theme';

type PickerMode = 'date' | 'start' | 'end' | null;

function dayStart(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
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

export default function CreateActivityStepTwoScreen(): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded, radii } = useTheme();
  const profile = useOwnProfileQuery();
  const neighborhoodsQuery = useNeighborhoodsQuery();
  const draft = useCreateActivityDraftStore((state) => state.draft);
  const update = useCreateActivityDraftStore((state) => state.update);
  const [pickerMode, setPickerMode] = useState<PickerMode>(null);
  const [neighborhoodSheet, setNeighborhoodSheet] = useState(false);
  const [pinSheet, setPinSheet] = useState(false);
  const [neighborhoodSearch, setNeighborhoodSearch] = useState('');
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    if (!draft?.neighborhoodId && profile.data?.neighborhood) {
      const neighborhood = profile.data.neighborhood;
      update('neighborhoodId', neighborhood.id);
      update('lat', neighborhood.centroidLat);
      update('lng', neighborhood.centroidLng);
    }
  }, [draft?.neighborhoodId, profile.data?.neighborhood, update]);

  const neighborhoods = neighborhoodsQuery.data ?? [];
  const selectedNeighborhood =
    neighborhoods.find((item) => item.id === draft?.neighborhoodId) ?? profile.data?.neighborhood;
  const filteredNeighborhoods = useMemo(
    () =>
      neighborhoods.filter((item) =>
        item.name.toLowerCase().includes(neighborhoodSearch.trim().toLowerCase()),
      ),
    [neighborhoods, neighborhoodSearch],
  );

  if (!draft) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.surface }]}>
        <ActivityIndicator color={colors.primaryContainer} />
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Restoring your plan draft…
        </Text>
      </View>
    );
  }

  const start = new Date(draft.startTime);
  const end = new Date(draft.endTime);
  const now = Date.now();
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + 60);
  const unsafeText = containsResidentialKeywords(
    `${draft.venueName} ${draft.venueAddress} ${draft.meetingPointInstructions}`,
  );
  const venueNameValid = draft.venueName.trim().length >= 3;
  const addressValid = draft.venueAddress.trim().length >= 5;
  const startValid =
    start.getTime() >= now + 30 * 60 * 1000 && start.getTime() <= maxDate.getTime();
  const endValid =
    end.getTime() > start.getTime() && end.getTime() - start.getTime() <= 12 * 60 * 60 * 1000;
  const latitude = typeof draft.lat === 'number' && Number.isFinite(draft.lat) ? draft.lat : null;
  const longitude = typeof draft.lng === 'number' && Number.isFinite(draft.lng) ? draft.lng : null;
  const hasValidCoordinates = latitude !== null && longitude !== null;
  const locationValid = Boolean(draft.neighborhoodId && hasValidCoordinates);
  const canContinue = Boolean(
    venueNameValid &&
    addressValid &&
    startValid &&
    endValid &&
    locationValid &&
    draft.isPublicVenueConfirmed &&
    !unsafeText,
  );

  const selectDateTime = (next: Date) => {
    if (pickerMode === 'date') {
      const nextStart = new Date(start);
      nextStart.setFullYear(next.getFullYear(), next.getMonth(), next.getDate());
      const wasDefaultDuration = end.getTime() - start.getTime() === 2 * 60 * 60 * 1000;
      update('startTime', nextStart.toISOString());
      if (wasDefaultDuration)
        update('endTime', new Date(nextStart.getTime() + 2 * 60 * 60 * 1000).toISOString());
    } else if (pickerMode === 'start') {
      const nextStart = new Date(start);
      nextStart.setHours(next.getHours(), next.getMinutes(), 0, 0);
      const wasDefaultDuration = end.getTime() - start.getTime() === 2 * 60 * 60 * 1000;
      update('startTime', nextStart.toISOString());
      if (wasDefaultDuration)
        update('endTime', new Date(nextStart.getTime() + 2 * 60 * 60 * 1000).toISOString());
    } else if (pickerMode === 'end') {
      const nextEnd = new Date(end);
      nextEnd.setHours(next.getHours(), next.getMinutes(), 0, 0);
      update('endTime', nextEnd.toISOString());
    }
    setPickerMode(null);
  };

  const selectNeighborhood = (item: NeighborhoodDto) => {
    update('neighborhoodId', item.id);
    update('lat', item.centroidLat);
    update('lng', item.centroidLng);
    setNeighborhoodSearch('');
    setNeighborhoodSheet(false);
  };

  return (
    <>
      <ActivityWizardFrame
        step={2}
        title="Schedule & venue"
        testID="screen-SCR-CRT-02"
        onBack={() => router.back()}
        onContinue={() => {
          setAttempted(true);
          if (canContinue) router.push('/activities/create/step-3');
        }}
        continueLabel="Next: Capacity & cost"
      >
        <View style={styles.dateRow}>
          <PickerField
            label="Activity date"
            value={formatDate(start)}
            placeholder="Choose a date"
            iconName="event"
            onPress={() => setPickerMode('date')}
            errorMessage={
              attempted && !startValid
                ? 'Choose a start at least 30 minutes from now and within 60 days.'
                : null
            }
            style={styles.halfField}
          />
          <PickerField
            label="Starts"
            value={formatTime(start)}
            placeholder="Choose a time"
            iconName="schedule"
            monospaceValue
            onPress={() => setPickerMode('start')}
            errorMessage={attempted && !startValid ? 'Must be 30+ minutes from now.' : null}
            style={styles.halfField}
          />
        </View>
        <PickerField
          label="Ends"
          value={formatTime(end)}
          placeholder="Choose end time"
          iconName="schedule"
          monospaceValue
          onPress={() => setPickerMode('end')}
          errorMessage={attempted && !endValid ? 'End after start, within 12 hours.' : null}
        />

        <View
          style={[
            styles.safetyCallout,
            {
              backgroundColor: colors.warningContainer,
              borderColor: colors.warning,
              borderRadius: radii.lg,
            },
          ]}
        >
          <Text
            style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onWarningContainer }]}
          >
            Public venues only
          </Text>
          <Text
            style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onWarningContainer }]}
          >
            Cafes, parks, turfs, and libraries are welcome. Flats, PGs, and private addresses are
            strictly prohibited.
          </Text>
        </View>

        <PickerField
          label="Pune neighborhood"
          value={selectedNeighborhood?.name}
          placeholder="Choose a neighborhood"
          iconName="location_on"
          onPress={() => setNeighborhoodSheet(true)}
          errorMessage={attempted && !draft.neighborhoodId ? 'Choose a Pune neighborhood.' : null}
        />

        <TextInputField
          label="Public venue name"
          value={draft.venueName}
          onChangeText={(value) => update('venueName', value)}
          placeholder="Cafe, park, library, or sports venue"
          maxLength={100}
          errorMessage={attempted && !venueNameValid ? 'Use at least 3 characters.' : null}
          warningMessage={!unsafeText && draft.venueName ? 'Please use a public place name.' : null}
          testID="activity-venue-name"
        />
        <TextInputField
          label="Public street address or landmark"
          value={draft.venueAddress}
          onChangeText={(value) => update('venueAddress', value)}
          placeholder="Street, area, or nearby landmark"
          maxLength={200}
          errorMessage={attempted && !addressValid ? 'Use at least 5 characters.' : null}
          testID="activity-venue-address"
        />

        <PickerField
          label="Pin the public venue"
          value={
            latitude !== null && longitude !== null
              ? `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
              : null
          }
          placeholder="Choose a location on the map"
          iconName="map"
          onPress={() => setPinSheet(true)}
          errorMessage={
            attempted && !locationValid ? 'Choose a neighborhood and place the venue pin.' : null
          }
          accessibilityHint="Opens a map to place the public venue pin. Exact attendee directions stay private until they join."
          testID="activity-pin-venue"
        />
        {!hasValidCoordinates ? (
          <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Select a neighborhood first to center the map.
          </Text>
        ) : null}

        <TextInputField
          label="Meetup instructions (optional)"
          value={draft.meetingPointInstructions}
          onChangeText={(value) => update('meetingPointInstructions', value)}
          placeholder="For example: meet by the east gate"
          helperText="Only revealed to confirmed attendees."
          maxLength={160}
          showCharCount
          errorMessage={
            unsafeText
              ? 'Remove private home or flat references. Choose a public cafe or park.'
              : null
          }
          testID="activity-meetup-instructions"
        />
        {unsafeText ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[getTextStyle('label-sm', fontsLoaded), { color: colors.error }]}
          >
            Remove private home/flat references — pick a nearby public cafe or park.
          </Text>
        ) : null}

        <Pressable
          accessible
          accessibilityRole="checkbox"
          accessibilityState={{ checked: draft.isPublicVenueConfirmed }}
          onPress={() => update('isPublicVenueConfirmed', !draft.isPublicVenueConfirmed)}
          style={[
            styles.confirmRow,
            {
              borderColor: colors.outlineVariant,
              borderRadius: radii.lg,
              backgroundColor: colors.surfaceContainerLow,
            },
          ]}
          testID="activity-public-venue-confirm"
        >
          <View
            style={[
              styles.checkbox,
              {
                borderColor: draft.isPublicVenueConfirmed
                  ? colors.primaryContainer
                  : colors.outlineVariant,
                backgroundColor: draft.isPublicVenueConfirmed
                  ? colors.primaryContainer
                  : colors.surfaceContainerLowest,
              },
            ]}
          >
            {draft.isPublicVenueConfirmed ? (
              <Text style={{ color: colors.onPrimary }}>✓</Text>
            ) : null}
          </View>
          <Text
            style={[
              getTextStyle('body-sm', fontsLoaded),
              styles.confirmText,
              { color: colors.onSurface },
            ]}
          >
            I confirm this is a public venue and not a private residence.
          </Text>
        </Pressable>
        {attempted && !draft.isPublicVenueConfirmed ? (
          <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.error }]}>
            Confirm the venue is public to continue.
          </Text>
        ) : null}
      </ActivityWizardFrame>

      <DateTimePicker
        visible={pickerMode !== null}
        mode={pickerMode === 'date' ? 'date' : 'time'}
        initialDate={pickerMode === 'end' ? end : start}
        minimumDate={pickerMode === 'date' ? dayStart(new Date()) : undefined}
        maximumDate={pickerMode === 'date' ? dayStart(maxDate) : undefined}
        onCancel={() => setPickerMode(null)}
        onSelect={selectDateTime}
      />

      <BottomSheet
        visible={neighborhoodSheet}
        onClose={() => setNeighborhoodSheet(false)}
        title="Choose a Pune neighborhood"
      >
        <TextInputField
          label="Search"
          value={neighborhoodSearch}
          onChangeText={setNeighborhoodSearch}
          placeholder="Kothrud, Baner, Koregaon Park…"
        />
        {neighborhoodsQuery.isLoading ? (
          <ActivityIndicator color={colors.primaryContainer} />
        ) : null}
        {neighborhoodsQuery.isError ? (
          <View style={styles.sheetMessage}>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}>
              Neighborhoods couldn’t load. Check your connection and retry.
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
                accessibilityState={{ selected: draft.neighborhoodId === item.id }}
                onPress={() => selectNeighborhood(item)}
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
            {filteredNeighborhoods.length === 0 && !neighborhoodsQuery.isLoading ? (
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                No neighborhoods match.
              </Text>
            ) : null}
          </ScrollView>
        )}
      </BottomSheet>

      <VenuePinPickerModal
        visible={pinSheet}
        latitude={latitude}
        longitude={longitude}
        initialLatitude={selectedNeighborhood?.centroidLat ?? 18.5204}
        initialLongitude={selectedNeighborhood?.centroidLng ?? 73.8567}
        onClose={() => setPinSheet(false)}
        onSelect={(lat, lng) => {
          update('lat', lat);
          update('lng', lng);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  dateRow: { flexDirection: 'row', gap: 10 },
  halfField: { flex: 1 },
  safetyCallout: { padding: 14, borderWidth: 1, gap: 5 },
  confirmRow: {
    minHeight: 56,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  confirmText: { flex: 1 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  neighborhoodList: { maxHeight: 420 },
  neighborhoodRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetMessage: { gap: 8 },
});
