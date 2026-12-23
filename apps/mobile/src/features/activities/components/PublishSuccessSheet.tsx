import React from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { useCreateInviteMutation } from '../../social/hooks/usePhase23';
import { BottomSheet, Button, EditorialIllustration } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { createActivityShareMessage } from '../activitySharing';
import { useToastStore } from '../../../shared/store/toastStore';

export function PublishSuccessSheet({
  visible,
  activityId,
  activityTitle,
  onViewPlan,
  onMyActivities,
}: {
  visible: boolean;
  activityId: string;
  activityTitle?: string;
  onViewPlan: () => void;
  onMyActivities: () => void;
}): React.JSX.Element | null {
  const { colors, fontsLoaded, radii } = useTheme();
  const createInvite = useCreateInviteMutation();
  const showToast = useToastStore((state) => state.showToast);

  const sharePlan = async () => {
    const title = activityTitle?.trim() || 'my new plan on Extroly';
    try {
      const invite = await createInvite.mutateAsync({
        inviteType: 'ACTIVITY_INVITE',
        targetActivityId: activityId,
        maxUses: 25,
      });
      await Share.share({
        title,
        message: createActivityShareMessage(activityId, title, 'Pune', invite.shareUrl),
      });
    } catch {
      showToast({ message: 'Could not create an activity invite. Please try again.' });
    }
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
          onPress={() => void sharePlan()}
          fullWidth
          iconName="share"
          loading={createInvite.isPending}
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
