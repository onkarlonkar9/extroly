import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Button } from '../../../shared/components/Button';
import { AppIcon, type AppIconName } from '../../../shared/components/AppIcon';
import { getTextStyle, useTheme } from '../../../shared/theme';

const SAFETY_TIPS: Array<{ icon: AppIconName; title: string; detail: string }> = [
  { icon: 'location_on', title: 'Meet in public', detail: 'Choose the listed public venue.' },
  { icon: 'person', title: 'Tell someone', detail: 'Share your plan with a friend.' },
  {
    icon: 'chat_bubble',
    title: 'Keep chat in Extroly',
    detail: 'Use the activity chat for logistics.',
  },
  { icon: 'directions', title: 'Plan your own ride', detail: 'Keep control of how you get there.' },
];

export interface SafetyChecklistSheetProps {
  visible: boolean;
  loading?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function SafetyChecklistSheet({
  visible,
  loading = false,
  onClose,
  onConfirm,
}: SafetyChecklistSheetProps): React.JSX.Element | null {
  const { colors, fontsLoaded, radii } = useTheme();

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Before you meet"
      testID="safety-checklist"
    >
      <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
        A few simple habits help keep in-person plans comfortable.
      </Text>
      {SAFETY_TIPS.map((tip) => (
        <View
          key={tip.title}
          style={[
            styles.tipRow,
            { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.lg },
          ]}
        >
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: colors.secondaryContainer, borderRadius: radii.full },
            ]}
          >
            <AppIcon name={tip.icon} size={18} color={colors.onSecondaryContainer} />
          </View>
          <View style={styles.tipCopy}>
            <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.onSurface }]}>
              {tip.title}
            </Text>
            <Text
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              {tip.detail}
            </Text>
          </View>
        </View>
      ))}
      <Button
        label="Got it, confirm spot"
        loading={loading}
        onPress={onConfirm}
        fullWidth
        testID="safety-checklist-confirm"
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  iconCircle: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  tipCopy: { flex: 1, gap: 2 },
});
