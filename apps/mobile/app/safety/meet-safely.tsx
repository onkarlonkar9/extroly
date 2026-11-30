import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import {
  SafetyCard,
  SafetyLinkRow,
  SafetyScreenFrame,
} from '../../src/features/safety/components/SafetyScreenFrame';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const RULES = [
  {
    title: 'Choose public spots',
    body: 'For a first meetup, pick a familiar, well-lit public place.',
  },
  {
    title: 'Share your plan outside the app',
    body: 'Let someone you trust know where you are going and when you expect to be back.',
  },
  {
    title: 'Keep chat in-app',
    body: 'Use in-app chat until you feel comfortable sharing another way to contact you.',
  },
  {
    title: 'Use your own commute',
    body: 'Plan your own way there and back so you can leave whenever you want.',
  },
];

export default function MeetSafelyScreen(): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded } = useTheme();
  return (
    <SafetyScreenFrame title="Meet Safely Guide">
      <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
        These tips are saved in the app and stay available without an internet connection.
      </Text>
      {RULES.map((rule, index) => (
        <SafetyCard key={rule.title}>
          <View style={styles.ruleHeading}>
            <Text
              style={[
                getTextStyle('mono-sm', fontsLoaded),
                {
                  color: colors.secondary,
                  fontFamily: fontsLoaded ? 'SpaceMono_700Bold' : 'monospace',
                },
              ]}
            >
              {String(index + 1).padStart(2, '0')}
            </Text>
            <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
              {rule.title}
            </Text>
          </View>
          <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {rule.body}
          </Text>
        </SafetyCard>
      ))}
      <SafetyCard>
        <SafetyLinkRow
          title="Emergency Helplines"
          subtitle="Call a local service if you need urgent help"
          iconName="help"
          onPress={() => router.push('/safety/emergency' as Href)}
        />
      </SafetyCard>
    </SafetyScreenFrame>
  );
}

const styles = StyleSheet.create({
  ruleHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
