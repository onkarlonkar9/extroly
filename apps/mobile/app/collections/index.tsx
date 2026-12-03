import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useCollectionActivitiesQuery,
  useCollectionsQuery,
  useCreateCollectionMutation,
} from '../../src/features/social/hooks/usePhase23';
import {
  ActivityCard,
  AppIcon,
  BottomSheet,
  Button,
  EmptyState,
  SkeletonLoader,
  TextInputField,
  TopAppHeader,
} from '../../src/shared/components';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

export default function SavedCollectionsScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const collectionsQuery = useCollectionsQuery();
  const createMutation = useCreateCollectionMutation();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const itemsQuery = useCollectionActivitiesQuery(selectedId);
  const collections = collectionsQuery.data ?? [];
  const activeCollection = collections.find((c) => c.id === selectedId) ?? null;

  const createCollection = async () => {
    if (name.trim().length < 1) {
      showToast({ message: 'Enter a collection name.' });
      return;
    }
    try {
      const created = await createMutation.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        coverIcon: 'bookmarks',
      });
      setSheetVisible(false);
      setName('');
      setDescription('');
      setSelectedId(created.id);
      showToast({ message: `Collection "${created.name}" created.` });
    } catch {
      showToast({ message: 'Could not create collection.' });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-collections">
      <TopAppHeader
        variant="stickyBar"
        title={activeCollection ? activeCollection.name : 'Saved Collections'}
        onBackPress={() => {
          if (selectedId) {
            setSelectedId(null);
          } else {
            router.back();
          }
        }}
        rightSlot={
          <Button
            label="New"
            iconName="add"
            compact
            variant="secondary"
            onPress={() => setSheetVisible(true)}
            testID="collections-new-btn"
          />
        }
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {selectedId ? (
          itemsQuery.isLoading ? (
            <SkeletonLoader variant="card" count={3} />
          ) : (itemsQuery.data ?? []).length === 0 ? (
            <EmptyState
              title="No plans in this collection yet"
              message="Bookmark plans across Explore Pune to organize them here."
              iconName="bookmarks"
              primaryActionLabel="Explore Plans"
              onPrimaryAction={() => router.navigate('/(tabs)/explore')}
            />
          ) : (
            <View style={styles.list}>
              {(itemsQuery.data ?? []).map((activity) => (
                <ActivityCard
                  key={activity.id}
                  activity={activity}
                  variant="SavedBookmarkCard"
                  onPress={() => router.push(`/activities/${activity.id}` as Href)}
                />
              ))}
            </View>
          )
        ) : collectionsQuery.isLoading ? (
          <SkeletonLoader variant="card" count={3} />
        ) : collections.length === 0 ? (
          <EmptyState
            title="Create your first collection"
            message="Group weekend coffee spots, fitness sessions, or outdoor trails."
            iconName="bookmarks"
            primaryActionLabel="Create Collection"
            onPrimaryAction={() => setSheetVisible(true)}
          />
        ) : (
          <View style={styles.grid}>
            {collections.map((col) => (
              <Pressable
                key={col.id}
                onPress={() => setSelectedId(col.id)}
                style={[
                  styles.folderCard,
                  {
                    backgroundColor: colors.surfaceContainerLowest,
                    borderColor: colors.outlineVariant,
                    borderRadius: radii.xl,
                  },
                ]}
              >
                <View style={[styles.folderIcon, { backgroundColor: colors.secondaryContainer, borderRadius: radii.lg }]}>
                  <AppIcon name="bookmarks" size={22} color={colors.onSecondaryContainer} />
                </View>
                <Text numberOfLines={1} style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  {col.name}
                </Text>
                <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                  {col.itemsCount} {col.itemsCount === 1 ? 'plan' : 'plans'}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      <BottomSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        title="New Collection"
      >
        <View style={styles.sheetForm}>
          <TextInputField
            label="Collection name"
            placeholder="Weekend Coffee Spots"
            value={name}
            onChangeText={setName}
            maxLength={64}
            testID="collection-name-input"
          />
          <TextInputField
            label="Description (optional)"
            placeholder="Cafes and calm work-friendly hangouts"
            value={description}
            onChangeText={setDescription}
            maxLength={200}
          />
          <Button
            label="Create Collection"
            fullWidth
            loading={createMutation.isPending}
            onPress={() => void createCollection()}
            testID="collection-create-submit"
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  folderCard: { width: '48%', padding: 16, borderWidth: 1, gap: 8 },
  folderIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  list: { gap: 12 },
  sheetForm: { gap: 14, paddingBottom: 12 },
});
