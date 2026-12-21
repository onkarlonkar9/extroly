import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { AppIcon, BottomSheet, Button } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { MAP_STYLE_OPTIONS, type MapStyleKey } from '../mapboxStyle';

export interface MapLayerSheetProps {
  visible: boolean;
  onClose: () => void;
  mapStyle: MapStyleKey;
  onSelectStyle: (style: MapStyleKey) => void;
  heatmapEnabled: boolean;
  onToggleHeatmap: () => void;
  liveFriendsEnabled: boolean;
  onToggleLiveFriends: () => void;
  isLiveSpontaneous: boolean;
  onToggleGhostMode: () => void;
  ghostModePending?: boolean;
  showStyleSelector?: boolean;
}

export function MapLayerSheet({
  visible,
  onClose,
  mapStyle,
  onSelectStyle,
  heatmapEnabled,
  onToggleHeatmap,
  liveFriendsEnabled,
  onToggleLiveFriends,
  isLiveSpontaneous,
  onToggleGhostMode,
  ghostModePending = false,
  showStyleSelector = true,
}: MapLayerSheetProps): React.JSX.Element | null {
  const { colors, fontsLoaded, radii } = useTheme();

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Map style & layers"
      maxHeightRatio={0.74}
      testID="map-layer-sheet"
    >
      {showStyleSelector ? (
        <View style={styles.section}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Map canvas
          </Text>
          <View style={styles.styleGrid}>
            {MAP_STYLE_OPTIONS.map((option) => {
              const selected = mapStyle === option.key;
              return (
                <Pressable
                  key={option.key}
                  accessible
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${option.label}: ${option.subtitle}`}
                  onPress={() => onSelectStyle(option.key)}
                  style={[
                    styles.styleCard,
                    {
                      borderRadius: radii.lg,
                      backgroundColor: selected
                        ? colors.primaryContainer
                        : colors.surfaceContainerLow,
                      borderColor: selected ? colors.primary : colors.outlineVariant,
                    },
                  ]}
                  testID={`map-style-${option.key}`}
                >
                  <AppIcon
                    name={option.icon}
                    size={22}
                    color={selected ? colors.onPrimaryContainer : colors.onSurfaceVariant}
                  />
                  <Text
                    style={[
                      getTextStyle('label-md', fontsLoaded),
                      { color: selected ? colors.onPrimaryContainer : colors.onSurface },
                    ]}
                  >
                    {option.label}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[
                      getTextStyle('body-sm', fontsLoaded),
                      {
                        color: selected
                          ? colors.onPrimaryContainer
                          : colors.onSurfaceVariant,
                      },
                    ]}
                  >
                    {option.subtitle}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Live overlays
        </Text>

        <View
          style={[
            styles.toggleRow,
            {
              backgroundColor: colors.surfaceContainerLow,
              borderRadius: radii.lg,
              borderColor: colors.outlineVariant,
            },
          ]}
        >
          <View style={[styles.toggleIcon, { backgroundColor: colors.errorContainer }]}>
            <AppIcon name="local_fire_department" size={18} color={colors.onErrorContainer} />
          </View>
          <View style={styles.toggleCopy}>
            <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
              Activity heat glow
            </Text>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
              Highlights dense meetup hotspots across Pune
            </Text>
          </View>
          <Switch
            value={heatmapEnabled}
            onValueChange={onToggleHeatmap}
            trackColor={{ false: colors.outlineVariant, true: colors.primary }}
            testID="map-toggle-heatmap"
          />
        </View>

        <View
          style={[
            styles.toggleRow,
            {
              backgroundColor: colors.surfaceContainerLow,
              borderRadius: radii.lg,
              borderColor: colors.outlineVariant,
            },
          ]}
        >
          <View style={[styles.toggleIcon, { backgroundColor: colors.tertiaryContainer }]}>
            <AppIcon name="share_location" size={18} color={colors.onTertiaryContainer} />
          </View>
          <View style={styles.toggleCopy}>
            <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
              Free Now people
            </Text>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
              Show neighbors open to spontaneous hangouts
            </Text>
          </View>
          <Switch
            value={liveFriendsEnabled}
            onValueChange={onToggleLiveFriends}
            trackColor={{ false: colors.outlineVariant, true: colors.primary }}
            testID="map-toggle-live-friends"
          />
        </View>
      </View>

      <View
        style={[
          styles.ghostCard,
          {
            backgroundColor: isLiveSpontaneous
              ? colors.tertiaryContainer
              : colors.surfaceContainerLow,
            borderColor: isLiveSpontaneous ? colors.tertiary : colors.outlineVariant,
            borderRadius: radii.xl,
          },
        ]}
      >
        <View style={styles.ghostHeader}>
          <AppIcon
            name={isLiveSpontaneous ? 'visibility' : 'visibility_off'}
            size={20}
            color={isLiveSpontaneous ? colors.onTertiaryContainer : colors.onSurfaceVariant}
          />
          <View style={styles.ghostCopy}>
            <Text
              style={[
                getTextStyle('title-sm', fontsLoaded),
                {
                  color: isLiveSpontaneous
                    ? colors.onTertiaryContainer
                    : colors.onSurface,
                },
              ]}
            >
              {isLiveSpontaneous ? 'You are live on the Pune map' : 'Ghost Mode is on'}
            </Text>
            <Text
              style={[
                getTextStyle('body-sm', fontsLoaded),
                {
                  color: isLiveSpontaneous
                    ? colors.onTertiaryContainer
                    : colors.onSurfaceVariant,
                },
              ]}
            >
              {isLiveSpontaneous
                ? 'Nearby verified members can wave to meet up.'
                : 'Your live hangout status is hidden from everyone.'}
            </Text>
          </View>
        </View>
        <Button
          label={isLiveSpontaneous ? 'Turn on Ghost Mode' : "Open I'm Free Now"}
          variant={isLiveSpontaneous ? 'secondary' : 'primary'}
          iconName={isLiveSpontaneous ? 'visibility_off' : 'bolt'}
          loading={ghostModePending}
          onPress={onToggleGhostMode}
          fullWidth
          testID="map-ghost-mode-action"
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 10,
  },
  styleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  styleCard: {
    width: '48.5%',
    padding: 12,
    borderWidth: 1.5,
    gap: 4,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  toggleIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleCopy: {
    flex: 1,
    gap: 2,
  },
  ghostCard: {
    padding: 14,
    borderWidth: 1,
    gap: 12,
  },
  ghostHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  ghostCopy: {
    flex: 1,
    gap: 2,
  },
});
