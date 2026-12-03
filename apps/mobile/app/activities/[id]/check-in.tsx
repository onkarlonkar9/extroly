import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QrMatrixCard } from '../../../src/features/social/components/QrMatrixCard';
import { useCheckInMutation, useCheckInPassQuery } from '../../../src/features/social/hooks/usePhase23';
import {
  Button,
  EmptyState,
  PillBadge,
  SkeletonLoader,
  TextInputField,
  TopAppHeader,
} from '../../../src/shared/components';
import { useToastStore } from '../../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../../src/shared/theme';

export default function ActivityCheckInScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const activityId = Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const passQuery = useCheckInPassQuery(activityId);
  const checkInMutation = useCheckInMutation(activityId);
  const [enteredCode, setEnteredCode] = useState('');

  const pass = passQuery.data;

  const confirmCheckIn = async (method: 'CODE' | 'QR') => {
    try {
      await checkInMutation.mutateAsync({
        method,
        code: enteredCode.trim() || pass?.checkinCode,
      });
      showToast({ message: 'Checked in! Enjoy the meetup.' });
    } catch {
      showToast({ message: 'Invalid check-in code.' });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-activity-checkin">
      <TopAppHeader
        variant="stickyBar"
        title="Meetup Check-in Pass"
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {passQuery.isLoading ? (
          <SkeletonLoader variant="block" count={1} height={320} />
        ) : !pass ? (
          <EmptyState
            title="Check-in pass unavailable"
            message="Confirm your spot in this activity to access your QR meetup pass."
            iconName="qr_code_2"
            primaryActionLabel="Back to Plan"
            onPrimaryAction={() => router.back()}
          />
        ) : (
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surfaceContainerLowest,
                borderColor: pass.checkedInAt ? colors.success : colors.outlineVariant,
                borderRadius: radii.xl,
              },
            ]}
          >
            <PillBadge
              label={
                pass.checkedInAt
                  ? 'Checked In'
                  : pass.status === 'WAITLISTED'
                    ? `Waitlist #${pass.waitlistPosition ?? 1}`
                    : 'Confirmed Spot'
              }
              tone={pass.checkedInAt ? 'success' : pass.status === 'WAITLISTED' ? 'warning' : 'secondary'}
              iconName={pass.checkedInAt ? 'check_circle' : 'qr_code_2'}
            />
            <Text style={[getTextStyle('headline-sm', fontsLoaded), styles.centered, { color: colors.onSurface }]}>
              {pass.title}
            </Text>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
              {pass.venueName}
            </Text>

            <QrMatrixCard payload={pass.qrPayload} size={184} />

            <View style={[styles.codeBox, { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.lg }]}>
              <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                CHECK-IN CODE
              </Text>
              <Text style={[getTextStyle('headline-md', fontsLoaded), { color: colors.primary }]}>
                {pass.checkinCode}
              </Text>
            </View>

            {pass.checkedInAt ? (
              <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.success }]}>
                Attendance confirmed at meetup venue.
              </Text>
            ) : pass.status === 'CONFIRMED' ? (
              <View style={styles.checkInForm}>
                <TextInputField
                  label="Verify 4-digit venue code"
                  placeholder={pass.checkinCode}
                  value={enteredCode}
                  onChangeText={setEnteredCode}
                  maxLength={12}
                  testID="checkin-code-input"
                />
                <Button
                  label="Check In Now"
                  iconName="check_circle"
                  fullWidth
                  loading={checkInMutation.isPending}
                  onPress={() => void confirmCheckIn('CODE')}
                  testID="checkin-submit"
                />
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  card: { padding: 20, borderWidth: 1, alignItems: 'center', gap: 14 },
  centered: { textAlign: 'center' },
  codeBox: { paddingHorizontal: 20, paddingVertical: 10, alignItems: 'center', gap: 2 },
  checkInForm: { width: '100%', gap: 12, marginTop: 4 },
});
