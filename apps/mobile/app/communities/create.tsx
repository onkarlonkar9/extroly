import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHomeFeed } from '../../src/features/home/hooks/useHomeFeed';
import { useNeighborhoodsQuery } from '../../src/features/auth/hooks/useAuthMutations';
import { useCreateCommunityMutation } from '../../src/features/social/hooks/usePhase23';
import {
  Button,
  FilterChip,
  TextInputField,
  TopAppHeader,
} from '../../src/shared/components';
import { resolveCategoryIconName } from '../../src/shared/models/categories';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

export default function CreateCommunityScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const homeQuery = useHomeFeed(undefined, undefined, true);
  const neighborhoodsQuery = useNeighborhoodsQuery();
  const createMutation = useCreateCommunityMutation();

  const categories = homeQuery.data?.categories ?? [];
  const neighborhoods = neighborhoodsQuery.data ?? [];

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rulesText, setRulesText] = useState(
    'Meet at public Pune venues only. Keep discussions respectful and friendly.',
  );
  const [categoryId, setCategoryId] = useState<string>('');
  const [neighborhoodId, setNeighborhoodId] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<'PUBLIC' | 'PRIVATE' | 'CLOSE_FRIENDS'>('PUBLIC');
  const [joinPolicy, setJoinPolicy] = useState<'OPEN' | 'APPROVAL_REQUIRED'>('OPEN');
  const [maxMembers, setMaxMembers] = useState<number | null>(null);

  const resolvedCategoryId = categoryId || categories[0]?.id || '';

  const submit = async () => {
    if (name.trim().length < 3 || description.trim().length < 10 || !resolvedCategoryId) {
      showToast({ message: 'Fill in community name, description, and category.' });
      return;
    }
    try {
      const created = await createMutation.mutateAsync({
        name: name.trim(),
        description: description.trim(),
        rulesText: rulesText.trim(),
        categoryId: resolvedCategoryId,
        neighborhoodId,
        joinPolicy: visibility === 'PUBLIC' ? joinPolicy : 'APPROVAL_REQUIRED',
        visibility,
        maxMembers,
      });
      showToast({ message: `${created.name} created!` });
      router.replace(`/communities/${created.id}` as Href);
    } catch {
      showToast({ message: 'Verify your email and check details before creating.' });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-community-create">
      <TopAppHeader
        variant="stickyBar"
        title="Start a Group"
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <TextInputField
          label="Group name"
          placeholder="Kothrud Acoustic Circle"
          value={name}
          onChangeText={setName}
          maxLength={80}
          testID="community-create-name"
        />
        <TextInputField
          label="About this group"
          placeholder="Share what your community focuses on and who should join."
          value={description}
          onChangeText={setDescription}
          multiline
          maxLength={600}
          testID="community-create-description"
        />
        <TextInputField
          label="Community guidelines"
          value={rulesText}
          onChangeText={setRulesText}
          multiline
          maxLength={1000}
        />

        <View style={styles.section}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Category
          </Text>
          <View style={styles.chips}>
            {categories.map((cat) => (
              <FilterChip
                key={cat.id}
                label={cat.name}
                iconName={resolveCategoryIconName(cat.slug, cat.iconName)}
                selected={resolvedCategoryId === cat.id}
                onPress={() => setCategoryId(cat.id)}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Pune hub neighborhood (optional)
          </Text>
          <View style={styles.chips}>
            <FilterChip
              label="All Pune"
              iconName="public"
              selected={neighborhoodId === null}
              onPress={() => setNeighborhoodId(null)}
            />
            {neighborhoods.map((hood) => (
              <FilterChip
                key={hood.id}
                label={hood.name}
                iconName="location_on"
                selected={neighborhoodId === hood.id}
                onPress={() => setNeighborhoodId(hood.id)}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Visibility
          </Text>
          <View style={styles.chips}>
            {(
              [
                ['PUBLIC', 'Public', 'public'],
                ['PRIVATE', 'Private', 'lock'],
                ['CLOSE_FRIENDS', 'Close Friends', 'favorite'],
              ] as const
            ).map(([value, label, icon]) => (
              <FilterChip
                key={value}
                label={label}
                iconName={icon}
                selected={visibility === value}
                onPress={() => {
                  setVisibility(value);
                  if (value !== 'PUBLIC') setJoinPolicy('APPROVAL_REQUIRED');
                }}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Maximum capacity
          </Text>
          <View style={styles.chips}>
            {[null, 5, 10, 15, 20, 30].map((cap) => (
              <FilterChip
                key={cap === null ? 'unlimited' : String(cap)}
                label={cap === null ? 'Unlimited' : `${cap} members`}
                selected={maxMembers === cap}
                onPress={() => setMaxMembers(cap)}
              />
            ))}
          </View>
        </View>

        {visibility === 'PUBLIC' ? (
          <View style={styles.section}>
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
              Membership policy
            </Text>
            <View style={styles.chips}>
              <FilterChip
                label="Open to join"
                selected={joinPolicy === 'OPEN'}
                onPress={() => setJoinPolicy('OPEN')}
              />
              <FilterChip
                label="Approval required"
                selected={joinPolicy === 'APPROVAL_REQUIRED'}
                onPress={() => setJoinPolicy('APPROVAL_REQUIRED')}
              />
            </View>
          </View>
        ) : null}

        <Button
          label="Create Community"
          fullWidth
          loading={createMutation.isPending}
          onPress={() => void submit()}
          testID="community-create-submit"
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  section: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
