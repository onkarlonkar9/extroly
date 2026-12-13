import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon, Button, IconButton } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';
import type { LegalDocument } from './LegalSheet';

export interface ConsentSummaryModalProps {
  visible: boolean;
  termsAccepted: boolean;
  guidelinesAccepted: boolean;
  weeklyDigestOptIn: boolean;
  onToggleTerms: () => void;
  onToggleGuidelines: () => void;
  onToggleDigest: () => void;
  onOpenDocument: (doc: LegalDocument) => void;
  onAcceptAllAndContinue: () => void;
  onDecline: () => void;
}

export function ConsentSummaryModal({
  visible,
  termsAccepted,
  guidelinesAccepted,
  weeklyDigestOptIn,
  onToggleTerms,
  onToggleGuidelines,
  onToggleDigest,
  onOpenDocument,
  onAcceptAllAndContinue,
  onDecline,
}: ConsentSummaryModalProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const ready = termsAccepted && guidelinesAccepted;

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onDecline}>
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.surfaceContainerLowest }]}>
        <View style={styles.header}>
          <IconButton
            iconName="arrow_back"
            accessibilityLabel="Back to Sign Up"
            onPress={onDecline}
          />
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Legal & Safety
          </Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.heroBlock}>
            <View
              style={[
                styles.heroBadge,
                { backgroundColor: colors.secondaryContainer, borderRadius: radii.md },
              ]}
            >
              <AppIcon name="gavel" size={24} color={colors.onSecondaryContainer} />
            </View>
            <Text style={[getTextStyle('display-lg', fontsLoaded), { color: colors.onSurface }]}>
              Before you join
            </Text>
            <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
              Extroly is built on real-world trust. Please review and accept our terms and Pune
              community guidelines.
            </Text>
          </View>

          <View style={styles.cards}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Read Terms of Service"
              onPress={() => onOpenDocument('terms')}
              style={[
                styles.summaryCard,
                {
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.md,
                },
              ]}
            >
              <AppIcon name="description" size={20} color={colors.primary} />
              <View style={styles.cardBody}>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  Terms of Service
                </Text>
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  Covers hosting responsibilities, RSVP etiquette, and age eligibility (18+).
                </Text>
              </View>
              <AppIcon name="chevron_right" size={18} color={colors.onSurfaceVariant} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Read Privacy Policy"
              onPress={() => onOpenDocument('privacy')}
              style={[
                styles.summaryCard,
                {
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.md,
                },
              ]}
            >
              <AppIcon name="shield_lock" size={20} color={colors.primary} />
              <View style={styles.cardBody}>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  Privacy Policy
                </Text>
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  Your exact location is never shared publicly; only your neighborhood is shown.
                </Text>
              </View>
              <AppIcon name="chevron_right" size={18} color={colors.onSurfaceVariant} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Read Community Guidelines"
              onPress={() => onOpenDocument('guidelines')}
              style={[
                styles.summaryCard,
                {
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.md,
                },
              ]}
            >
              <AppIcon name="diversity_3" size={20} color={colors.secondary} />
              <View style={styles.cardBody}>
                <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                  Community Guidelines
                </Text>
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  Zero tolerance for harassment, spam, or no-shows without notice.
                </Text>
              </View>
              <AppIcon name="chevron_right" size={18} color={colors.onSurfaceVariant} />
            </Pressable>
          </View>

          <View style={styles.checks}>
            <ConsentCheckboxRow
              checked={termsAccepted}
              onPress={onToggleTerms}
              required
              label="I agree to the Terms of Service and Privacy Policy."
              testID="consent-modal-terms"
            />
            <ConsentCheckboxRow
              checked={guidelinesAccepted}
              onPress={onToggleGuidelines}
              required
              label="I agree to follow Extroly’s Community Safety Guidelines."
              testID="consent-modal-guidelines"
            />
            <ConsentCheckboxRow
              checked={weeklyDigestOptIn}
              onPress={onToggleDigest}
              label="Send me weekly neighborhood plan highlights (optional)."
              testID="consent-modal-digest"
            />
          </View>
        </ScrollView>

        <View
          style={[
            styles.footer,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderTopColor: colors.outlineVariant,
            },
          ]}
        >
          <Button
            label={ready ? 'Accept & continue' : 'Accept required terms to continue'}
            fullWidth
            iconName="arrow_forward"
            onPress={onAcceptAllAndContinue}
            testID="consent-modal-accept"
          />
          <Button
            label="Decline"
            variant="secondary"
            fullWidth
            onPress={onDecline}
            testID="consent-modal-decline"
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function ConsentCheckboxRow({
  checked,
  label,
  required = false,
  onPress,
  testID,
}: {
  checked: boolean;
  label: string;
  required?: boolean;
  onPress: () => void;
  testID: string;
}): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onPress}
      style={styles.checkRow}
      testID={testID}
    >
      <View
        style={[
          styles.checkbox,
          {
            borderColor: checked ? colors.primary : colors.outline,
            backgroundColor: checked ? colors.primary : colors.surfaceContainerLowest,
            borderRadius: radii.sm,
          },
        ]}
      >
        {checked ? <AppIcon name="check" size={14} color={colors.onPrimary} /> : null}
      </View>
      <Text
        style={[
          getTextStyle('body-sm', fontsLoaded),
          { color: required ? colors.onSurface : colors.onSurfaceVariant, flex: 1 },
        ]}
      >
        {label}
        {required ? <Text style={{ color: colors.error }}> *</Text> : null}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  headerSpacer: { width: 48 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 20,
  },
  heroBlock: { gap: 8 },
  heroBadge: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  cards: { gap: 10 },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    padding: 14,
  },
  cardBody: { flex: 1, gap: 2 },
  checks: { gap: 8, paddingTop: 4 },
  checkRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    gap: 10,
  },
});
