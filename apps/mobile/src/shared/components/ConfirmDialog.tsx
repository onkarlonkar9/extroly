import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { getTextStyle, useTheme } from '../theme';
import { Button } from './Button';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
  loading?: boolean;
  dismissibleOnBackdrop?: boolean;
  testID?: string;
}

/**
 * Confirmation modal dialog (UI_UX_BRIEF §11.5). Destructive prompts stay non-dismissible
 * on outside backdrop taps by default so users must decide deliberately.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  destructive = false,
  loading = false,
  dismissibleOnBackdrop = !destructive,
  testID = 'confirm-dialog',
}: ConfirmDialogProps): React.JSX.Element | null {
  const { colors, elevation, fontsLoaded, radii } = useTheme();

  if (!visible) {
    return null;
  }

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={loading ? undefined : onCancel}
      statusBarTranslucent
    >
      <View style={styles.backdropContainer}>
        <Pressable
          accessible={dismissibleOnBackdrop && !loading}
          accessibilityRole="button"
          accessibilityLabel={`Dismiss ${title}`}
          disabled={!dismissibleOnBackdrop || loading}
          onPress={dismissibleOnBackdrop && !loading ? onCancel : undefined}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrimModal }]}
          testID={`${testID}-backdrop`}
        />

        <View
          accessibilityViewIsModal
          style={[
            styles.dialogCard,
            elevation.level3,
            {
              borderRadius: radii['2xl'],
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
            },
          ]}
          testID={testID}
        >
          <Text
            allowFontScaling
            maxFontSizeMultiplier={1.3}
            accessibilityRole="header"
            style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}
          >
            {title}
          </Text>

          <Text
            allowFontScaling
            maxFontSizeMultiplier={1.35}
            style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
          >
            {message}
          </Text>

          <View style={styles.actions}>
            <Button
              label={cancelLabel}
              variant="secondary"
              disabled={loading}
              onPress={onCancel}
              fullWidth
              testID={`${testID}-cancel`}
            />
            <Button
              label={confirmLabel}
              variant={destructive ? 'destructive' : 'primary'}
              loading={loading}
              onPress={onConfirm}
              fullWidth
              testID={`${testID}-confirm`}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdropContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  dialogCard: {
    width: '90%',
    maxWidth: 340,
    borderWidth: 1,
    padding: 24,
    gap: 12,
  },
  actions: {
    marginTop: 8,
    gap: 10,
  },
});
