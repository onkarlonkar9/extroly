import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppIcon, BottomSheet, Button, PillBadge, SearchBar, type AppIconName } from '../../../shared/components';
import { useToastStore } from '../../../shared/store/toastStore';
import { getTextStyle, useTheme } from '../../../shared/theme';

interface CityItem {
  code: string;
  name: string;
  regionLabel: string;
  iconName: AppIconName;
  active: boolean;
}

const CITIES: readonly CityItem[] = [
  {
    code: 'pune',
    name: 'Pune',
    regionLabel: 'Maharashtra · Live in all Pune neighborhoods',
    iconName: 'location_city',
    active: true,
  },
  {
    code: 'mumbai',
    name: 'Mumbai',
    regionLabel: 'Maharashtra · Launching soon',
    iconName: 'location_city',
    active: false,
  },
  {
    code: 'bengaluru',
    name: 'Bengaluru',
    regionLabel: 'Karnataka · Launching soon',
    iconName: 'location_city',
    active: false,
  },
  {
    code: 'hyderabad',
    name: 'Hyderabad',
    regionLabel: 'Telangana · Launching soon',
    iconName: 'location_city',
    active: false,
  },
  {
    code: 'goa',
    name: 'Goa',
    regionLabel: 'North & South · Launching soon',
    iconName: 'beach_access',
    active: false,
  },
];

export interface ChooseCitySheetProps {
  visible: boolean;
  onSelectPune: () => void;
  onClose: () => void;
}

/**
 * Stitch `choose_city` selector highlighting Pune as the live city while disclosing upcoming
 * expansion cities cleanly without synthetic fake counts.
 */
export function ChooseCitySheet({
  visible,
  onSelectPune,
  onClose,
}: ChooseCitySheetProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const [query, setQuery] = useState('');
  const [selectedCode, setSelectedCode] = useState('pune');

  const filtered = useMemo(() => {
    const clean = query.trim().toLowerCase();
    if (!clean) return CITIES;
    return CITIES.filter(
      (city) =>
        city.name.toLowerCase().includes(clean) || city.regionLabel.toLowerCase().includes(clean),
    );
  }, [query]);

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Choose city" testID="choose-city-sheet">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search Indian cities..."
          accessibilityLabel="Search city"
          testID="choose-city-search"
        />

        <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          ACTIVE EXTROLY CITIES
        </Text>

        <View accessibilityRole="radiogroup" style={styles.list}>
          {filtered.map((city) => {
            const selected = selectedCode === city.code;
            return (
              <Pressable
                key={city.code}
                accessible
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => {
                  if (!city.active) {
                    showToast({ message: `${city.name} circles are launching soon. Pune is active now.` });
                    return;
                  }
                  setSelectedCode(city.code);
                }}
                style={({ pressed }) => [
                  styles.cityCard,
                  {
                    borderRadius: radii.xl,
                    borderWidth: selected ? 2 : 1,
                    borderColor: selected ? colors.primary : colors.outlineVariant,
                    backgroundColor: colors.surfaceContainerLowest,
                  },
                  pressed && styles.pressed,
                ]}
                testID={`choose-city-${city.code}`}
              >
                <View
                  style={[
                    styles.cityIcon,
                    {
                      borderRadius: radii.md,
                      backgroundColor: city.active
                        ? colors.secondaryContainer
                        : colors.surfaceContainerLow,
                    },
                  ]}
                >
                  <AppIcon
                    name={city.iconName}
                    size={20}
                    color={city.active ? colors.onSecondaryContainer : colors.onSurfaceVariant}
                  />
                </View>
                <View style={styles.cityCopy}>
                  <View style={styles.cityHeader}>
                    <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                      {city.name}
                    </Text>
                    <PillBadge
                      label={city.active ? 'Live now' : 'Coming soon'}
                      tone={city.active ? 'success' : 'secondary'}
                    />
                  </View>
                  <Text
                    style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
                    {city.regionLabel}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <Button
          label="Show plans in Pune"
          fullWidth
          onPress={() => {
            onSelectPune();
            onClose();
          }}
          testID="choose-city-confirm"
        />
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, paddingBottom: 8 },
  list: { gap: 10 },
  cityCard: {
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cityIcon: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cityCopy: { flex: 1, gap: 4 },
  cityHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pressed: { opacity: 0.85 },
});
