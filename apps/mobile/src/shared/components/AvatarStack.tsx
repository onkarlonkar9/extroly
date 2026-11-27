import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { getTextStyle, TABULAR_NUMS_STYLE, useTheme } from '../theme';
import { Avatar, type AvatarSize } from './Avatar';

export interface AvatarStackMember {
  id: string;
  name: string;
  avatarUri?: string | null;
}

export interface AvatarStackProps {
  members: readonly AvatarStackMember[];
  totalCount?: number;
  maxVisible?: number;
  size?: Extract<AvatarSize, 28 | 36 | 44>;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Overlapping circular attendee stack (`-8dp` overlap, `2dp` `#FFFFFF` cutout ring,
 * capped at max 3 avatars + `+N` Cobalt pill per UI_UX_BRIEF §15.3).
 */
export function AvatarStack({
  members,
  totalCount,
  maxVisible = 3,
  size = 36,
  style,
  testID,
}: AvatarStackProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const visible = members.slice(0, maxVisible);
  const actualTotal = Math.max(totalCount ?? members.length, members.length);
  const overflowCount = Math.max(0, actualTotal - visible.length);

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${actualTotal} participants`}
      style={[styles.row, style]}
      testID={testID}
    >
      {visible.map((member, index) => (
        <View key={member.id} style={index > 0 ? styles.overlap : undefined}>
          <Avatar
            name={member.name}
            uri={member.avatarUri}
            size={size}
            borderColor={colors.surfaceContainerLowest}
            borderWidth={2}
          />
        </View>
      ))}

      {overflowCount > 0 ? (
        <View
          style={[
            styles.overlap,
            styles.overflowPill,
            {
              width: size,
              height: size,
              borderRadius: radii.full,
              backgroundColor: colors.primaryContainer,
              borderColor: colors.surfaceContainerLowest,
            },
          ]}
          testID="avatar-stack-overflow"
        >
          <Text
            allowFontScaling={false}
            style={[
              getTextStyle('label-sm', fontsLoaded),
              TABULAR_NUMS_STYLE,
              { color: colors.onPrimary },
            ]}
          >
            {`+${overflowCount}`}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  overlap: {
    marginLeft: -8,
  },
  overflowPill: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
