import React, { useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { resolveCategoryCoverIllustration } from '../assets/illustrations';
import { getTextStyle, useTheme } from '../theme';
import type { CommunitySummary } from '../models/activity';
import { Button } from './Button';
import { EditorialIllustration } from './EditorialIllustration';

export interface CommunityCardProps {
  community: CommunitySummary;
  onPress: () => void;
  onJoinPress?: () => void;
  isJoining?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function CommunityCard({
  community,
  onPress,
  onJoinPress,
  isJoining = false,
  style,
  testID,
}: CommunityCardProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const [imageFailed, setImageFailed] = useState(false);
  const remoteCover = /^https?:\/\//i.test(community.coverUrl) && !imageFailed;
  const illustration = resolveCategoryCoverIllustration(community.categorySlug);

  return (
    <View
      style={[
        styles.card,
        {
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
        accessibilityLabel={`${community.name}, ${community.memberCount} members, ${community.categoryName}${community.neighborhoodName ? `, near ${community.neighborhoodName}` : ''}`}
        onPress={onPress}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        {remoteCover ? (
          <Image
            source={{ uri: community.coverUrl }}
            contentFit="cover"
            cachePolicy="memory-disk"
            onError={() => setImageFailed(true)}
            style={[styles.cover, { borderRadius: radii.lg }]}
            accessibilityLabel={`${community.categoryName} community cover`}
          />
        ) : (
          <EditorialIllustration name={illustration.key} width={56} height={56} borderRadius={16} />
        )}
        <View style={styles.copy}>
          <Text
            numberOfLines={1}
            style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}
          >
            {community.name}
          </Text>
          <Text
            numberOfLines={1}
            style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
          >
            {`${community.memberCount} members · ${community.categoryName}`}
          </Text>
          {community.neighborhoodName ? (
            <Text
              numberOfLines={1}
              style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              {community.neighborhoodName}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {onJoinPress ? (
        <Button
          label={community.isJoined ? 'Joined' : 'Join'}
          accessibilityLabel={
            community.isJoined ? `Leave ${community.name}` : `Join ${community.name}`
          }
          accessibilityHint={community.isJoined ? 'Tap to leave this community.' : undefined}
          compact
          variant={community.isJoined ? 'secondary' : 'primary'}
          disabled={!onJoinPress}
          loading={isJoining}
          onPress={onJoinPress}
          testID={testID ? `${testID}-join` : 'community-card-join'}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 84,
    width: 300,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  body: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cover: {
    width: 56,
    height: 56,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  pressed: {
    opacity: 0.82,
  },
});
