import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { DiscoveryRadiusKm } from '@extroly/contracts';
import type { NeighborhoodDto } from '../../auth/api/authApi';
import { useNeighborhoodsQuery } from '../../auth/hooks/useAuthMutations';
import { useUpdateOwnProfileMutation } from '../../profile/hooks/useProfileQueries';
import { Button } from '../../../shared/components/Button';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { FilterChip } from '../../../shared/components/FilterChip';
import { SearchBar } from '../../../shared/components/SearchBar';
import { useTheme, getTextStyle } from '../../../shared/theme';
import { selectIsOffline, useNetworkStore } from '../../../shared/store/networkStore';
import { useToastStore } from '../../../shared/store/toastStore';

const DISCOVERY_RADII: readonly DiscoveryRadiusKm[] = [2, 5, 10, 20];

interface NeighborhoodPickerSheetProps {
  visible: boolean;
  neighborhoodId?: string;
  radiusKm: DiscoveryRadiusKm;
  onClose: () => void;
  onApplied: (neighborhoodId: string, radiusKm: DiscoveryRadiusKm) => void;
}

export function NeighborhoodPickerSheet({
  visible,
  neighborhoodId,
  radiusKm,
  onClose,
  onApplied,
}: NeighborhoodPickerSheetProps): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  const neighborhoodsQuery = useNeighborhoodsQuery();
  const updateProfile = useUpdateOwnProfileMutation();
  const isOffline = useNetworkStore(selectIsOffline);
  const [search, setSearch] = useState('');
  const [selectedNeighborhoodId, setSelectedNeighborhoodId] = useState(neighborhoodId ?? '');
  const [selectedRadius, setSelectedRadius] = useState<DiscoveryRadiusKm>(radiusKm);

  useEffect(() => {
    if (visible) {
      setSearch('');
      setSelectedNeighborhoodId(neighborhoodId ?? '');
      setSelectedRadius(radiusKm);
    }
  }, [visible, neighborhoodId, radiusKm]);

  const filteredNeighborhoods = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase('en-IN');
    return (neighborhoodsQuery.data ?? []).filter((item) =>
      normalizedSearch
        ? `${item.name} ${item.zone}`.toLocaleLowerCase('en-IN').includes(normalizedSearch)
        : true,
    );
  }, [neighborhoodsQuery.data, search]);

  const applySelection = async () => {
    if (!selectedNeighborhoodId || isOffline || updateProfile.isPending) return;
    try {
      await updateProfile.mutateAsync({
        neighborhoodId: selectedNeighborhoodId,
        discoveryRadiusKm: selectedRadius,
      });
      onApplied(selectedNeighborhoodId, selectedRadius);
      onClose();
    } catch {
      useToastStore.getState().showToast({
        message: 'We could not update your neighborhood. Please try again.',
      });
    }
  };

  const renderNeighborhood = (item: NeighborhoodDto) => (
    <FilterChip
      key={item.id}
      label={item.name}
      selected={selectedNeighborhoodId === item.id}
      onPress={() => setSelectedNeighborhoodId(item.id)}
      testID={`home-neighborhood-${item.id}`}
    />
  );

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Choose your neighborhood"
      maxHeightRatio={0.9}
      testID="home-neighborhood-picker"
    >
      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder="Search Pune neighborhoods"
        accessibilityLabel="Search Pune neighborhoods"
        testID="home-neighborhood-search"
      />

      <View style={styles.radiusSection}>
        <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Discovery radius
        </Text>
        <View style={styles.chipRow}>
          {DISCOVERY_RADII.map((radius) => (
            <FilterChip
              key={radius}
              label={`${radius} km`}
              selected={selectedRadius === radius}
              onPress={() => setSelectedRadius(radius)}
              testID={`home-radius-${radius}`}
            />
          ))}
        </View>
      </View>

      <ScrollView
        style={styles.neighborhoodList}
        contentContainerStyle={styles.neighborhoodContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {neighborhoodsQuery.isError && !neighborhoodsQuery.data ? (
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}>
            Neighborhoods could not load. Close this sheet and try again when you are back online.
          </Text>
        ) : null}
        {neighborhoodsQuery.isLoading ? (
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Loading Pune neighborhoods…
          </Text>
        ) : null}
        {filteredNeighborhoods.length === 0 && !neighborhoodsQuery.isLoading ? (
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            No neighborhoods match that search.
          </Text>
        ) : null}
        {Array.from(new Set(filteredNeighborhoods.map((item) => item.zone))).map((zone) => (
          <View key={zone} style={styles.zoneGroup}>
            <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.primary }]}>
              {zone.charAt(0) + zone.slice(1).toLocaleLowerCase('en-IN')}
            </Text>
            <View style={styles.chipRow}>
              {filteredNeighborhoods.filter((item) => item.zone === zone).map(renderNeighborhood)}
            </View>
          </View>
        ))}
      </ScrollView>

      {isOffline ? (
        <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Reconnect to save your neighborhood and radius.
        </Text>
      ) : null}
      <Button
        label="Apply"
        fullWidth
        loading={updateProfile.isPending}
        disabled={!selectedNeighborhoodId || isOffline}
        onPress={applySelection}
        testID="home-neighborhood-apply"
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  radiusSection: {
    gap: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  neighborhoodList: {
    maxHeight: 300,
  },
  neighborhoodContent: {
    gap: 16,
    paddingVertical: 4,
  },
  zoneGroup: {
    gap: 8,
  },
});
