import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon, Button } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';

export function LocationPermissionModal({
  visible,
  onAllow,
  onChooseManually,
}: {
  visible: boolean;
  onAllow: () => void;
  onChooseManually: () => void;
}): React.JSX.Element | null {
  const { colors, fontsLoaded, radii } = useTheme();
  if (!visible) return null;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onChooseManually}
    >
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close location explanation"
          onPress={onChooseManually}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrimModal }]}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.dialog,
            { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii['2xl'] },
          ]}
        >
          <View
            style={[
              styles.iconWrap,
              { backgroundColor: colors.secondaryContainer, borderRadius: radii.full },
            ]}
          >
            <AppIcon name="location_on" size={24} color={colors.onSecondaryContainer} />
          </View>
          <Text
            accessibilityRole="header"
            style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}
          >
            Find your Pune neighborhood
          </Text>
          <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Your location is used once to suggest a nearby neighborhood. We don’t save your precise
            coordinates, and you can choose a neighborhood yourself.
          </Text>
          <Button label="Use my location" fullWidth onPress={onAllow} iconName="my_location" />
          <Button
            label="Choose manually"
            variant="tertiary"
            compact
            fullWidth
            onPress={onChooseManually}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  dialog: { marginHorizontal: 12, marginBottom: 12, padding: 24, gap: 16 },
  iconWrap: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
