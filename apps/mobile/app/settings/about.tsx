import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppIcon,
  ExtrolyBrandMark,
  PillBadge,
  TopAppHeader,
} from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';

export default function AboutExtrolyScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-settings-about">
      <TopAppHeader
        variant="stickyBar"
        title="About EXTROLY"
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
            },
          ]}
        >
          <ExtrolyBrandMark size={48} accessibilityLabel="Extroly" />
          <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
            EXTROLY · Pune Edition
          </Text>
          <PillBadge label="Version 1.4.0 · Verified Local Atlas" tone="secondary" />
          <Text
            style={[
              getTextStyle('body-md', fontsLoaded),
              styles.centered,
              { color: colors.onSurfaceVariant },
            ]}
          >
            Activity-first social plans for small groups in public Pune spaces — designed for genuine friendships, hobby circles, and safe IRL connections.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
            },
          ]}
        >
          <View style={styles.pillar}>
            <AppIcon name="verified_user" size={20} color={colors.primary} />
            <View style={styles.pillarCopy}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Public Venues Only
              </Text>
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                Meetups are anchored at trusted Pune cafes, parks, studios, and public landmarks.
              </Text>
            </View>
          </View>
          <View style={styles.pillar}>
            <AppIcon name="groups" size={20} color={colors.secondary} />
            <View style={styles.pillarCopy}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Friendships First
              </Text>
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                EXTROLY connects neighbors around shared hobbies and plans — never dating swipes.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  heroCard: {
    padding: 24,
    borderWidth: 1,
    alignItems: 'center',
    gap: 10,
  },
  centered: { textAlign: 'center' },
  card: { padding: 18, borderWidth: 1, gap: 16 },
  pillar: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  pillarCopy: { flex: 1, gap: 2 },
});
