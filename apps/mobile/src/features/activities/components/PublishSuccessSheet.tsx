import React from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { BottomSheet, Button, EditorialIllustration } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';

export function PublishSuccessSheet({
  visible,
  activityTitle,
  onViewPlan,
  onMyActivities,
}: {
  visible: boolean;
  activityTitle?: string;
  onViewPlan: () => void;
  onMyActivities: () => void;
}): React.JSX.Element | null {
  const { colors, fontsLoaded, radii } = useTheme();

  const sharePlan = () => {
    const title = activityTitle?.trim() || 'my new plan on Extroly';
    void Share.share({
      message: `Join me for ${title} in Pune on Extroly!`,
    });
  };

  return (
    <BottomSheet visible={visible} onClose={onMyActivities} title="Your activity is ready!">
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
        Your activity and group chat are live in Pune. Share with friends or jump straight into your
        plan.
      </Text>
      <View style={styles.actions}>
        <Button label="View activity" onPress={onViewPlan} fullWidth iconName="arrow_forward" />
        <Button
          label="Share & invite"
          variant="secondary"
          onPress={sharePlan}
          fullWidth
          iconName="share"
        />
        <Button label="My Activities" variant="tertiary" onPress={onMyActivities} fullWidth />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  art: { overflow: 'hidden', marginBottom: 14 },
  copy: { lineHeight: 22, marginBottom: 16 },
  actions: { gap: 8 },
});
