import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Image,
  ScrollView,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { MapSpontaneousUser } from '../../map/api/mapApi';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { AppIcon, Button } from '../../../shared/components';
import { useToastStore } from '../../../shared/store/toastStore';
import { useConnectSpontaneousMutation } from '../../social/hooks/usePhase23';

const MOOD_EMOJI: Record<string, string> = {
  coffee: '☕',
  walk: '🚶',
  badminton: '🏸',
  board_games: '🎲',
  coworking: '💼',
  chill: '😌',
};

const MOOD_LABELS: Record<string, string> = {
  coffee: 'Coffee',
  walk: 'Walk',
  badminton: 'Badminton',
  board_games: 'Board Games',
  coworking: 'Co-working',
  chill: 'Chill',
};

function getTimeRemaining(expiresAt: string): string {
  const now = new Date();
  const expires = new Date(expiresAt);
  const diffMs = expires.getTime() - now.getTime();

  if (diffMs <= 0) return 'Just ended';

  const minutes = Math.floor(diffMs / (1000 * 60));
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours > 0) {
    return `Free for ${hours}h ${remainingMinutes}m`;
  }
  return `Free for ${minutes}m`;
}

export interface SpontaneousUserSheetProps {
  user: MapSpontaneousUser | null;
  visible: boolean;
  onClose: () => void;
}

export function SpontaneousUserSheet({
  user,
  visible,
  onClose,
}: SpontaneousUserSheetProps): React.JSX.Element {
  const router = useRouter();
  const showToast = useToastStore((state) => state.showToast);
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  const connectMutation = useConnectSpontaneousMutation();

  if (!user) {
    return <></>;
  }

  const moodEmoji = MOOD_EMOJI[user.moodTag] || '🎉';
  const moodLabel = MOOD_LABELS[user.moodTag] || user.moodTag;
  const timeRemaining = getTimeRemaining(user.expiresAt);

  const handleConnect = async () => {
    try {
      const result = await connectMutation.mutateAsync(user.id);
      onClose();
      router.push(`/chat/${result.conversationId}` as Href);
    } catch {
      showToast({ message: 'Could not start a chat right now. Try again.' });
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
      transparent
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl },
            elevation.level3,
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Handle bar */}
          <View style={styles.handleContainer}>
            <View style={[styles.handle, { backgroundColor: colors.outlineVariant }]} />
          </View>

          <ScrollView contentContainerStyle={styles.content}>
            {/* Avatar Section */}
            <View style={styles.avatarSection}>
              {user.avatarUrl ? (
                <Image
                  source={{ uri: user.avatarUrl }}
                  style={[styles.avatar, { borderColor: colors.tertiary }]}
                />
              ) : (
                <View
                  style={[
                    styles.avatar,
                    styles.avatarFallback,
                    { backgroundColor: colors.tertiaryContainer, borderColor: colors.tertiary },
                  ]}
                >
                  <AppIcon name="person" size={48} color={colors.onTertiaryContainer} />
                </View>
              )}

              {/* Live Badge */}
              <View
                style={[
                  styles.liveBadge,
                  { backgroundColor: colors.tertiary, borderRadius: radii.sm },
                  elevation.level2,
                ]}
              >
                <View style={[styles.pulseDot, { backgroundColor: colors.onTertiary }]} />
                <Text
                  style={[
                    getTextStyle('label-sm', fontsLoaded),
                    { color: colors.onTertiary, fontWeight: '600' },
                  ]}
                >
                  LIVE
                </Text>
              </View>
            </View>

            {/* User Info */}
            <View style={styles.infoSection}>
              <Text
                style={[
                  getTextStyle('headline-md', fontsLoaded),
                  { color: colors.onSurface, textAlign: 'center' },
                ]}
              >
                {user.displayName}
              </Text>

              <View style={styles.metaRow}>
                <AppIcon name="location_on" size={16} color={colors.onSurfaceVariant} />
                <Text
                  style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {user.neighborhoodName}
                </Text>
              </View>
            </View>

            {/* Mood Card */}
            <View
              style={[
                styles.moodCard,
                { backgroundColor: colors.primaryContainer, borderRadius: radii.md },
              ]}
            >
              <Text style={styles.moodEmoji}>{moodEmoji}</Text>
              <View style={styles.moodInfo}>
                <Text
                  style={[
                    getTextStyle('title-md', fontsLoaded),
                    { color: colors.onPrimaryContainer },
                  ]}
                >
                  {moodLabel}
                </Text>
                <Text
                  style={[
                    getTextStyle('body-sm', fontsLoaded),
                    { color: colors.onPrimaryContainer },
                  ]}
                >
                  {timeRemaining}
                </Text>
              </View>
            </View>

            {/* Note (if exists) */}
            {user.note && (
              <View
                style={[
                  styles.noteCard,
                  { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.md },
                ]}
              >
                <View style={styles.noteHeader}>
                  <AppIcon name="chat_bubble" size={16} color={colors.onSurfaceVariant} />
                  <Text
                    style={[
                      getTextStyle('label-sm', fontsLoaded),
                      { color: colors.onSurfaceVariant },
                    ]}
                  >
                    Note
                  </Text>
                </View>
                <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}>
                  {user.note}
                </Text>
              </View>
            )}

            {/* Info Box */}
            <View
              style={[
                styles.infoBox,
                { backgroundColor: colors.tertiaryContainer, borderRadius: radii.sm },
              ]}
            >
              <AppIcon name="info" size={16} color={colors.onTertiaryContainer} />
              <Text
                style={[
                  getTextStyle('label-sm', fontsLoaded),
                  { color: colors.onTertiaryContainer, flex: 1 },
                ]}
              >
                Connecting will start a direct conversation. Be respectful and have fun!
              </Text>
            </View>
          </ScrollView>

          {/* Connect Button */}
          <View
            style={[
              styles.footer,
              { backgroundColor: colors.surface, borderTopColor: colors.outlineVariant },
            ]}
          >
            <Button
              label={connectMutation.isPending ? 'Connecting...' : 'Connect & Message'}
              onPress={handleConnect}
              disabled={connectMutation.isPending}
              iconName="chat"
              style={{ flex: 1 }}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '85%',
    minHeight: '50%',
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  handle: {
    width: 32,
    height: 4,
    borderRadius: 2,
  },
  content: {
    padding: 24,
    gap: 20,
  },
  avatarSection: {
    alignItems: 'center',
    position: 'relative',
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 4,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveBadge: {
    position: 'absolute',
    bottom: -8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  infoSection: {
    gap: 8,
    alignItems: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  moodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 16,
  },
  moodEmoji: {
    fontSize: 40,
  },
  moodInfo: {
    flex: 1,
    gap: 4,
  },
  noteCard: {
    padding: 16,
    gap: 8,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    gap: 8,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
});
