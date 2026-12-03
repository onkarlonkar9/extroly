import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../../../shared/components/AppIcon';
import { getTextStyle, useTheme } from '../../../shared/theme';

export function BlockedGroupNotice(): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: colors.warningContainer, borderRadius: radii.lg }]}
      testID="blocked-group-notice"
    >
      <AppIcon name="block" size={18} color={colors.onWarningContainer} />
      <Text
        style={[getTextStyle('body-sm', fontsLoaded), styles.text, { color: colors.onSurface }]}
      >
        A member you blocked is in this plan — their messages are hidden
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  text: { flex: 1 },
});
