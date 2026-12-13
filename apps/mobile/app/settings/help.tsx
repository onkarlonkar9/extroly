import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppIcon,
  Button,
  EmptyState,
  FilterChip,
  SearchBar,
  TopAppHeader,
} from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';

type HelpTopic = 'All' | 'Plans' | 'Safety' | 'Payments' | 'Account';

interface FaqItem {
  id: string;
  topic: Exclude<HelpTopic, 'All'>;
  question: string;
  answer: string;
}

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: 'faq-join',
    topic: 'Plans',
    question: 'How does joining a plan in Pune work?',
    answer:
      'Tap any activity to see the public venue, start time, and group size. Open plans confirm your spot immediately; Approval Required plans ask for a quick intro note before the host accepts.',
  },
  {
    id: 'faq-venues',
    topic: 'Safety',
    question: 'Why are plans only allowed at public Pune venues?',
    answer:
      'EXTROLY prioritizes real-world trust. Every plan must meet in a public cafe, park, sports complex, coworking space, or studio — never private homes.',
  },
  {
    id: 'faq-checkin',
    topic: 'Plans',
    question: 'When should I check in at a meetup?',
    answer:
      'Open the Check-In Pass from the activity detail screen up to 60 minutes before start time to verify attendance with your 6-character code.',
  },
  {
    id: 'faq-paid',
    topic: 'Payments',
    question: 'How do refunds work for Paid Experiences?',
    answer:
      'Each paid workshop shows its refund policy (Flexible 24h, Moderate 12h, or Strict) before checkout. Eligible cancellations refund back to your original payment method.',
  },
  {
    id: 'faq-report',
    topic: 'Safety',
    question: 'How do I report an unsafe message or offline incident?',
    answer:
      'Open the profile, activity, or conversation menu and tap Report, or visit Safety Centre for urgent P0 offline incident escalation and 24x7 helpline access.',
  },
  {
    id: 'faq-privacy',
    topic: 'Account',
    question: 'Is my exact GPS location shared with other members?',
    answer:
      'Never. Only your Pune neighborhood (such as Baner, Kothrud, or Koregaon Park) appears on your profile and plans.',
  },
];

const TOPICS: readonly HelpTopic[] = ['All', 'Plans', 'Safety', 'Payments', 'Account'];

export default function HelpCentreScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const [search, setSearch] = useState('');
  const [topic, setTopic] = useState<HelpTopic>('All');
  const [expandedId, setExpandedId] = useState<string | null>(FAQ_ITEMS[0]?.id ?? null);

  const visibleFaqs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (topic !== 'All' && item.topic !== topic) return false;
      if (!q) return true;
      return item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q);
    });
  }, [search, topic]);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-help-centre">
      <TopAppHeader variant="stickyBar" title="Help & FAQs" onBackPress={() => router.back()} />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: colors.secondaryContainer,
              borderRadius: radii.xl,
            },
          ]}
        >
          <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSecondaryContainer }]}>
            How can we help?
          </Text>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSecondaryContainer }]}>
            Browse common questions about meetups, check-ins, safety, and paid workshops in Pune.
          </Text>
        </View>

        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search help articles..."
          accessibilityLabel="Search frequently asked questions"
          testID="help-search"
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.topicRow}
        >
          {TOPICS.map((item) => (
            <FilterChip
              key={item}
              label={item}
              selected={topic === item}
              onPress={() => setTopic(item)}
            />
          ))}
        </ScrollView>

        <View style={styles.accordion}>
          {visibleFaqs.length === 0 ? (
            <EmptyState
              title="No matching articles"
              message="Try a different keyword or reach out directly to our team."
              iconName="help"
            />
          ) : (
            visibleFaqs.map((faq) => {
              const expanded = expandedId === faq.id;
              return (
                <Pressable
                  key={faq.id}
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  onPress={() => setExpandedId((prev) => (prev === faq.id ? null : faq.id))}
                  style={[
                    styles.faqCard,
                    {
                      backgroundColor: colors.surfaceContainerLow,
                      borderColor: expanded ? colors.primary : colors.outlineVariant,
                      borderRadius: radii.xl,
                    },
                  ]}
                  testID={`faq-item-${faq.id}`}
                >
                  <View style={styles.faqHeader}>
                    <Text
                      style={[
                        getTextStyle('title-sm', fontsLoaded),
                        { color: colors.onSurface, flex: 1 },
                      ]}
                    >
                      {faq.question}
                    </Text>
                    <AppIcon
                      name={expanded ? 'expand_more' : 'chevron_right'}
                      size={20}
                      color={colors.onSurfaceVariant}
                    />
                  </View>
                  {expanded ? (
                    <Text
                      style={[
                        getTextStyle('body-sm', fontsLoaded),
                        { color: colors.onSurfaceVariant },
                      ]}
                    >
                      {faq.answer}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })
          )}
        </View>

        <View
          style={[
            styles.supportCard,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
            },
          ]}
        >
          <View style={styles.supportRow}>
            <View
              style={[
                styles.supportBadge,
                { backgroundColor: colors.primaryContainer, borderRadius: radii.full },
              ]}
            >
              <AppIcon name="support_agent" size={22} color={colors.onPrimary} />
            </View>
            <View style={styles.supportCopy}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Still need help?
              </Text>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                Send a message to our Pune community support team.
              </Text>
            </View>
          </View>
          <Button
            label="Contact Support"
            iconName="support_agent"
            fullWidth
            onPress={() => router.push('/settings/support' as Href)}
            testID="help-contact-support"
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  heroCard: { padding: 18, gap: 6 },
  topicRow: { gap: 8 },
  accordion: { gap: 10 },
  faqCard: { borderWidth: 1, padding: 16, gap: 10 },
  faqHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  supportCard: { borderWidth: 1, padding: 16, gap: 12 },
  supportRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  supportBadge: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  supportCopy: { flex: 1, gap: 2 },
});
