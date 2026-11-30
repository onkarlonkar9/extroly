import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import type {
  AvailabilitySlot,
  ComfortTag,
  DiscoveryRadiusKm,
  PreferredGroupSize,
} from '@extroly/contracts';
import { Avatar, FilterChip, TopAppHeader } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';
import type { InterestDto } from '../api/profileApi';

export interface PublicPreviewModalProps {
  visible: boolean;
  onClose: () => void;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  neighborhoodName: string | null;
  discoveryRadiusKm: DiscoveryRadiusKm;
  interests: InterestDto[];
  preferredGroupSize: PreferredGroupSize;
  comfortTags: ComfortTag[];
  availabilitySlots: AvailabilitySlot[];
}

const GROUP_SIZE_LABELS: Record<PreferredGroupSize, string> = {
  ANY: 'Any group size',
  SMALL_2_4: 'Small groups · 2–4',
  MEDIUM_5_10: 'Groups · 5–10',
  LARGE_10_PLUS: 'Larger groups · 10+',
};

const TAG_LABELS: Record<ComfortTag, string> = {
  beginner_friendly: 'Beginner friendly',
  alcohol_free: 'Alcohol free',
  pet_friendly: 'Pet friendly',
  early_morning: 'Early mornings',
};

const AVAILABILITY_LABELS: Record<AvailabilitySlot, string> = {
  weekday_mornings: 'Weekday mornings',
  weekday_evenings: 'Weekday evenings',
  weekend_mornings: 'Weekend mornings',
  weekend_evenings: 'Weekend evenings',
};

export function PublicPreviewModal({
  visible,
  onClose,
  displayName,
  bio,
  avatarUrl,
  neighborhoodName,
  discoveryRadiusKm,
  interests,
  preferredGroupSize,
  comfortTags,
  availabilitySlots,
}: PublicPreviewModalProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <TopAppHeader variant="stickyBar" title="Public preview" onBackPress={onClose} />
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          testID="public-profile-preview"
        >
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            This is how your public profile appears to other Pune members. Your email and exact
            location stay private.
          </Text>

          <View
            style={[
              styles.profileCard,
              {
                backgroundColor: colors.surfaceContainerLowest,
                borderColor: colors.outlineVariant,
                borderRadius: radii['2xl'],
              },
            ]}
          >
            <View style={styles.identity}>
              <Avatar
                name={displayName || 'EXTROLY member'}
                uri={avatarUrl}
                size={80}
                accessibilityLabel={`${displayName || 'Member'} public profile photo`}
              />
              <Text
                accessibilityRole="header"
                style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}
              >
                {displayName || 'Your name'}
              </Text>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                Pune{neighborhoodName ? ` · ${neighborhoodName}` : ''} · within {discoveryRadiusKm}{' '}
                km
              </Text>
            </View>

            {bio.trim() ? (
              <View style={styles.section}>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  About
                </Text>
                <Text
                  style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {bio.trim()}
                </Text>
              </View>
            ) : null}

            {interests.length > 0 ? (
              <View style={styles.section}>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  Interests
                </Text>
                <View style={styles.chips}>
                  {interests.map((interest) => (
                    <FilterChip key={interest.id} label={interest.name} disabled />
                  ))}
                </View>
              </View>
            ) : null}

            <View style={styles.section}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Good to know
              </Text>
              <View style={styles.chips}>
                {preferredGroupSize !== 'ANY' ? (
                  <FilterChip label={GROUP_SIZE_LABELS[preferredGroupSize]} disabled />
                ) : null}
                {comfortTags.map((tag) => (
                  <FilterChip key={tag} label={TAG_LABELS[tag]} disabled />
                ))}
                {availabilitySlots.map((slot) => (
                  <FilterChip key={slot} label={AVAILABILITY_LABELS[slot]} disabled />
                ))}
                {preferredGroupSize === 'ANY' &&
                comfortTags.length === 0 &&
                availabilitySlots.length === 0 ? (
                  <Text
                    style={[
                      getTextStyle('body-sm', fontsLoaded),
                      { color: colors.onSurfaceVariant },
                    ]}
                  >
                    Add preferences to show what works for you.
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, paddingBottom: 32, gap: 16 },
  profileCard: { padding: 20, borderWidth: 1, gap: 24 },
  identity: { alignItems: 'center', gap: 8 },
  section: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
