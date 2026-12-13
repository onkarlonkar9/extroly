import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCreateActivityDraftStore } from '../../../src/features/activities/store/createDraftStore';
import { useMyActivitiesQuery } from '../../../src/features/activities/hooks/useActivityDetail';
import { useOwnProfileQuery } from '../../../src/features/profile/hooks/useProfileQueries';
import {
  ActivityCard,
  AppIcon,
  Button,
  ExtrolyBrandMark,
  IconButton,
  TopAppHeader,
  type AppIconName,
} from '../../../src/shared/components';
import { getTextStyle, useTheme } from '../../../src/shared/theme';

interface QuickTemplate {
  id: string;
  title: string;
  subtitle: string;
  prefillTitle: string;
  categorySlug: string;
  iconName: AppIconName;
  fullWidth?: boolean;
}

const TEMPLATES: readonly QuickTemplate[] = [
  {
    id: 'cafe',
    title: 'Cafe & Board Games',
    subtitle: 'Relaxed meetup over coffee',
    prefillTitle: 'Filter Coffee & Tabletop Games',
    categorySlug: 'cafes',
    iconName: 'local_cafe',
  },
  {
    id: 'walk',
    title: 'Beginner Walks',
    subtitle: 'Easy paced public routes',
    prefillTitle: 'Morning Vetal Tekdi Walk',
    categorySlug: 'outdoors',
    iconName: 'landscape',
  },
  {
    id: 'badminton',
    title: 'Badminton Session',
    subtitle: 'Confirmed turf or indoor court',
    prefillTitle: 'Morning Badminton Doubles Rally',
    categorySlug: 'sports',
    iconName: 'sports_tennis',
    fullWidth: true,
  },
];

/**
 * Stitch `create_activity` template hub letting hosts launch from Pune templates,
 * start from scratch, or jump to Spontaneous Quick Plans while viewing recent hosted plans.
 */
export default function CreateActivityHubScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const profile = useOwnProfileQuery();
  const ensureDraft = useCreateActivityDraftStore((state) => state.ensureDraft);
  const resetDraft = useCreateActivityDraftStore((state) => state.resetDraft);
  const myCreated = useMyActivitiesQuery('created');
  const recent = myCreated.data?.pages.flatMap((page) => page.items).slice(0, 3) ?? [];

  const startWithTemplate = (template?: QuickTemplate) => {
    const userId = profile.data?.id;
    resetDraft();
    if (userId) {
      ensureDraft(
        userId,
        template
          ? {
              title: template.prefillTitle,
              categorySlug: template.categorySlug,
              neighborhoodId: profile.data?.neighborhood?.id,
            }
          : { neighborhoodId: profile.data?.neighborhood?.id },
      );
    }
    router.push({
      pathname: '/activities/create/step-1',
      params: template
        ? { title: template.prefillTitle, category: template.categorySlug }
        : undefined,
    });
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.surfaceContainerLowest }]} testID="screen-create-hub">
      <TopAppHeader
        variant="illustratedHero"
        illustration="hero_explore_pune"
        heroHeight={196}
        topLeftSlot={
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
            style={[
              styles.brandPill,
              { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.full },
            ]}
          >
            <AppIcon name="arrow_back" size={16} color={colors.onSurface} />
            <ExtrolyBrandMark size={18} accessibilityLabel="Extroly" />
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
              EXTROLY
            </Text>
          </Pressable>
        }
        topRightSlot={
          <IconButton
            iconName="notifications"
            accessibilityLabel="Notifications"
            surface="neutral"
            onPress={() => router.push('/notifications' as Href)}
          />
        }
        bottomContent={
          <View style={styles.heroBottom}>
            <Text style={[getTextStyle('headline-lg', fontsLoaded), { color: colors.onPrimary }]}>
              Create Activity
            </Text>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onPrimary }]}>
              Host a game, coffee meetup, or walk in Pune.
            </Text>
          </View>
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.sheet,
          {
            backgroundColor: colors.surfaceContainerLowest,
            borderTopLeftRadius: radii['2xl'],
            borderTopRightRadius: radii['2xl'],
            paddingBottom: insets.bottom + 28,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.grid}>
          {TEMPLATES.map((template) => (
            <Pressable
              key={template.id}
              accessible
              accessibilityRole="button"
              onPress={() => startWithTemplate(template)}
              style={({ pressed }) => [
                template.fullWidth ? styles.templateRowCard : styles.templateHalfCard,
                {
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
                pressed && styles.pressed,
              ]}
              testID={`create-template-${template.id}`}
            >
              <View
                style={[
                  styles.templateIcon,
                  {
                    backgroundColor: colors.surfaceContainerLowest,
                    borderColor: colors.outlineVariant,
                    borderRadius: radii.full,
                  },
                ]}
              >
                <AppIcon name={template.iconName} size={22} color={colors.primary} />
              </View>
              <View style={template.fullWidth ? styles.templateCopyFlex : styles.templateCopy}>
                <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                  {template.title}
                </Text>
                <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                  {template.subtitle}
                </Text>
              </View>
              {template.fullWidth ? (
                <AppIcon name="chevron_right" size={20} color={colors.primary} />
              ) : null}
            </Pressable>
          ))}
        </View>

        <Pressable
          accessible
          accessibilityRole="button"
          onPress={() => startWithTemplate(undefined)}
          style={({ pressed }) => [
            styles.customCta,
            { backgroundColor: colors.primaryContainer, borderRadius: radii.xl },
            pressed && styles.pressed,
          ]}
          testID="create-hub-scratch"
        >
          <View style={styles.customLeft}>
            <View
              style={[
                styles.customIcon,
                { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.full },
              ]}
            >
              <AppIcon name="edit" size={20} color={colors.primaryContainer} />
            </View>
            <View style={styles.templateCopyFlex}>
              <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onPrimary }]}>
                Create your own
              </Text>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onPrimaryContainer }]}
              >
                Custom activity for any interest
              </Text>
            </View>
          </View>
          <AppIcon name="arrow_forward" size={22} color={colors.onPrimary} />
        </Pressable>

        <Pressable
          accessible
          accessibilityRole="button"
          onPress={() => router.push('/spontaneous' as Href)}
          style={({ pressed }) => [
            styles.spontaneousCard,
            {
              backgroundColor: colors.tertiaryContainer,
              borderRadius: radii.xl,
            },
            pressed && styles.pressed,
          ]}
          testID="create-hub-spontaneous"
        >
          <View style={styles.customLeft}>
            <AppIcon name="bolt" size={22} color={colors.onTertiaryContainer} />
            <View style={styles.templateCopyFlex}>
              <Text
                style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onTertiaryContainer }]}
              >
                Looking to meet right now?
              </Text>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onTertiaryContainer }]}
              >
                Open I’m Free · Spontaneous Pune availability
              </Text>
            </View>
          </View>
          <AppIcon name="chevron_right" size={20} color={colors.onTertiaryContainer} />
        </Pressable>

        <View style={styles.recentSection}>
          <View style={styles.recentHeader}>
            <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
              Your recent activities
            </Text>
            <Button
              label="See all"
              variant="tertiary"
              compact
              onPress={() => router.push('/profile/my-activities' as Href)}
            />
          </View>
          {recent.length === 0 ? (
            <View
              style={[
                styles.emptyRecent,
                {
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                You have not published an activity yet.
              </Text>
            </View>
          ) : (
            <View style={styles.recentList}>
              {recent.map((item) => (
                <ActivityCard
                  key={item.id}
                  activity={item}
                  variant="HomeFeedRow"
                  onPress={() => router.push(`/activities/${item.id}` as Href)}
                />
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  brandPill: {
    height: 36,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroBottom: { gap: 4 },
  sheet: {
    marginTop: -18,
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 16,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  templateHalfCard: {
    width: '48%',
    flexGrow: 1,
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  templateRowCard: {
    width: '100%',
    padding: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  templateIcon: {
    width: 42,
    height: 42,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  templateCopy: { gap: 2 },
  templateCopyFlex: { flex: 1, gap: 2 },
  customCta: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  customLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  customIcon: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spontaneousCard: {
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  recentSection: { gap: 10, marginTop: 4 },
  recentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  emptyRecent: { padding: 16, borderWidth: 1, alignItems: 'center' },
  recentList: { gap: 10 },
  pressed: { opacity: 0.85 },
});
