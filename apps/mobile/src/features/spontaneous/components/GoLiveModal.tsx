import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  Modal,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import * as Location from 'expo-location';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { Button } from '../../../shared/components';
import { useOwnProfileQuery } from '../../profile/hooks/useProfileQueries';
import { useActivateSpontaneous } from '../hooks/useSpontaneousMutations';
import type { ActivateSpontaneousInput } from '../api/spontaneousApi';

const MOOD_OPTIONS = [
  { value: 'coffee' as const, emoji: '☕', label: 'Coffee' },
  { value: 'walk' as const, emoji: '🚶', label: 'Walk' },
  { value: 'badminton' as const, emoji: '🏸', label: 'Badminton' },
  { value: 'board_games' as const, emoji: '🎲', label: 'Board Games' },
  { value: 'coworking' as const, emoji: '💼', label: 'Co-working' },
  { value: 'chill' as const, emoji: '😌', label: 'Chill' },
];

const DURATION_OPTIONS = [
  { value: 30, label: '30 min' },
  { value: 60, label: '1 hour' },
  { value: 90, label: '1.5 hours' },
  { value: 120, label: '2 hours' },
  { value: 180, label: '3 hours' },
];

export interface GoLiveModalProps {
  visible: boolean;
  onClose: () => void;
}

export function GoLiveModal({ visible, onClose }: GoLiveModalProps): React.JSX.Element {
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  const profile = useOwnProfileQuery();
  const activateMutation = useActivateSpontaneous();

  const [selectedMood, setSelectedMood] = useState<ActivateSpontaneousInput['moodTag']>('coffee');
  const [selectedDuration, setSelectedDuration] = useState(90);
  const [note, setNote] = useState('');
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);

  // Get user location when modal opens
  useEffect(() => {
    if (!visible) return;

    let isMounted = true;
    setLocationLoading(true);

    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted' || !isMounted) {
          setLocationLoading(false);
          return;
        }

        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        if (isMounted) {
          setLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        }
      } catch (error) {
        console.warn('Failed to get location:', error);
      } finally {
        if (isMounted) {
          setLocationLoading(false);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [visible]);

  const handleGoLive = async () => {
    const input: ActivateSpontaneousInput = {
      moodTag: selectedMood,
      durationMinutes: selectedDuration,
      note: note.trim() || undefined,
      lat: location?.lat,
      lng: location?.lng,
      neighborhoodId: profile.data?.neighborhood?.id,
    };

    try {
      await activateMutation.mutateAsync(input);
      onClose();
      // Reset form
      setSelectedMood('coffee');
      setSelectedDuration(90);
      setNote('');
    } catch (error) {
      console.error('Failed to go live:', error);
    }
  };

  const neighborhoodName = profile.data?.neighborhood?.name || 'Your neighborhood';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View
          style={[
            styles.header,
            { backgroundColor: colors.surface, borderBottomColor: colors.outlineVariant },
            elevation.level1,
          ]}
        >
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.primary }]}>
              Cancel
            </Text>
          </Pressable>
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
            Go Live
          </Text>
          <View style={{ width: 60 }} />
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {/* Neighborhood Info */}
          <View style={[styles.section, { backgroundColor: colors.surfaceContainerLowest }]}>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
              You'll appear on the map in
            </Text>
            <Text
              style={[
                getTextStyle('title-sm', fontsLoaded),
                { color: colors.onSurface, marginTop: 4 },
              ]}
            >
              📍 {neighborhoodName}
            </Text>
          </View>

          {/* Mood Selection */}
          <View style={styles.section}>
            <Text
              style={[
                getTextStyle('title-sm', fontsLoaded),
                { color: colors.onSurface, marginBottom: 12 },
              ]}
            >
              What are you up for?
            </Text>
            <View style={styles.moodGrid}>
              {MOOD_OPTIONS.map((mood) => (
                <Pressable
                  key={mood.value}
                  onPress={() => setSelectedMood(mood.value)}
                  style={[
                    styles.moodOption,
                    {
                      backgroundColor:
                        selectedMood === mood.value
                          ? colors.primaryContainer
                          : colors.surfaceContainerLow,
                      borderColor:
                        selectedMood === mood.value ? colors.primary : colors.outlineVariant,
                      borderRadius: radii.md,
                    },
                  ]}
                >
                  <Text style={styles.moodEmoji}>{mood.emoji}</Text>
                  <Text
                    style={[
                      getTextStyle('label-md', fontsLoaded),
                      {
                        color:
                          selectedMood === mood.value
                            ? colors.onPrimaryContainer
                            : colors.onSurface,
                      },
                    ]}
                  >
                    {mood.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Duration Selection */}
          <View style={styles.section}>
            <Text
              style={[
                getTextStyle('title-sm', fontsLoaded),
                { color: colors.onSurface, marginBottom: 12 },
              ]}
            >
              How long are you free?
            </Text>
            <View style={styles.durationRow}>
              {DURATION_OPTIONS.map((duration) => (
                <Pressable
                  key={duration.value}
                  onPress={() => setSelectedDuration(duration.value)}
                  style={[
                    styles.durationOption,
                    {
                      backgroundColor:
                        selectedDuration === duration.value
                          ? colors.primaryContainer
                          : colors.surfaceContainerLow,
                      borderColor:
                        selectedDuration === duration.value ? colors.primary : colors.outlineVariant,
                      borderRadius: radii.sm,
                    },
                  ]}
                >
                  <Text
                    style={[
                      getTextStyle('label-md', fontsLoaded),
                      {
                        color:
                          selectedDuration === duration.value
                            ? colors.onPrimaryContainer
                            : colors.onSurface,
                      },
                    ]}
                  >
                    {duration.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Optional Note */}
          <View style={styles.section}>
            <Text
              style={[
                getTextStyle('title-sm', fontsLoaded),
                { color: colors.onSurface, marginBottom: 8 },
              ]}
            >
              Add a note (optional)
            </Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="E.g., 'Looking for a coffee buddy near Koregaon Park'"
              placeholderTextColor={colors.onSurfaceVariant}
              maxLength={280}
              multiline
              numberOfLines={3}
              style={[
                styles.noteInput,
                getTextStyle('body-md', fontsLoaded),
                {
                  backgroundColor: colors.surfaceContainerLow,
                  color: colors.onSurface,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.md,
                },
              ]}
            />
            <Text
              style={[
                getTextStyle('label-sm', fontsLoaded),
                { color: colors.onSurfaceVariant, marginTop: 4 },
              ]}
            >
              {note.length}/280
            </Text>
          </View>

          {/* Location Status */}
          {locationLoading && (
            <View style={[styles.section, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                Getting your location...
              </Text>
            </View>
          )}

          {/* Info Box */}
          <View
            style={[
              styles.infoBox,
              { backgroundColor: colors.tertiaryContainer, borderRadius: radii.md },
            ]}
          >
            <Text
              style={[
                getTextStyle('body-sm', fontsLoaded),
                { color: colors.onTertiaryContainer },
              ]}
            >
              🌟 You'll appear on the map for other nearby users who are also looking for
              spontaneous connections. Your location will be shared while you're live.
            </Text>
          </View>
        </ScrollView>

        {/* Go Live Button */}
        <View
          style={[
            styles.footer,
            { backgroundColor: colors.surface, borderTopColor: colors.outlineVariant },
            elevation.level2,
          ]}
        >
          <Button
            label={activateMutation.isPending ? 'Going Live...' : 'Go Live'}
            onPress={handleGoLive}
            disabled={activateMutation.isPending || locationLoading}
            iconName="bolt"
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  content: {
    padding: 16,
    gap: 24,
  },
  section: {
    gap: 8,
  },
  moodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  moodOption: {
    width: '30%',
    minWidth: 100,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 2,
    padding: 12,
  },
  moodEmoji: {
    fontSize: 32,
  },
  durationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  durationOption: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 2,
  },
  noteInput: {
    borderWidth: 1,
    padding: 12,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  infoBox: {
    padding: 12,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
});
