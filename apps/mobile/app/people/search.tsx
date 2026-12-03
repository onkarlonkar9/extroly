import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePeopleDirectoryQuery } from '../../src/features/social/hooks/usePhase23';
import {
  AppIcon,
  Avatar,
  EmptyState,
  FilterChip,
  PillBadge,
  SearchBar,
  SegmentedTabPills,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';

type PeopleTab = 'directory' | 'suggested';

export default function PeopleSearchScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const [searchText, setSearchText] = useState('');
  const [committedQuery, setCommittedQuery] = useState('');
  const [mode, setMode] = useState<PeopleTab>('directory');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const query = usePeopleDirectoryQuery({
    q: committedQuery || undefined,
    verifiedOnly,
    mode,
  });
  const people = query.data?.items ?? [];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-people-search">
      <TopAppHeader
        variant="stickyBar"
        title="Meet Neighbors"
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <SearchBar
          value={searchText}
          onChangeText={setSearchText}
          onDebouncedChange={setCommittedQuery}
          onSubmit={setCommittedQuery}
          debounceMs={250}
          placeholder="Search Pune members by name or interest"
          testID="people-search-input"
        />

        <View style={styles.filtersRow}>
          <SegmentedTabPills
            items={[
              { key: 'directory', label: 'All Pune' },
              { key: 'suggested', label: 'Best Match' },
            ]}
            selectedKey={mode}
            onSelect={(next) => setMode(next)}
            fullWidth={false}
          />
          <FilterChip
            label="Verified"
            iconName="verified"
            selected={verifiedOnly}
            onPress={() => setVerifiedOnly((v) => !v)}
          />
        </View>

        {query.isLoading ? (
          <SkeletonLoader variant="card" count={5} />
        ) : people.length === 0 ? (
          <EmptyState
            title="No members match right now"
            message="Try another search term or explore public plans to meet people nearby."
            iconName="groups"
            primaryActionLabel="Explore Pune Plans"
            onPrimaryAction={() => router.navigate('/(tabs)/explore')}
          />
        ) : (
          <View style={styles.list}>
            {people.map((person) => (
              <Pressable
                key={person.userId}
                accessible
                accessibilityRole="button"
                accessibilityLabel={`Open ${person.displayName}'s profile`}
                onPress={() => router.push(`/people/${person.userId}` as Href)}
                style={({ pressed }) => [
                  styles.card,
                  {
                    backgroundColor: colors.surfaceContainerLowest,
                    borderColor: colors.outlineVariant,
                    borderRadius: radii.xl,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
                testID={`people-card-${person.userId}`}
              >
                <View style={styles.row}>
                  <Avatar name={person.displayName} uri={person.avatarUrl} size={48} />
                  <View style={styles.copy}>
                    <View style={styles.nameRow}>
                      <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                        {person.displayName}
                      </Text>
                      {person.isVerifiedIdentity || person.verifiedHostBadge ? (
                        <AppIcon name="verified" size={16} color={colors.primary} filled />
                      ) : null}
                      {person.ratingAvg ? (
                        <PillBadge label={`${person.ratingAvg.toFixed(1)} ★`} tone="secondary" />
                      ) : null}
                    </View>
                    <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                      {person.neighborhoodName ?? 'Pune'} ·{' '}
                      {person.sharedInterestsCount} shared interests
                    </Text>
                  </View>
                  <AppIcon name="chevron_right" size={20} color={colors.onSurfaceVariant} />
                </View>

                {person.bio ? (
                  <Text
                    numberOfLines={2}
                    style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
                    {person.bio}
                  </Text>
                ) : null}

                {person.sharedInterestNames.length > 0 ? (
                  <View style={styles.tags}>
                    {person.sharedInterestNames.slice(0, 3).map((name) => (
                      <PillBadge key={name} label={name} tone="neutral" />
                    ))}
                  </View>
                ) : null}
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 14 },
  filtersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  list: { gap: 12 },
  card: { padding: 14, borderWidth: 1, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
