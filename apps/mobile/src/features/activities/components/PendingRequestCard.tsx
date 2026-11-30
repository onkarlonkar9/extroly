import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Avatar } from '../../../shared/components/Avatar';
import { Button } from '../../../shared/components/Button';
import { usePublicProfileQuery } from '../../profile/hooks/useProfileQueries';
import type { ActivityParticipantsResponse } from '../api/activitiesApi';
import { getTextStyle, useTheme } from '../../../shared/theme';

type JoinRequest = NonNullable<ActivityParticipantsResponse['pendingRequests']>[number];

export interface PendingRequestCardProps {
  request: JoinRequest;
  interestNamesById: ReadonlyMap<string, string>;
  busy?: boolean;
  full?: boolean;
  onApprove: () => void;
  onDecline: () => void;
}

function formatRequestedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

export function PendingRequestCard({
  request,
  interestNamesById,
  busy = false,
  full = false,
  onApprove,
  onDecline,
}: PendingRequestCardProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const profileQuery = usePublicProfileQuery(request.userId);
  const profile = profileQuery.data;
  const sharedInterests = (profile?.sharedInterestIds ?? [])
    .map((id) => interestNamesById.get(id))
    .filter((name): name is string => Boolean(name));
  const displayName = profile?.displayName ?? request.displayName;
  const neighborhood = profile?.neighborhood?.name;
  const attendedCount = profile?.stats?.attendedCount;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
          borderRadius: radii.xl,
        },
      ]}
      testID={`pending-request-${request.requestId}`}
    >
      <View style={styles.personRow}>
        <Avatar name={displayName} uri={profile?.avatarUrl ?? request.avatarUrl} size={48} />
        <View style={styles.personCopy}>
          <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
            {displayName}
          </Text>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {neighborhood
              ? `${neighborhood} · Pune`
              : profileQuery.isLoading
                ? 'Loading profile details…'
                : 'Pune member'}
          </Text>
        </View>
      </View>

      <View style={styles.profileFacts}>
        {sharedInterests.length > 0 ? (
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            <Text style={{ color: colors.onSurface, fontWeight: '600' }}>Shared interests: </Text>
            {sharedInterests.slice(0, 3).join(' · ')}
          </Text>
        ) : null}
        {typeof attendedCount === 'number' ? (
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Attended {attendedCount} {attendedCount === 1 ? 'plan' : 'plans'}
          </Text>
        ) : null}
      </View>

      {request.introNote ? (
        <View
          style={[
            styles.note,
            { borderLeftColor: colors.secondary, backgroundColor: colors.surfaceContainerLowest },
          ]}
        >
          <Text
            style={[
              getTextStyle('body-sm', fontsLoaded),
              styles.italic,
              { color: colors.onSurface },
            ]}
          >
            “{request.introNote}”
          </Text>
        </View>
      ) : null}

      <Text style={[getTextStyle('mono-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
        Requested {formatRequestedAt(request.createdAt)}
      </Text>

      <View style={styles.actions}>
        <Button
          label="Decline"
          variant="secondary"
          disabled={busy}
          onPress={onDecline}
          fullWidth
          accessibilityLabel={`Decline ${displayName}`}
        />
        <Button
          label={full ? 'Activity full' : 'Approve'}
          disabled={busy || full}
          loading={busy}
          onPress={onApprove}
          fullWidth
          accessibilityLabel={`Approve ${displayName}`}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderWidth: 1, gap: 12 },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  personCopy: { flex: 1, gap: 3 },
  profileFacts: { gap: 4 },
  note: { borderLeftWidth: 3, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10 },
  italic: { fontStyle: 'italic' },
  actions: { flexDirection: 'row', gap: 10 },
});
