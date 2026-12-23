import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ActivityWizardFrame } from '../../../src/features/activities/components/ActivityWizardFrame';
import { CapacityStepper } from '../../../src/features/activities/components/CapacityStepper';
import { useHostableCommunitiesQuery } from '../../../src/features/activities/hooks/useActivityDetail';
import { useCreateActivityDraftStore } from '../../../src/features/activities/store/createDraftStore';
import { BottomSheet, Button, FilterChip, TextInputField } from '../../../src/shared/components';
import { getTextStyle, useTheme } from '../../../src/shared/theme';
import { RECURRENCE_RULES } from '@extroly/contracts';

const SKILL_OPTIONS = [
  ['ALL_LEVELS', 'All levels'],
  ['BEGINNER', 'Beginner'],
  ['INTERMEDIATE', 'Intermediate'],
  ['ADVANCED', 'Advanced'],
] as const;

const VISIBILITY_OPTIONS = [
  ['PUBLIC', 'Public in Pune'],
  ['PRIVATE', 'Private (Invite-only)'],
  ['CONNECTIONS', 'Connections only'],
  ['COMMUNITY_ONLY', 'Community only'],
  ['UNLISTED', 'Unlisted link'],
] as const;

export default function CreateActivityStepThreeScreen(): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded, radii } = useTheme();
  const draft = useCreateActivityDraftStore((state) => state.draft);
  const update = useCreateActivityDraftStore((state) => state.update);
  const communities = useHostableCommunitiesQuery();
  const [attempted, setAttempted] = useState(false);
  const [communitySheet, setCommunitySheet] = useState(false);

  if (!draft) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.surface }]}>
        <ActivityIndicator color={colors.primaryContainer} />
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Restoring your plan draft…
        </Text>
      </View>
    );
  }

  const selectedCommunity = communities.data?.find((item) => item.id === draft.communityId);
  const amountValid =
    draft.costAmountInr === null || (draft.costAmountInr >= 1 && draft.costAmountInr <= 10_000);
  const costValid =
    draft.costType === 'FREE' || draft.costNote.trim().length > 0 || draft.costAmountInr !== null;

  return (
    <>
      <ActivityWizardFrame
        step={3}
        title="Capacity & cost"
        onBack={() => router.back()}
        onContinue={() => {
          setAttempted(true);
          if (costValid && amountValid) router.push('/activities/create/preview');
        }}
        continueLabel="Preview plan"
        testID="screen-SCR-CRT-03"
      >
        <View style={styles.section}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            How many people can join?
          </Text>
          <View
            style={[
              styles.stepperCard,
              { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.xl },
            ]}
          >
            <CapacityStepper
              value={draft.maxParticipants}
              onChange={(value) => update('maxParticipants', value)}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Experience level
          </Text>
          <View style={styles.chips}>
            {SKILL_OPTIONS.map(([value, label]) => (
              <FilterChip
                key={value}
                label={label}
                selected={draft.skillLevel === value}
                onPress={() => update('skillLevel', value)}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Cost information
          </Text>
          <View style={styles.chips}>
            <FilterChip
              label="Free"
              selected={draft.costType === 'FREE'}
              onPress={() => {
                update('costType', 'FREE');
                update('costAmountInr', null);
                update('costNote', '');
              }}
            />
            <FilterChip
              label="Shared / venue split"
              selected={draft.costType === 'SHARED_VENUE'}
              onPress={() => update('costType', 'SHARED_VENUE')}
            />
          </View>
          {draft.costType === 'SHARED_VENUE' ? (
            <>
              <TextInputField
                label="Estimated amount per person (optional)"
                value={draft.costAmountInr === null ? '' : String(draft.costAmountInr)}
                onChangeText={(value) => {
                  const digits = value.replace(/\D/g, '').slice(0, 5);
                  update('costAmountInr', digits ? Number(digits) : null);
                }}
                placeholder="For example, 200"
                keyboardType="number-pad"
                maxLength={5}
                errorMessage={
                  attempted && !amountValid ? 'Amount must be between ₹1 and ₹10,000.' : null
                }
              />
              <TextInputField
                label="What might people split?"
                value={draft.costNote}
                onChangeText={(value) => update('costNote', value)}
                placeholder="Court and shuttle paid at the venue"
                maxLength={80}
                showCharCount
                errorMessage={
                  attempted && !costValid
                    ? 'Add an estimate or a short note about the shared cost.'
                    : null
                }
              />
              <View
                style={[
                  styles.disclosure,
                  { backgroundColor: colors.secondaryContainer, borderRadius: radii.md },
                ]}
              >
                <Text
                  style={[
                    getTextStyle('label-sm', fontsLoaded),
                    { color: colors.onSecondaryContainer },
                  ]}
                >
                  Extroly does not process payments. Any split is handled directly at the venue.
                </Text>
              </View>
            </>
          ) : null}
        </View>

        <TextInputField
          label="Participation guidelines (optional)"
          value={draft.guidelines}
          onChangeText={(value) => update('guidelines', value)}
          placeholder="Anything participants should bring or know?"
          multiline
          maxLength={300}
          showCharCount
        />

        <View style={styles.section}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Community association (optional)
          </Text>
          <Button
            label={
              selectedCommunity?.name ??
              (draft.communityId ? 'Selected community' : 'Choose a community you host')
            }
            variant="secondary"
            fullWidth
            iconName="groups"
            onPress={() => setCommunitySheet(true)}
          />
          <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Only communities you manage appear here. Admin permissions are checked when you publish.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Visibility & waitlist
          </Text>
          <View style={styles.chips}>
            {VISIBILITY_OPTIONS.map(([value, label]) => (
              <FilterChip
                key={value}
                label={label}
                iconName={value === 'PRIVATE' ? 'lock' : value === 'PUBLIC' ? 'public' : undefined}
                selected={draft.visibility === value}
                onPress={() => update('visibility', value)}
                testID={`create-visibility-${value.toLowerCase()}`}
              />
            ))}
          </View>
          <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {draft.visibility === 'PRIVATE'
              ? 'Private plans stay hidden from Explore & Map. Only people you invite or share an invite link with can join. A dedicated group chat is created automatically.'
              : 'Every plan gets its own participant group chat synced with attendees.'}
          </Text>
          <View style={styles.chips}>
            <FilterChip
              label={draft.waitlistEnabled ? 'Waitlist enabled when full' : 'Waitlist off'}
              iconName="queue"
              selected={draft.waitlistEnabled}
              onPress={() => update('waitlistEnabled', !draft.waitlistEnabled)}
              testID="create-waitlist-toggle"
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Repeat activity (optional)
          </Text>
          <View style={styles.chips}>
            {RECURRENCE_RULES.map((rule) => (
              <FilterChip
                key={rule}
                label={rule === 'NONE' ? 'No repeat' : rule.charAt(0) + rule.slice(1).toLowerCase()}
                selected={draft.recurrence.rule === rule}
                onPress={() =>
                  update('recurrence', {
                    rule,
                    count: rule === 'NONE' ? null : draft.recurrence.count ?? 4,
                    until: rule === 'NONE' ? null : draft.recurrence.until,
                  })
                }
                testID={`create-recurrence-${rule.toLowerCase()}`}
              />
            ))}
          </View>
          {draft.recurrence.rule !== 'NONE' ? (
            <TextInputField
              label="How many occurrences?"
              value={draft.recurrence.count != null ? String(draft.recurrence.count) : ''}
              onChangeText={(value) =>
                update('recurrence', {
                  ...draft.recurrence,
                  count: value.trim() === '' ? null : Math.max(2, Math.min(52, Number(value) || 4)),
                })
              }
              keyboardType="number-pad"
              maxLength={2}
              placeholder="4"
            />
          ) : null}
          <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Recurring series create a fresh instance per occurrence; guests join each one.
          </Text>
        </View>
      </ActivityWizardFrame>

      <BottomSheet
        visible={communitySheet}
        onClose={() => setCommunitySheet(false)}
        title="Link a community plan"
      >
        <Button
          label="No community"
          variant={draft.communityId === null ? 'primary' : 'secondary'}
          fullWidth
          onPress={() => {
            update('communityId', null);
            setCommunitySheet(false);
          }}
        />
        {communities.isLoading ? <ActivityIndicator color={colors.primaryContainer} /> : null}
        {communities.isError ? (
          <View style={styles.section}>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}>
              Managed communities couldn’t load. You can continue without linking one.
            </Text>
            <Button
              label="Retry"
              compact
              variant="secondary"
              onPress={() => void communities.refetch()}
            />
          </View>
        ) : null}
        {(communities.data ?? []).map((community) => (
          <Pressable
            key={community.id}
            accessibilityRole="button"
            accessibilityState={{ selected: draft.communityId === community.id }}
            onPress={() => {
              update('communityId', community.id);
              setCommunitySheet(false);
            }}
            style={[styles.communityRow, { borderBottomColor: colors.outlineVariant }]}
          >
            <View style={styles.communityText}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                {community.name}
              </Text>
              <Text
                style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {community.isSeedCurated ? 'Curated Pune community' : 'Community plan'}
              </Text>
            </View>
            {draft.communityId === community.id ? <FilterChip label="Selected" selected /> : null}
          </Pressable>
        ))}
        {!communities.isLoading && !communities.isError && (communities.data?.length ?? 0) === 0 ? (
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            You don’t manage a community yet. You can still publish a plan for everyone in Pune.
          </Text>
        ) : null}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  section: { gap: 10 },
  stepperCard: { paddingVertical: 18, paddingHorizontal: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  disclosure: { padding: 12 },
  communityRow: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  communityText: { flex: 1, gap: 2 },
});
