import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../../shared/components/Button';
import { getTextStyle, useTheme } from '../../../shared/theme';

interface PrePermissionModalProps {
  visible: boolean;
  loading?: boolean;
  onEnable: () => void;
  onDismiss: () => void;
}

export function PrePermissionModal({
  visible,
  loading = false,
  onEnable,
  onDismiss,
}: PrePermissionModalProps): React.JSX.Element | null {
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  if (!visible) return null;

  return (
    <Modal
      transparent
      visible
      animationType="fade"
      onRequestClose={loading ? undefined : onDismiss}
      statusBarTranslucent
    >
      <View style={[styles.backdrop, { backgroundColor: colors.scrimModal }]}>
        <View
          style={[
            styles.card,
            elevation.level3,
            { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii['2xl'] },
          ]}
        >
          <Text style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}>
            Keep your plans close
          </Text>
          <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Get a heads-up about plan updates, meetup reminders, and messages. You can still see
            every update in your notifications if you skip this.
          </Text>
          <Button
            label="Enable notifications"
            iconName="notifications"
            onPress={onEnable}
            loading={loading}
            fullWidth
          />
          <Button
            label="Maybe later"
            variant="tertiary"
            disabled={loading}
            onPress={onDismiss}
            fullWidth
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 380, padding: 24, gap: 14 },
});
