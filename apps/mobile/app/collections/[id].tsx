import React, { useState } from 'react';
import { ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useCollectionActivitiesQuery,
  useCollectionsQuery,
  useDeleteCollectionMutation,
  useRemoveCollectionItemMutation,
} from '../../src/features/social/hooks/usePhase23';
import {
  ActivityCard,
  Button,
  ConfirmDialog,
  EmptyState,
  IconButton,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

export default function CollectionDetailScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const collectionId = firstParam(params.id);

  const collectionsQuery = useCollectionsQuery();
  const itemsQuery = useCollectionActivitiesQuery(collectionId || null);
  const removeItem = useRemoveCollectionItemMutation(collectionId);
  const deleteCollection = useDeleteCollectionMutation();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const collection = (collectionsQuery.data ?? []).find((c) => c.id === collectionId) ?? null;
  const activities = itemsQuery.data ?? [];

  const handleShare = async () => {
    try {
      await Share.share({
        message: collection
          ? `Check out my "${collection.name}" collection on EXTROLY Pune (${activities.length} saved plans).`
          : 'Check out my saved plans collection on EXTROLY Pune.',
      });
    } catch {
      showToast({ message: 'Share sheet unavailable on this device.' });
    }
  };

  const handleDelete = async () => {
    if (!collectionId) return;
    try {
      await deleteCollection.mutateAsync(collectionId);
      setConfirmDelete(false);
      showToast({ message: 'Collection deleted.' });
      router.replace('/collections' as Href);
    } catch {
      showToast({ message: 'Could not delete collection.' });
    }
  };

  return (
    <View
      style={[styles.root, { backgroundColor: colors.background }]}
      testID="screen-collection-detail"
    >
      <TopAppHeader
        variant="stickyBar"
        title={collection?.name ?? 'Collection'}
        onBackPress={() => router.back()}
        rightSlot={
          <View style={styles.headerActions}>
            <IconButton
              iconName="share"
              accessibilityLabel="Share collection"
              surface="neutral"
              onPress={() => void handleShare()}
            />
            <IconButton
              iconName="delete"
              accessibilityLabel="Delete collection"
              surface="neutral"
              onPress={() => setConfirmDelete(true)}
            />
          </View>
        }
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {collection ? (
          <View
            style={[
              styles.summaryCard,
              {
                backgroundColor: colors.surfaceContainerLow,
                borderColor: colors.outlineVariant,
                borderRadius: radii.xl,
              },
            ]}
          >
            <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
              {collection.name}
            </Text>
            {collection.description ? (
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {collection.description}
              </Text>
            ) : null}
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.secondary }]}>
              {activities.length} {activities.length === 1 ? 'saved plan' : 'saved plans'}
            </Text>
          </View>
        ) : null}

        {itemsQuery.isLoading ? (
          <SkeletonLoader variant="card" count={3} />
        ) : activities.length === 0 ? (
          <EmptyState
            title="No plans in this collection yet"
            message="Bookmark plans in Explore Pune and add them to this collection."
            iconName="bookmarks"
            primaryActionLabel="Explore Plans"
            onPrimaryAction={() => router.navigate('/(tabs)/explore')}
          />
        ) : (
          <View style={styles.list}>
            {activities.map((activity) => (
              <View key={activity.id} style={styles.itemBlock}>
                <ActivityCard
                  activity={activity}
                  variant="SavedBookmarkCard"
                  onPress={() => router.push(`/activities/${activity.id}` as Href)}
                />
                <Button
                  label="Remove from collection"
                  variant="tertiary"
                  compact
                  loading={removeItem.isPending && removeItem.variables === activity.id}
                  onPress={() =>
                    void removeItem
                      .mutateAsync(activity.id)
                      .then(() => showToast({ message: 'Removed from collection.' }))
                      .catch(() => showToast({ message: 'Could not remove plan.' }))
                  }
                />
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <ConfirmDialog
        visible={confirmDelete}
        title="Delete this collection?"
        message="Your saved activities will remain in Saved, only this folder is removed."
        confirmLabel="Delete"
        destructive
        loading={deleteCollection.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleDelete()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerActions: { flexDirection: 'row', gap: 4 },
  content: { padding: 16, gap: 16 },
  summaryCard: { borderWidth: 1, padding: 16, gap: 6 },
  list: { gap: 16 },
  itemBlock: { gap: 4 },
});
