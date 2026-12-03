import React, { useState } from 'react';
import { ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QrMatrixCard } from '../../src/features/social/components/QrMatrixCard';
import {
  useCreateInviteMutation,
  useMyInvitesQuery,
  useRedeemInviteMutation,
} from '../../src/features/social/hooks/usePhase23';
import {
  Button,
  PillBadge,
  SkeletonLoader,
  TextInputField,
  TopAppHeader,
} from '../../src/shared/components';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

export default function InvitesQrScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const invitesQuery = useMyInvitesQuery();
  const createInvite = useCreateInviteMutation();
  const redeemInvite = useRedeemInviteMutation();
  const [friendCode, setFriendCode] = useState('');

  const primaryInvite = invitesQuery.data?.invites[0];
  const totalRedemptions = invitesQuery.data?.totalRedemptions ?? 0;

  const generateNewCode = async () => {
    try {
      await createInvite.mutateAsync({ inviteType: 'QR_CODE', maxUses: 25 });
      showToast({ message: 'Fresh friend invite QR generated.' });
    } catch {
      showToast({ message: 'Could not generate invite right now.' });
    }
  };

  const shareInvite = async () => {
    const code = primaryInvite?.code;
    if (!code) {
      await generateNewCode();
      return;
    }
    try {
      await Share.share({
        message: `Join me on EXTROLY Pune! Enter invite code ${code} or open ${primaryInvite.shareUrl}`,
      });
    } catch {
      showToast({ message: 'Share sheet unavailable on this device.' });
    }
  };

  const redeemFriendCode = async () => {
    const code = friendCode.trim().toUpperCase();
    if (code.length < 4) {
      showToast({ message: 'Enter a valid invite code.' });
      return;
    }
    try {
      await redeemInvite.mutateAsync(code);
      setFriendCode('');
      showToast({ message: 'Invite accepted! You are now connected.' });
    } catch {
      showToast({ message: 'Invite code was invalid or expired.' });
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-invites">
      <TopAppHeader
        variant="stickyBar"
        title="Invite Friends"
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <View
          style={[
            styles.qrCard,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
            },
          ]}
        >
          <View style={styles.badgeHeader}>
            <PillBadge label={`${totalRedemptions} friends joined`} tone="secondary" iconName="groups" />
          </View>
          {invitesQuery.isLoading ? (
            <SkeletonLoader variant="block" count={1} height={190} />
          ) : primaryInvite ? (
            <>
              <QrMatrixCard payload={primaryInvite.qrPayload} size={172} />
              <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
                {primaryInvite.code}
              </Text>
              <Text style={[getTextStyle('body-sm', fontsLoaded), styles.centered, { color: colors.onSurfaceVariant }]}>
                Scan in person or share your link so friends join your Pune circle automatically.
              </Text>
            </>
          ) : (
            <Text style={[getTextStyle('body-md', fontsLoaded), styles.centered, { color: colors.onSurfaceVariant }]}>
              Create your personal QR friend pass to invite trusted friends to EXTROLY.
            </Text>
          )}

          <View style={styles.actions}>
            <Button
              label={primaryInvite ? 'Share invite link' : 'Generate QR pass'}
              iconName={primaryInvite ? 'share' : 'qr_code_2'}
              fullWidth
              loading={createInvite.isPending}
              onPress={() => void (primaryInvite ? shareInvite() : generateNewCode())}
              testID="invites-share-cta"
            />
            {primaryInvite ? (
              <Button
                label="Generate new code"
                variant="secondary"
                compact
                loading={createInvite.isPending}
                onPress={() => void generateNewCode()}
              />
            ) : null}
          </View>
        </View>

        <View
          style={[
            styles.redeemCard,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
            },
          ]}
        >
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
            Have a friend’s invite code?
          </Text>
          <TextInputField
            label="Invite code"
            placeholder="EXT1A2B3C4D"
            value={friendCode}
            onChangeText={setFriendCode}
            autoCapitalize="characters"
            testID="invites-redeem-input"
          />
          <Button
            label="Accept & Connect"
            variant="secondary"
            loading={redeemInvite.isPending}
            onPress={() => void redeemFriendCode()}
            testID="invites-redeem-submit"
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  qrCard: { padding: 20, borderWidth: 1, alignItems: 'center', gap: 12 },
  badgeHeader: { alignSelf: 'flex-end' },
  centered: { textAlign: 'center' },
  actions: { width: '100%', gap: 10, marginTop: 4 },
  redeemCard: { padding: 16, borderWidth: 1, gap: 12 },
});
