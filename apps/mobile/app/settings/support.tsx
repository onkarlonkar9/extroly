import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CreateSupportTicketSchema,
  SUPPORT_TICKET_CATEGORIES,
  type CreateSupportTicketInput,
  type SupportTicketCategory,
} from '@extroly/contracts';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { z } from 'zod';
import {
  useCreateSupportTicketMutation,
  useSupportTicketsQuery,
} from '../../src/features/profile/hooks/useProfileQueries';
import { useAuthStore } from '../../src/features/auth/store/authStore';
import { isApiClientError } from '../../src/shared/api/types';
import {
  Button,
  FilterChip,
  PillBadge,
  TextInputField,
  TopAppHeader,
} from '../../src/shared/components';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const CATEGORY_LABELS: Record<SupportTicketCategory, string> = {
  ACCOUNT: 'Account',
  SAFETY: 'Safety',
  PAYMENTS: 'Payments',
  BUG: 'App Bug',
  FEEDBACK: 'Feedback',
  OTHER: 'Other',
};

type SupportFormInput = z.input<typeof CreateSupportTicketSchema>;
type SupportFormValues = z.output<typeof CreateSupportTicketSchema>;

export default function ContactSupportScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const userEmail = useAuthStore((state) => state.userMeta?.email ?? '');
  const ticketsQuery = useSupportTicketsQuery();
  const createTicket = useCreateSupportTicketMutation();
  const [submitError, setSubmitError] = useState('');

  const form = useForm<SupportFormInput, unknown, SupportFormValues>({
    resolver: zodResolver(CreateSupportTicketSchema),
    mode: 'onChange',
    defaultValues: {
      category: 'ACCOUNT',
      subject: '',
      message: '',
      contactEmail: userEmail || undefined,
    },
  });

  const selectedCategory = form.watch('category');

  const submitTicket = form.handleSubmit(async (values) => {
    setSubmitError('');
    try {
      const payload: CreateSupportTicketInput = {
        category: values.category,
        subject: values.subject,
        message: values.message,
        ...(values.contactEmail?.trim() ? { contactEmail: values.contactEmail.trim() } : {}),
      };
      await createTicket.mutateAsync(payload);
      form.reset({
        category: 'ACCOUNT',
        subject: '',
        message: '',
        contactEmail: userEmail || undefined,
      });
      showToast({ message: 'Support request sent. Our team will respond soon.' });
    } catch (error) {
      setSubmitError(
        isApiClientError(error)
          ? error.message
          : 'Could not send your support request. Please try again.',
      );
    }
  });

  const tickets = ticketsQuery.data ?? [];

  return (
    <View
      style={[styles.root, { backgroundColor: colors.background }]}
      testID="screen-contact-support"
    >
      <TopAppHeader
        variant="stickyBar"
        title="Contact Support"
        onBackPress={() => router.back()}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surfaceContainerLow,
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
            },
          ]}
        >
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
            Tell us what happened
          </Text>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Choose a category and share any details. Urgent safety issues can also use Safety
            Centre.
          </Text>

          <View style={styles.chipsWrap}>
            {SUPPORT_TICKET_CATEGORIES.map((category) => (
              <FilterChip
                key={category}
                label={CATEGORY_LABELS[category]}
                selected={selectedCategory === category}
                onPress={() =>
                  form.setValue('category', category, { shouldDirty: true, shouldValidate: true })
                }
              />
            ))}
          </View>

          <Controller
            control={form.control}
            name="subject"
            render={({ field, fieldState }) => (
              <TextInputField
                label="Subject"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                errorMessage={fieldState.error?.message}
                placeholder="Brief summary (e.g. Refund question for pottery walk)"
                maxLength={120}
                testID="support-subject"
              />
            )}
          />

          <Controller
            control={form.control}
            name="message"
            render={({ field, fieldState }) => (
              <TextInputField
                label="Details"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                errorMessage={fieldState.error?.message}
                placeholder="Describe what you were trying to do and how we can help..."
                multiline
                maxLength={1500}
                showCharCount
                testID="support-message"
              />
            )}
          />

          <Controller
            control={form.control}
            name="contactEmail"
            render={({ field, fieldState }) => (
              <TextInputField
                label="Reply email (optional)"
                value={field.value ?? ''}
                onChangeText={(next) => field.onChange(next.trim() ? next : undefined)}
                onBlur={field.onBlur}
                errorMessage={fieldState.error?.message}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                testID="support-email"
              />
            )}
          />

          {submitError ? (
            <Text
              accessibilityRole="alert"
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}
            >
              {submitError}
            </Text>
          ) : null}

          <Button
            label="Send message"
            fullWidth
            loading={createTicket.isPending}
            disabled={!form.formState.isValid || createTicket.isPending}
            onPress={() => void submitTicket()}
            testID="support-submit"
          />
        </View>

        {tickets.length > 0 ? (
          <View style={styles.historySection}>
            <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
              Your recent requests
            </Text>
            {tickets.map((ticket) => (
              <View
                key={ticket.id}
                style={[
                  styles.ticketCard,
                  {
                    backgroundColor: colors.surfaceContainerLow,
                    borderColor: colors.outlineVariant,
                    borderRadius: radii.lg,
                  },
                ]}
              >
                <View style={styles.ticketHeader}>
                  <Text
                    style={[
                      getTextStyle('title-sm', fontsLoaded),
                      { color: colors.onSurface, flex: 1 },
                    ]}
                    numberOfLines={1}
                  >
                    {ticket.subject}
                  </Text>
                  <PillBadge
                    label={ticket.status}
                    tone={ticket.status === 'RESOLVED' ? 'secondary' : 'neutral'}
                  />
                </View>
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  numberOfLines={2}
                >
                  {ticket.message}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 20 },
  card: { borderWidth: 1, padding: 16, gap: 14 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  historySection: { gap: 10 },
  ticketCard: { borderWidth: 1, padding: 14, gap: 6 },
  ticketHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
