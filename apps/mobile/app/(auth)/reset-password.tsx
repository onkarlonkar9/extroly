import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { NormalizedEmailSchema, OtpCodeSchema, PasswordSchema } from '@extroly/contracts';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { z } from 'zod';
import { AuthAlert, AuthScreenShell } from '../../src/features/auth/components/AuthScreenShell';
import { OtpInputRow } from '../../src/features/auth/components/OtpInputRow';
import { formatCountdown } from '../../src/features/auth/components/authFormatters';
import {
  useResendOtpMutation,
  useResetPasswordMutation,
} from '../../src/features/auth/hooks/useAuthMutations';
import { isApiClientError } from '../../src/shared/api/types';
import { AppIcon, Button, TextInputField } from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const ResetPasswordFormSchema = z
  .object({
    email: NormalizedEmailSchema,
    otp: OtpCodeSchema,
    newPassword: PasswordSchema,
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

type ResetFormInput = z.input<typeof ResetPasswordFormSchema>;
type ResetFormValues = z.output<typeof ResetPasswordFormSchema>;

export default function ResetPasswordScreen(): React.JSX.Element {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; cooldownSec?: string }>();
  const initialEmail = Array.isArray(params.email) ? (params.email[0] ?? '') : (params.email ?? '');
  const initialCooldown = Number(
    Array.isArray(params.cooldownSec) ? (params.cooldownSec[0] ?? 0) : (params.cooldownSec ?? 0),
  );
  const { colors, fontsLoaded, radii } = useTheme();
  const resetPassword = useResetPasswordMutation();
  const resend = useResendOtpMutation();
  const [countdown, setCountdown] = useState(
    Number.isFinite(initialCooldown) && initialCooldown > 0 ? initialCooldown : 0,
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [completed, setCompleted] = useState(false);

  const form = useForm<ResetFormInput, unknown, ResetFormValues>({
    resolver: zodResolver(ResetPasswordFormSchema),
    mode: 'onChange',
    defaultValues: {
      email: initialEmail,
      otp: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  useEffect(() => {
    if (countdown <= 0) return undefined;
    const timer = setTimeout(() => setCountdown((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const submitReset = form.handleSubmit(async (values) => {
    setErrorMessage('');
    try {
      await resetPassword.mutateAsync({
        email: values.email,
        otp: values.otp,
        newPassword: values.newPassword,
      });
      form.reset();
      setCompleted(true);
    } catch (error) {
      if (isApiClientError(error)) {
        if (error.code === 'OTP_EXPIRED') {
          setErrorMessage('This recovery code expired. Request a new one.');
        } else if (error.code === 'OTP_INVALID') {
          setErrorMessage('That code is incorrect. Check it and try again.');
        } else if (error.code === 'COOLDOWN_ACTIVE' || error.code === 'RATE_LIMITED') {
          setCountdown(Math.max(1, error.retryAfterSec ?? 60));
          setErrorMessage(error.message);
        } else {
          setErrorMessage(
            error.isNetworkError
              ? 'Internet required to update your password. Your details are still here.'
              : error.message,
          );
        }
      } else {
        setErrorMessage('We could not update your password. Please try again.');
      }
    } finally {
      resetPassword.reset();
    }
  });

  const resendCode = async () => {
    const email = form.getValues('email').trim();
    if (!email || countdown > 0 || resend.isPending) return;
    setErrorMessage('');
    try {
      const result = await resend.mutateAsync({ email, purpose: 'RESET_PASSWORD' });
      setCountdown(result.cooldownSec);
    } catch (error) {
      if (isApiClientError(error)) {
        if (error.code === 'COOLDOWN_ACTIVE' || error.code === 'RATE_LIMITED') {
          setCountdown(Math.max(1, error.retryAfterSec ?? 60));
        }
        setErrorMessage(
          error.isNetworkError ? 'Internet required to resend your recovery code.' : error.message,
        );
      } else {
        setErrorMessage('We could not resend the code. Please try again.');
      }
    }
  };

  const newPassword = form.watch('newPassword') ?? '';
  const hasMinLength = newPassword.length >= 8;
  const hasNumber = /\d/.test(newPassword);
  const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);

  if (completed) {
    return (
      <AuthScreenShell
        title="Password updated"
        subtitle="Your account is ready for you again."
        onBack={() => router.replace('/(auth)/sign-in')}
        illustration="welcome_local_circle"
        testID="password-reset-success"
      >
        <View
          style={[
            styles.badge,
            { backgroundColor: colors.successContainer, borderRadius: radii.full },
          ]}
        >
          <AppIcon name="check_circle" size={30} color={colors.onSuccessContainer} filled />
        </View>
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Your password has been updated. Sign in with your new password to continue.
        </Text>
        <Button
          label="Back to sign in"
          fullWidth
          onPress={() =>
            router.replace({ pathname: '/(auth)/sign-in', params: { passwordReset: 'success' } })
          }
          testID="reset-password-back-signin"
        />
      </AuthScreenShell>
    );
  }

  return (
    <AuthScreenShell
      title="Set new password"
      subtitle="Choose a strong password you haven’t used before on Extroly."
      onBack={() => router.back()}
      illustration="hero_communities"
      testID="reset-password-screen"
    >
      <View
        style={[
          styles.keyBadge,
          { backgroundColor: colors.secondaryContainer, borderRadius: radii.md },
        ]}
      >
        <AppIcon name="key" size={24} color={colors.onSecondaryContainer} />
      </View>
      {errorMessage ? <AuthAlert message={errorMessage} /> : null}

      {!initialEmail ? (
        <Controller
          control={form.control}
          name="email"
          render={({ field, fieldState }) => (
            <TextInputField
              label="Account email"
              placeholder="you@example.com"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              errorMessage={fieldState.error?.message}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              testID="reset-password-email"
            />
          )}
        />
      ) : (
        <View
          style={[
            styles.emailPill,
            { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.md },
          ]}
        >
          <AppIcon name="mail" size={16} color={colors.onSurfaceVariant} />
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Code sent to {initialEmail}
          </Text>
        </View>
      )}

      <OtpInputRow
        value={form.watch('otp')}
        label="6-digit recovery code"
        testID="recovery-otp"
        error={Boolean(errorMessage)}
        onChange={(value) => form.setValue('otp', value, { shouldDirty: true, shouldValidate: true })}
      />

      <View style={styles.resendRow}>
        <Text style={[getTextStyle('mono-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          {countdown > 0 ? `Resend code in ${formatCountdown(countdown)}` : 'Need another code?'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: countdown > 0 || resend.isPending }}
          disabled={countdown > 0 || resend.isPending}
          style={styles.resendButton}
          onPress={() => void resendCode()}
        >
          <Text
            style={[
              getTextStyle('label-md', fontsLoaded),
              { color: countdown > 0 ? colors.onSurfaceVariant : colors.primary },
            ]}
          >
            Resend code
          </Text>
        </Pressable>
      </View>

      <Controller
        control={form.control}
        name="newPassword"
        render={({ field, fieldState }) => (
          <TextInputField
            label="New password"
            placeholder="At least 8 characters"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            errorMessage={fieldState.error?.message}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            editable={!resetPassword.isPending}
            testID="recovery-new-password"
          />
        )}
      />

      <Controller
        control={form.control}
        name="confirmPassword"
        render={({ field, fieldState }) => (
          <TextInputField
            label="Confirm new password"
            placeholder="Enter your new password again"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            errorMessage={fieldState.error?.message}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            editable={!resetPassword.isPending}
            testID="recovery-confirm-password"
          />
        )}
      />

      <View
        style={[
          styles.rulesCard,
          {
            backgroundColor: colors.surfaceContainerLow,
            borderColor: colors.outlineVariant,
            borderRadius: radii.md,
          },
        ]}
        accessibilityLiveRegion="polite"
      >
        <RuleRow met={hasMinLength} label="At least 8 characters" />
        <RuleRow met={hasNumber} label="Includes at least 1 number" />
        <RuleRow met={hasSpecial} label="Includes 1 special character or symbol" />
      </View>

      <Button
        label="Update password"
        fullWidth
        loading={resetPassword.isPending}
        disabled={!form.formState.isValid || resetPassword.isPending}
        onPress={() => void submitReset()}
        testID="reset-password-submit"
      />

      <Button
        label="Cancel and return to Sign In"
        variant="tertiary"
        fullWidth
        onPress={() => router.replace('/(auth)/sign-in')}
      />
    </AuthScreenShell>
  );
}

function RuleRow({ met, label }: { met: boolean; label: string }): React.JSX.Element {
  const { colors, fontsLoaded } = useTheme();
  return (
    <View style={styles.ruleRow}>
      <AppIcon
        name="check_circle"
        size={18}
        filled={met}
        color={met ? colors.secondary : colors.outlineVariant}
      />
      <Text
        style={[
          getTextStyle('body-sm', fontsLoaded),
          { color: met ? colors.onSurface : colors.onSurfaceVariant },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  keyBadge: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  emailPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  resendRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  resendButton: { minHeight: 44, justifyContent: 'center' },
  rulesCard: {
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
