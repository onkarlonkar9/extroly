import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, IconButton } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';

export type LegalDocument = 'terms' | 'privacy' | 'guidelines';

const DOCUMENTS: Record<LegalDocument, { title: string; paragraphs: string[] }> = {
  terms: {
    title: 'Terms of Service',
    paragraphs: [
      'Extroly helps adults in Pune discover and join small group activities hosted at public venues.',
      'Use accurate account details, respect other members, and follow the host’s plan details. You are responsible for your choices when meeting people in person.',
      'Extroly is not a dating service. Harassment, unsolicited flirting, discrimination, and pressure to move conversations off the platform are not allowed.',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    paragraphs: [
      'We use your account information to provide activity discovery, account security, and community safety features.',
      'Your date of birth is used to confirm that you meet the 18+ age requirement. It is not shown on your public profile.',
      'You can manage profile visibility and request account deletion in the app. Extroly does not ask for Aadhaar or PAN documents.',
    ],
  },
  guidelines: {
    title: 'Community Guidelines',
    paragraphs: [
      'Make plans around shared activities and treat every member with respect.',
      'Meet at public venues, keep communication within the plan, and respect a clear “no”. Do not harass, threaten, discriminate, or share another person’s private information.',
      'Report unsafe behavior in the app. Extroly may remove content or restrict accounts to keep members safe.',
    ],
  },
};

export function LegalSheet({
  document,
  onClose,
}: {
  document: LegalDocument | null;
  onClose: () => void;
}): React.JSX.Element | null {
  const { colors, fontsLoaded, radii } = useTheme();
  if (!document) return null;
  const content = DOCUMENTS[document];

  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close legal information"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrimModal }]}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderTopLeftRadius: radii['2xl'],
              borderTopRightRadius: radii['2xl'],
            },
          ]}
        >
          <View style={styles.headingRow}>
            <Text
              accessibilityRole="header"
              style={[
                getTextStyle('headline-md', fontsLoaded),
                { color: colors.onSurface, flex: 1 },
              ]}
            >
              {content.title}
            </Text>
            <IconButton
              iconName="close"
              accessibilityLabel="Close"
              surface="neutral"
              onPress={onClose}
            />
          </View>
          <ScrollView contentContainerStyle={styles.copy}>
            {content.paragraphs.map((paragraph) => (
              <Text
                key={paragraph}
                allowFontScaling
                maxFontSizeMultiplier={1.35}
                style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {paragraph}
              </Text>
            ))}
          </ScrollView>
          <Button label="Done" fullWidth onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '82%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 14,
  },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  copy: { gap: 14, paddingVertical: 4 },
});
