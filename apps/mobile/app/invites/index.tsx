import React, { useState } from 'react';
import { Linking, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QrMatrixCard } from '../../src/features/social/components/QrMatrixCard';
import {
  useCreateInviteMutation,
  useMyInvitesQuery,
  useRedeemInviteMutation,
} from '../../src/features/social/hooks/usePhase23';
import {
  AppIcon,
  Button,
  PillBadge,
  SegmentedTabPills,
  SkeletonLoader,
  TextInputField,
  TopAppHeader,
} from '../../src/shared/components';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

type InviteTab = 'qr' | 'contacts';

export default function InvitesQrScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const invitesQuery = useMyInvitesQuery();
  const createInvite = useCreateInviteMutation();
  const redeemInvite = useRedeemInviteMutation();
  const [tab, setTab] = useState<InviteTab>('qr');
  const [friendCode, setFriendCode] = useState('');

  const invites = invitesQuery.data?.invites ?? [];
  const primaryInvite = invites[0];
  const totalRedemptions = invitesQuery.data?.totalRedemptions ?? 0;

  const ensureInviteCode = async () => {
    if (primaryInvite) return primaryInvite;
    return createInvite.mutateAsync({ inviteType: 'QR_CODE', maxUses: 25 });
  };

  const generateNewCode = async () => {
    try {
      await createInvite.mutateAsync({ inviteType: 'QR_CODE', maxUses: 25 });
      showToast({ message: 'Fresh friend invite QR generated.' });
    } catch {
      showToast({ message: 'Could not generate invite right now.' });
    }
  };

  const shareInvite = async () => {
    try {
      const invite = await ensureInviteCode();
      await Share.share({
        message: `Join me on EXTROLY Pune! Enter invite code ${invite.code} or open ${invite.shareUrl}`,
      });
    } catch {
      showToast({ message: 'Share sheet unavailable on this device.' });
    }
  };

  const shareViaWhatsApp = async () => {
    try {
      const invite = await ensureInviteCode();
      const text = encodeURIComponent(
        `Hey! Join me for weekend plans and hobby circles in Pune on EXTROLY. Use my friend code ${invite.code}: ${invite.shareUrl}`,
      );
      await Linking.openURL(`https://wa.me/?text=${text}`);
    } catch {
      await shareInvite();
    }
  };

  const shareViaSms = async () => {
    try {
      const invite = await ensureInviteCode();
      const body = encodeURIComponent(
        `Join me on EXTROLY Pune! My friend invite code is ${invite.code}: ${invite.shareUrl}`,
      );
      await Linking.openURL(`sms:?body=${body}`);
    } catch {
      await shareInvite();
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
        rightSlot={
          <Button
            label="Rewards"
            iconName="redeem"
            variant="tertiary"
            compact
            onPress={() => router.push('/invites/rewards' as Href)}
            testID="invites-rewards-btn"
          />
        }
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <SegmentedTabPills
          items={[
            { key: 'qr', label: 'QR Pass' },
            { key: 'contacts', label: 'Invite Contacts' },
          ]}
          selectedKey={tab}
          onSelect={setTab}
        />

        {tab === 'qr' ? (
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
              <PillBadge
                label={`${totalRedemptions} friends joined`}
                tone="secondary"
                iconName="groups"
              />
            </View>
            {invitesQuery.isLoading ? (
              <SkeletonLoader variant="block" count={1} height={190} />
            ) : primaryInvite ? (
              <>
                <QrMatrixCard payload={primaryInvite.qrPayload} size={172} />
                <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
                  {primaryInvite.code}
                </Text>
                <Text
                  style={[
                    getTextStyle('body-sm', fontsLoaded),
                    styles.centered,
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  Scan in person or share your link so friends join your Pune circle automatically.
                </Text>
              </>
            ) : (
              <Text
                style={[
                  getTextStyle('body-md', fontsLoaded),
                  styles.centered,
                  { color: colors.onSurfaceVariant },
                ]}
              >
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
        ) : (
          <View
            style={[
              styles.contactsCard,
              {
                backgroundColor: colors.surfaceContainerLowest,
                borderColor: colors.outlineVariant,
                borderRadius: radii.xl,
              },
            ]}
          >
            <View style={styles.contactHero}>
              <View
                style={[
                  styles.contactBadge,
                  { backgroundColor: colors.secondaryContainer, borderRadius: radii.full },
                ]}
              >
                <AppIcon name="contacts" size={22} color={colors.onSecondaryContainer} />
              </View>
              <View style={styles.contactCopy}>
                <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                  Bring your Pune circle
                </Text>
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  Send your friend link directly on WhatsApp, SMS, or any chat app.
                </Text>
              </View>
            </View>

            <Button
              label="Share via WhatsApp"
              iconName="chat"
              fullWidth
              loading={createInvite.isPending}
              onPress={() => void shareViaWhatsApp()}
              testID="invites-whatsapp-btn"
            />
            <Button
              label="Send text / SMS invite"
              iconName="sms"
              variant="secondary"
              fullWidth
              loading={createInvite.isPending}
              onPress={() => void shareViaSms()}
              testID="invites-sms-btn"
            />
            <Button
              label="More sharing options"
              iconName="share"
              variant="tertiary"
              fullWidth
              loading={createInvite.isPending}
              onPress={() => void shareInvite()}
            />
          </View>
        )}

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
  contactsCard: { padding: 18, borderWidth: 1, gap: 12 },
  contactHero: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  contactBadge: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  contactCopy: { flex: 1, gap: 2 },
  redeemCard: { padding: 16, borderWidth: 1, gap: 12 },
});
