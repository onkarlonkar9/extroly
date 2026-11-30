import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppIcon, Button, IconButton } from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import { LegalSheet } from '../../src/features/auth/components/LegalSheet';

export default function Under18Screen(): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded, radii } = useTheme();
  const [showPrivacy, setShowPrivacy] = useState(false);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <IconButton
          iconName="close"
          accessibilityLabel="Close and return to welcome"
          surface="neutral"
          onPress={() => router.replace('/(auth)/welcome')}
        />
      </View>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii['2xl'] },
        ]}
      >
        <View
          style={[
            styles.shield,
            { backgroundColor: colors.secondaryContainer, borderRadius: radii.full },
          ]}
        >
          <AppIcon name="shield" size={30} color={colors.onSecondaryContainer} filled />
        </View>
        <Text
          accessibilityRole="header"
          style={[
            getTextStyle('headline-md', fontsLoaded),
            styles.center,
            { color: colors.onSurface },
          ]}
        >
          Extroly is 18+ only
        </Text>
        <Text
          style={[
            getTextStyle('body-md', fontsLoaded),
            styles.copy,
            { color: colors.onSurfaceVariant },
          ]}
        >
          Extroly brings adults together for real-world activities. India’s data protection law
          treats people under 18 as children, so we require members to be at least 18.
        </Text>
        <Text
          style={[
            getTextStyle('body-md', fontsLoaded),
            styles.copy,
            { color: colors.onSurfaceVariant },
          ]}
        >
          Your age did not meet the requirement, so we stopped sign-up. No account or personal
          profile data was stored.
        </Text>
        <Pressable
          accessibilityRole="link"
          onPress={() => setShowPrivacy(true)}
          style={styles.privacyLink}
        >
          <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.primary }]}>
            Read Privacy Policy
          </Text>
        </Pressable>
        <Button label="Got it" fullWidth onPress={() => router.replace('/(auth)/welcome')} />
      </View>
      <LegalSheet document={showPrivacy ? 'privacy' : null} onClose={() => setShowPrivacy(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  topBar: { paddingTop: 12, minHeight: 56, alignItems: 'flex-start' },
  card: {
    width: '100%',
    maxWidth: 358,
    alignSelf: 'center',
    marginTop: 'auto',
    marginBottom: 'auto',
    padding: 24,
    gap: 16,
  },
  shield: {
    width: 64,
    height: 64,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  copy: { textAlign: 'center' },
  privacyLink: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
