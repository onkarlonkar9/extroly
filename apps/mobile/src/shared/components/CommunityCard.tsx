import React, { useState } from 'react';
import { Image } from 'expo-image';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { resolveCategoryCoverIllustration } from '../assets/illustrations';
import { getTextStyle, useTheme } from '../theme';
import type { CommunitySummary } from '../models/activity';
import { AppIcon } from './AppIcon';
import { Button } from './Button';
import { EditorialIllustration } from './EditorialIllustration';
import { PillBadge } from './PillBadge';

export interface CommunityCardProps {
  community: CommunitySummary;
  onPress: () => void;
  onJoinPress?: () => void;
  isJoining?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

function resolvePrivacyMeta(visibility?: CommunitySummary['visibility']) {
  switch (visibility) {
    case 'CLOSE_FRIENDS':
      return { label: 'Close Friends', icon: 'favorite' as const, tone: 'secondary' as const };
    case 'PRIVATE':
      return { label: 'Private', icon: 'lock' as const, tone: 'neutral' as const };
    default:
      return { label: 'Public', icon: 'public' as const, tone: 'primary' as const };
  }
}

export function CommunityCard({
  community,
  onPress,
  onJoinPress,
  isJoining = false,
  style,
  testID,
}: CommunityCardProps): React.JSX.Element {
  const { width: windowWidth } = useWindowDimensions();
  const { colors, fontsLoaded, radii } = useTheme();
  const [imageFailed, setImageFailed] = useState(false);
  const remoteCover = /^https?:\/\//i.test(community.coverUrl) && !imageFailed;
  const illustration = resolveCategoryCoverIllustration(community.categorySlug);
  const privacy = resolvePrivacyMeta(community.visibility);
  const capacityLabel = community.maxMembers
    ? `${community.memberCount}/${community.maxMembers} members`
    : `${community.memberCount} members`;
  const isPendingRequest = community.viewerRequestStatus === 'PENDING';
  const isFull = Boolean(community.isFull);
  const isClosed = community.isOpenForJoining === false;
  const defaultCardWidth = Math.min(Math.max(windowWidth - 48, 272), 344);

  let actionLabel = 'Join';
  let actionDisabled = false;
  let actionHandler: (() => void) | undefined = onJoinPress;
  if (community.isJoined) {
    actionLabel = 'Open Group';
    actionHandler = onPress;
  } else if (isFull) {
    actionLabel = 'Group Full';
    actionDisabled = true;
  } else if (isClosed) {
    actionLabel = 'Closed';
    actionDisabled = true;
  } else if (isPendingRequest) {
    actionLabel = 'Requested';
    actionDisabled = true;
  } else if (
    community.joinPolicy === 'APPROVAL_REQUIRED' ||
    community.visibility === 'PRIVATE' ||
    community.visibility === 'CLOSE_FRIENDS'
  ) {
    actionLabel = 'Request';
  }

  const showFooterAction = Boolean(onJoinPress || community.isJoined);

  return (
    <View
      style={[
        styles.card,
        {
          width: defaultCardWidth,
          borderRadius: 20,
          backgroundColor: colors.surfaceContainerLowest,
          borderColor: colors.outlineVariant,
        },
        style,
      ]}
      testID={testID ?? 'community-card'}
    >
      <Pressable
        accessible
        accessibilityRole="button"
        accessibilityLabel={`${community.name}, ${privacy.label}, ${capacityLabel}, ${community.categoryName}${community.hostName ? `, hosted by ${community.hostName}` : ''}`}
        onPress={onPress}
        style={({ pressed }) => [styles.topSection, pressed && styles.pressed]}
      >
        <View style={styles.headerRow}>
          {remoteCover ? (
            <Image
              source={{ uri: community.coverUrl }}
              contentFit="cover"
              cachePolicy="memory-disk"
              onError={() => setImageFailed(true)}
              style={[styles.cover, { borderRadius: radii.full }]}
              accessibilityLabel={`${community.categoryName} community cover`}
            />
          ) : (
            <EditorialIllustration name={illustration.key} width={52} height={52} borderRadius={26} />
          )}

          <View style={styles.titleBlock}>
            <Text
              numberOfLines={1}
              style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}
            >
              {community.name}
            </Text>

            <View style={styles.countLine}>
              <AppIcon name="groups" size={14} color={colors.onSurfaceVariant} />
              <Text
                numberOfLines={1}
                style={[
                  getTextStyle('label-sm', fontsLoaded),
                  styles.shrinkText,
                  { color: colors.onSurfaceVariant },
                ]}
              >
                {capacityLabel}
                {community.hostName ? ` · Host: ${community.hostName}` : ''}
              </Text>
            </View>

            <Text
              numberOfLines={1}
              style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              {community.neighborhoodName
                ? `${community.neighborhoodName} · ${community.categoryName}`
                : community.categoryName}
            </Text>
          </View>
        </View>

        {community.description ? (
          <Text
            numberOfLines={2}
            style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
          >
            {community.description}
          </Text>
        ) : null}
      </Pressable>

      <View style={styles.footerRow}>
        <View style={styles.metaBadges}>
          <PillBadge label={privacy.label} tone={privacy.tone} iconName={privacy.icon} />
          {isFull ? <PillBadge label="Group Full" tone="warning" iconName="group" /> : null}
        </View>

        {showFooterAction ? (
          <Button
            label={actionLabel}
            accessibilityLabel={
              community.isJoined
                ? `Open ${community.name}`
                : isFull
                  ? `${community.name} is full`
                  : `${actionLabel} ${community.name}`
            }
            compact
            variant={community.isJoined || actionDisabled ? 'secondary' : 'primary'}
            disabled={actionDisabled || !actionHandler}
            loading={isJoining}
            onPress={actionHandler}
            style={styles.actionBtn}
            testID={testID ? `${testID}-join` : 'community-card-join'}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  topSection: {
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cover: {
    width: 52,
    height: 52,
    flexShrink: 0,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  countLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 0,
  },
  shrinkText: {
    flexShrink: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 2,
  },
  metaBadges: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  actionBtn: {
    flexShrink: 0,
  },
  pressed: {
    opacity: 0.82,
  },
});
