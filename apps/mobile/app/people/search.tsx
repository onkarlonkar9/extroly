import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PUNE_ZONES, type PuneZone } from '@extroly/contracts';
import { usePeopleDirectoryQuery } from '../../src/features/social/hooks/usePhase23';
import {
  AppIcon,
  Avatar,
  BottomSheet,
  Button,
  EmptyState,
  FilterChip,
  PillBadge,
  SearchBar,
  SegmentedTabPills,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';

type PeopleTab = 'directory' | 'suggested' | 'nearby';

export default function PeopleSearchScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const [searchText, setSearchText] = useState('');
  const [committedQuery, setCommittedQuery] = useState('');
  const [mode, setMode] = useState<PeopleTab>('directory');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [mutualOnly, setMutualOnly] = useState(false);
  const [zone, setZone] = useState<PuneZone | undefined>();
  const [minSharedInterests, setMinSharedInterests] = useState<number | undefined>();
  const [filtersVisible, setFiltersVisible] = useState(false);

  const query = usePeopleDirectoryQuery({
    q: committedQuery || undefined,
    zone,
    verifiedOnly,
    mutualOnly,
    minSharedInterests,
    mode,
  });
  const people = query.data?.items ?? [];
  const activeFilterCount =
    (verifiedOnly ? 1 : 0) +
    (mutualOnly ? 1 : 0) +
    (zone ? 1 : 0) +
    (minSharedInterests ? 1 : 0);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-people-search">
      <TopAppHeader
        variant="stickyBar"
        title="Meet Neighbors"
        onBackPress={() => router.back()}
        rightSlot={
          <Button
            label={activeFilterCount > 0 ? `Filters (${activeFilterCount})` : 'Filters'}
            iconName="tune"
            variant="secondary"
            compact
            onPress={() => setFiltersVisible(true)}
            testID="people-filters-open"
          />
        }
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
              { key: 'suggested', label: 'Suggested' },
              { key: 'nearby', label: 'Nearby' },
            ]}
            selectedKey={mode}
            onSelect={(next) => setMode(next)}
          />
        </View>

        {activeFilterCount > 0 ? (
          <View style={styles.activeChips}>
            {zone ? (
              <FilterChip
                label={`${zone.charAt(0) + zone.slice(1).toLowerCase()} Pune`}
                selected
                onPress={() => setZone(undefined)}
              />
            ) : null}
            {verifiedOnly ? (
              <FilterChip label="Verified" selected onPress={() => setVerifiedOnly(false)} />
            ) : null}
            {mutualOnly ? (
              <FilterChip label="Mutual plans" selected onPress={() => setMutualOnly(false)} />
            ) : null}
            {minSharedInterests ? (
              <FilterChip
                label={`${minSharedInterests}+ shared interests`}
                selected
                onPress={() => setMinSharedInterests(undefined)}
              />
            ) : null}
          </View>
        ) : null}

        {query.isLoading ? (
          <SkeletonLoader variant="card" count={5} />
        ) : people.length === 0 ? (
          <EmptyState
            title="No members match right now"
            message="Try adjusting your filters or explore public plans to meet people nearby."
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
                      {person.neighborhoodName ?? 'Pune'} · {person.sharedInterestsCount} shared
                      {person.mutualActivitiesCount > 0
                        ? ` · ${person.mutualActivitiesCount} mutual plans`
                        : ''}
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

                <View style={styles.cardFooter}>
                  {person.sharedInterestNames.length > 0 ? (
                    <View style={styles.tags}>
                      {person.sharedInterestNames.slice(0, 3).map((name) => (
                        <PillBadge key={name} label={name} tone="neutral" />
                      ))}
                    </View>
                  ) : null}
                  {person.connectionStatus === 'CONNECTED' ? (
                    <PillBadge label="Connected" tone="success" />
                  ) : person.connectionStatus === 'PENDING_SENT' ? (
                    <PillBadge label="Invite sent" tone="neutral" />
                  ) : null}
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      <BottomSheet
        visible={filtersVisible}
        onClose={() => setFiltersVisible(false)}
        title="Filter Pune Neighbors"
        testID="people-filters-sheet"
      >
        <View style={styles.sheetStack}>
          <View style={styles.filterGroup}>
            <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
              Pune Zone
            </Text>
            <View style={styles.chipsWrap}>
              {PUNE_ZONES.map((z) => (
                <FilterChip
                  key={z}
                  label={z.charAt(0) + z.slice(1).toLowerCase()}
                  selected={zone === z}
                  onPress={() => setZone((prev) => (prev === z ? undefined : z))}
                />
              ))}
            </View>
          </View>

          <View style={styles.filterGroup}>
            <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
              Shared interests
            </Text>
            <View style={styles.chipsWrap}>
              {[1, 2, 3].map((min) => (
                <FilterChip
                  key={min}
                  label={`${min}+ shared`}
                  selected={minSharedInterests === min}
                  onPress={() =>
                    setMinSharedInterests((prev) => (prev === min ? undefined : min))
                  }
                />
              ))}
            </View>
          </View>

          <View style={styles.switchRow}>
            <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}>
              Verified identity or host only
            </Text>
            <Switch value={verifiedOnly} onValueChange={setVerifiedOnly} />
          </View>

          <View style={styles.switchRow}>
            <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}>
              Mutual plans attended together
            </Text>
            <Switch value={mutualOnly} onValueChange={setMutualOnly} />
          </View>

          <View style={styles.sheetActions}>
            <Button
              label="Reset"
              variant="secondary"
              onPress={() => {
                setZone(undefined);
                setVerifiedOnly(false);
                setMutualOnly(false);
                setMinSharedInterests(undefined);
              }}
              style={styles.flexBtn}
            />
            <Button
              label="Apply filters"
              onPress={() => setFiltersVisible(false)}
              style={styles.flexBtn}
            />
          </View>
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 14 },
  filtersRow: { gap: 8 },
  activeChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  list: { gap: 12 },
  card: { padding: 14, borderWidth: 1, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 },
  sheetStack: { gap: 16, paddingBottom: 12 },
  filterGroup: { gap: 8 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  sheetActions: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
