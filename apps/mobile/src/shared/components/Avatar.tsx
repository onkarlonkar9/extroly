import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { getTextStyle, useTheme } from '../theme';
import { AppIcon } from './AppIcon';

export type AvatarSize = 28 | 36 | 44 | 48 | 80 | 96;

export interface AvatarProps {
  name: string;
  uri?: string | null;
  size?: AvatarSize;
  borderColor?: string;
  borderWidth?: number;
  editable?: boolean;
  onEditPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Extract uppercase initials safely from a member's display name. */
export function extractInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) {
    return 'EX';
  }
  const first = parts[0]?.charAt(0) ?? '';
  const second =
    parts.length > 1 ? (parts[parts.length - 1]?.charAt(0) ?? '') : (parts[0]?.charAt(1) ?? '');
  return `${first}${second}`.toUpperCase();
}

/**
 * Strictly circular human portrait component (`radii.full`, UI_UX_BRIEF §15.3) with crisp
 * `#E0E1F4` initials fallback and optional profile edit badge.
 */
export function Avatar({
  name,
  uri,
  size = 44,
  borderColor,
  borderWidth = 0,
  editable = false,
  onEditPress,
  accessibilityLabel,
  style,
  testID,
}: AvatarProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(uri && uri.trim().length > 0 && !imageFailed);
  const resolvedLabel = accessibilityLabel ?? `${name}'s avatar`;
  const initialsFontSize = Math.max(11, Math.round(size * 0.36));

  return (
    <View style={[{ width: size, height: size }, style]} testID={testID}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={resolvedLabel}
        style={[
          styles.circle,
          {
            width: size,
            height: size,
            borderRadius: radii.full,
            backgroundColor: colors.surfaceVariant,
            borderColor: borderColor ?? colors.outlineVariant,
            borderWidth,
          },
        ]}
      >
        {showImage ? (
          <Image
            source={{ uri: uri ?? undefined }}
            style={{
              width: size - borderWidth * 2,
              height: size - borderWidth * 2,
              borderRadius: radii.full,
            }}
            contentFit="cover"
            cachePolicy="memory-disk"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <Text
            allowFontScaling={false}
            style={[
              getTextStyle(size >= 80 ? 'headline-md' : 'label-md', fontsLoaded),
              {
                color: colors.primary,
                fontSize: initialsFontSize,
                lineHeight: initialsFontSize + 4,
              },
            ]}
          >
            {extractInitials(name)}
          </Text>
        )}
      </View>

      {editable && onEditPress ? (
        <Pressable
          accessible
          accessibilityRole="button"
          accessibilityLabel={`Edit ${name}'s photo`}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          onPress={onEditPress}
          style={[
            styles.editBadge,
            {
              borderRadius: radii.full,
              backgroundColor: colors.primaryContainer,
              borderColor: colors.surfaceContainerLowest,
            },
          ]}
        >
          <AppIcon name="edit" size={15} color={colors.onPrimary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
