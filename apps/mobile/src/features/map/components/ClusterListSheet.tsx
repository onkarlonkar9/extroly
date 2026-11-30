import React from 'react';
import { ScrollView, StyleSheet, Text, Pressable, View } from 'react-native';
import { BottomSheet } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';

export interface ClusterListEntry {
  id: string;
  title: string;
  detail: string;
  accessibilityLabel: string;
  onSelect: () => void;
}

export function ClusterListSheet({
  visible,
  entries,
  onClose,
}: {
  visible: boolean;
  entries: ClusterListEntry[];
  onClose: () => void;
}): React.JSX.Element | null {
  const { colors, fontsLoaded } = useTheme();
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Browse map plans"
      maxHeightRatio={0.6}
      testID="map-cluster-list-sheet"
    >
      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {entries.length === 0 ? (
          <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Search this area to find plans around here.
          </Text>
        ) : (
          entries.map((entry) => (
            <Pressable
              key={entry.id}
              accessible
              accessibilityRole="button"
              accessibilityLabel={entry.accessibilityLabel}
              onPress={entry.onSelect}
              style={({ pressed }) => [
                styles.row,
                { borderBottomColor: colors.outlineVariant },
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.copy}>
                <Text
                  numberOfLines={2}
                  style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}
                >
                  {entry.title}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {entry.detail}
                </Text>
              </View>
              <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
                View
              </Text>
            </Pressable>
          ))
        )}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { maxHeight: 360 },
  content: { paddingBottom: 8 },
  row: {
    minHeight: 68,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  pressed: { opacity: 0.78 },
});
