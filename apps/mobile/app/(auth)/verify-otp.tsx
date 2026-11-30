import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { OtpCodeSchema } from '@extroly/contracts';
import { z } from 'zod';
import { establishSession } from '../../src/features/auth/session';
import { AuthAlert, AuthScreenShell } from '../../src/features/auth/components/AuthScreenShell';
import { OtpInputRow } from '../../src/features/auth/components/OtpInputRow';
import { formatCountdown } from '../../src/features/auth/components/authFormatters';
import {
  useResendOtpMutation,
  useVerifyOtpMutation,
} from '../../src/features/auth/hooks/useAuthMutations';
import { useAuthStore } from '../../src/features/auth/store/authStore';
import { isApiClientError } from '../../src/shared/api/types';
import { AppIcon, Button } from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const OtpFormSchema = z.object({ otp: OtpCodeSchema });
type OtpFormInput = z.input<typeof OtpFormSchema>;
type OtpFormValues = z.output<typeof OtpFormSchema>;

function initialCooldown(value: string | string[] | undefined): number {
  if (value === undefined) return 60;
  const seconds = Number(Array.isArray(value) ? value[0] : value);
  return Number.isFinite(seconds) ? Math.max(0, seconds) : 60;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  return `${local[0]}***@${domain}`;
}

export default function VerifyOtpScreen(): React.JSX.Element {
  const router = useRouter();
  const params = useLocalSearchParams<{
    email?: string;
    emailMasked?: string;
    cooldownSec?: string;
  }>();
  const emailParam = Array.isArray(params.email) ? (params.email[0] ?? '') : (params.email ?? '');
  const sessionEmail = useAuthStore((state) => state.userMeta?.email ?? '');
  const email = emailParam || sessionEmail;
  const emailMasked = Array.isArray(params.emailMasked)
    ? params.emailMasked[0]
    : params.emailMasked;
  const cooldownSec = Array.isArray(params.cooldownSec)
    ? params.cooldownSec[0]
    : params.cooldownSec;
  const { colors, fontsLoaded } = useTheme();
  const verify = useVerifyOtpMutation();
  const resend = useResendOtpMutation();
  const [countdown, setCountdown] = useState(() => initialCooldown(cooldownSec));
  const [errorMessage, setErrorMessage] = useState('');
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
  const submitLock = useRef(false);
  const autoSubmittedCode = useRef<string | null>(null);
  const form = useForm<OtpFormInput, unknown, OtpFormValues>({
    resolver: zodResolver(OtpFormSchema),
    mode: 'onChange',
    defaultValues: { otp: '' },
  });
  const otp = form.watch('otp');

  useEffect(() => {
    setCountdown(initialCooldown(cooldownSec));
  }, [email, cooldownSec]);

  useEffect(() => {
    if (countdown <= 0) return undefined;
    const timer = setTimeout(() => setCountdown((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const verifyCode = form.handleSubmit(async (values) => {
    if (!email) return;
    setErrorMessage('');
    setAttemptsRemaining(null);
    try {
      const session = await verify.mutateAsync({ email, otp: values.otp });
      await establishSession(session);
      form.reset();
      router.replace(session.nextRoute);
    } catch (error) {
      if (isApiClientError(error)) {
        if (error.code === 'OTP_INVALID') {
          const detail = error.details.find((item) => item.field === 'otp')?.message ?? '';
          const left = Number(detail.match(/(\d+) attempt/)?.[1]);
          setAttemptsRemaining(Number.isFinite(left) ? left : null);
          setErrorMessage(detail || 'Incorrect code. Check the code and try again.');
          form.setValue('otp', '', { shouldValidate: true });
        } else if (error.code === 'OTP_EXPIRED' || error.code === 'OTP_LOCKED') {
          setErrorMessage(
            error.code === 'OTP_EXPIRED'
              ? 'This code has expired. Request a new one.'
              : error.message,
          );
          setCountdown(0);
          form.setValue('otp', '', { shouldValidate: true });
        } else if (error.code === 'RATE_LIMITED' || error.code === 'COOLDOWN_ACTIVE') {
          setCountdown(Math.max(1, error.retryAfterSec ?? 60));
          setErrorMessage(error.message);
        } else {
          setErrorMessage(
            error.isNetworkError
              ? 'Internet required to verify your email. Your code is still here.'
              : error.message,
          );
        }
      } else {
        setErrorMessage('We could not verify this code. Please try again.');
      }
    } finally {
      verify.reset();
    }
  });

  const submit = () => {
    if (!email || verify.isPending || submitLock.current) return;
    submitLock.current = true;
    autoSubmittedCode.current = otp;
    void verifyCode().finally(() => {
      submitLock.current = false;
    });
  };

  useEffect(() => {
    if (
      otp.length === 6 &&
      !verify.isPending &&
      !submitLock.current &&
      autoSubmittedCode.current !== otp
    ) {
      submit();
    }
  }, [otp, submit, verify.isPending]);

  const resendCode = async () => {
    if (!email || countdown > 0 || resend.isPending) return;
    setErrorMessage('');
    try {
      const result = await resend.mutateAsync({ email, purpose: 'VERIFY_EMAIL' });
      setCountdown(result.cooldownSec);
      setAttemptsRemaining(null);
      form.setValue('otp', '', { shouldValidate: true });
      autoSubmittedCode.current = null;
    } catch (error) {
      if (isApiClientError(error)) {
        if (error.code === 'COOLDOWN_ACTIVE' || error.code === 'RATE_LIMITED') {
          setCountdown(Math.max(1, error.retryAfterSec ?? 60));
        }
        setErrorMessage(
          error.isNetworkError ? 'Internet required to resend your code.' : error.message,
        );
      } else {
        setErrorMessage('We could not resend the code. Please try again.');
      }
    }
  };

  return (
    <AuthScreenShell
      title="Check your email"
      subtitle="Enter the 6-digit code we sent to confirm it's you."
      onBack={() => router.replace('/(auth)/sign-up')}
      illustration="welcome_safe_public"
      testID="verify-otp"
    >
      <View style={[styles.mailBadge, { backgroundColor: colors.secondaryContainer }]}>
        <AppIcon name="mail" size={24} color={colors.onSecondaryContainer} />
      </View>
      <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
        {emailMasked || maskEmail(email)}
      </Text>
      <OtpInputRow
        value={otp}
        onChange={(value) => {
          if (errorMessage) setErrorMessage('');
          if (autoSubmittedCode.current !== value) autoSubmittedCode.current = null;
          form.setValue('otp', value, { shouldDirty: true, shouldValidate: true });
        }}
        error={Boolean(errorMessage)}
      />
      {errorMessage ? <AuthAlert message={errorMessage} /> : null}
      {attemptsRemaining !== null ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[getTextStyle('label-md', fontsLoaded), { color: colors.error }]}
        >
          {attemptsRemaining} attempts remaining
        </Text>
      ) : null}
      <Text style={[getTextStyle('mono-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
        {countdown > 0
          ? `Resend code in ${formatCountdown(countdown)}`
          : 'You can request a new code now.'}
      </Text>
      <Button
        label="Verify & continue"
        fullWidth
        loading={verify.isPending}
        disabled={otp.length !== 6 || !form.formState.isValid || verify.isPending || !email}
        accessibilityHint="Verify your email and continue"
        onPress={() => void submit()}
        testID="verify-submit"
      />
      <Button
        label={countdown > 0 ? `Resend code in ${formatCountdown(countdown)}` : 'Resend code'}
        variant="tertiary"
        fullWidth
        disabled={countdown > 0 || resend.isPending || !email}
        loading={resend.isPending}
        onPress={() => void resendCode()}
        testID="verify-resend"
      />
      <Button
        label="Change email"
        variant="secondary"
        fullWidth
        onPress={() => router.replace('/(auth)/sign-up')}
      />
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  mailBadge: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
});
