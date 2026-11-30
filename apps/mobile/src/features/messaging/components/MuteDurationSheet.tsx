import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Button } from '../../../shared/components/Button';
import { getTextStyle, useTheme } from '../../../shared/theme';

export type MuteDuration = '8H' | '1W' | 'FOREVER' | 'UNMUTE';

export interface MuteDurationSheetProps {
  visible: boolean;
  muted: boolean;
  loading?: boolean;
  onClose: () => void;
  onSelect: (duration: MuteDuration) => void;
}

export function MuteDurationSheet({
  visible,
  muted,
  loading = false,
  onClose,
  onSelect,
}: MuteDurationSheetProps): React.JSX.Element | null {
  const { colors, fontsLoaded } = useTheme();
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Mute conversation"
      testID="mute-duration-sheet"
    >
      <View style={styles.content}>
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Choose how long notifications stay quiet.
        </Text>
        {[
          { duration: '8H', label: 'For 8 hours' },
          { duration: '1W', label: 'For 1 week' },
          { duration: 'FOREVER', label: 'Until I turn it back on' },
          ...(muted ? [{ duration: 'UNMUTE', label: 'Turn notifications back on' }] : []),
        ].map((item) => (
          <Button
            key={item.duration}
            label={item.label}
            variant={item.duration === 'UNMUTE' ? 'tertiary' : 'secondary'}
            fullWidth
            loading={loading}
            disabled={loading}
            onPress={() => onSelect(item.duration as MuteDuration)}
          />
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({ content: { gap: 10, paddingBottom: 8 } });
