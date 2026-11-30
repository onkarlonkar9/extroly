import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet, Button, EditorialIllustration } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';

export function PublishSuccessSheet({
  visible,
  onViewPlan,
  onMyActivities,
}: {
  visible: boolean;
  onViewPlan: () => void;
  onMyActivities: () => void;
}): React.JSX.Element | null {
  const { colors, fontsLoaded, radii } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onMyActivities} title="Your plan is live in Pune!">
      <View
        style={[
          styles.art,
          { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.xl },
        ]}
      >
        <EditorialIllustration name="cover_outdoors" height={130} borderRadius={radii.xl} />
      </View>
      <Text
        style={[
          getTextStyle('body-md', fontsLoaded),
          styles.copy,
          { color: colors.onSurfaceVariant },
        ]}
      >
        Your activity and group chat are ready. You can start coordinating with people who join.
      </Text>
      <Button label="View plan" onPress={onViewPlan} fullWidth iconName="arrow_forward" />
      <Button label="My Activities" variant="secondary" onPress={onMyActivities} fullWidth />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  art: { overflow: 'hidden', marginBottom: 14 },
  copy: { lineHeight: 22, marginBottom: 18 },
});
