import React from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Button } from '../../src/shared/components/Button';
import {
  SafetyCard,
  SafetyScreenFrame,
} from '../../src/features/safety/components/SafetyScreenFrame';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const HELPLINES = [
  { number: '112', title: 'All-in-One Emergency', detail: 'India emergency response' },
  { number: '100', title: 'Pune Police', detail: 'Police assistance' },
  { number: '1091', title: "Women's Helpline", detail: 'Women in distress' },
  { number: '108', title: 'Ambulance', detail: 'Medical emergency' },
];

export default function EmergencyScreen(): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded, radii } = useTheme();
  const call = async (number: string) => {
    try {
      await Linking.openURL(`tel:${number}`);
    } catch {
      Alert.alert('Call unavailable', `Please dial ${number} from your phone.`);
    }
  };

  return (
    <SafetyScreenFrame title="Emergency Helplines">
      <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
        These numbers are available offline. If you are in immediate danger, move to a safer public
        place if possible.
      </Text>
      {HELPLINES.map((item) => (
        <SafetyCard key={item.number}>
          <View style={styles.lineRow}>
            <View style={styles.copy}>
              <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                {item.title}
              </Text>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                {item.detail}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Call ${item.title}, ${item.number}`}
              onPress={() => void call(item.number)}
              style={({ pressed }) => [
                styles.callButton,
                { backgroundColor: colors.errorContainer, borderRadius: radii.full },
                pressed && styles.callPressed,
              ]}
            >
              <Text
                style={[
                  getTextStyle('mono-sm', fontsLoaded),
                  styles.number,
                  {
                    color: colors.onErrorContainer,
                    fontFamily: fontsLoaded ? 'SpaceMono_700Bold' : 'monospace',
                  },
                ]}
              >
                {item.number}
              </Text>
              <Text
                style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onErrorContainer }]}
              >
                Call
              </Text>
            </Pressable>
          </View>
        </SafetyCard>
      ))}
      <Button
        label="Report offline incident"
        iconName="flag"
        variant="destructiveOutline"
        fullWidth
        onPress={() =>
          router.push({
            pathname: '/safety/report',
            params: { reason: 'OFFLINE_INCIDENT', incident: 'true' },
          } as unknown as Href)
        }
      />
    </SafetyScreenFrame>
  );
}

const styles = StyleSheet.create({
  lineRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12 },
  copy: { flex: 1, gap: 4 },
  callButton: {
    width: 88,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  number: { fontVariant: ['tabular-nums'] },
  callPressed: { opacity: 0.78 },
});
