import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ForgotPasswordSchema, OtpCodeSchema, PasswordSchema } from '@extroly/contracts';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { z } from 'zod';
import { AuthAlert, AuthScreenShell } from '../../src/features/auth/components/AuthScreenShell';
import { OtpInputRow } from '../../src/features/auth/components/OtpInputRow';
import { formatCountdown } from '../../src/features/auth/components/authFormatters';
import {
  useForgotPasswordMutation,
  useResendOtpMutation,
  useResetPasswordMutation,
} from '../../src/features/auth/hooks/useAuthMutations';
import { isApiClientError } from '../../src/shared/api/types';
import { AppIcon, Button, TextInputField } from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const ResetFormSchema = z
  .object({
    otp: OtpCodeSchema,
    newPassword: PasswordSchema,
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });
type EmailFormInput = z.input<typeof ForgotPasswordSchema>;
type EmailFormValues = z.output<typeof ForgotPasswordSchema>;
type ResetFormInput = z.input<typeof ResetFormSchema>;
type ResetFormValues = z.output<typeof ResetFormSchema>;

export default function ForgotPasswordScreen(): React.JSX.Element {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const initialEmail = Array.isArray(params.email) ? (params.email[0] ?? '') : (params.email ?? '');
  const { colors, fontsLoaded, radii } = useTheme();
  const requestCode = useForgotPasswordMutation();
  const resetPassword = useResetPasswordMutation();
  const resend = useResendOtpMutation();
  const [step, setStep] = useState<'email' | 'reset' | 'success'>('email');
  const [email, setEmail] = useState(initialEmail);
  const [countdown, setCountdown] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');

  const emailForm = useForm<EmailFormInput, unknown, EmailFormValues>({
    resolver: zodResolver(ForgotPasswordSchema),
    mode: 'onChange',
    defaultValues: { email: initialEmail },
  });
  const resetForm = useForm<ResetFormInput, unknown, ResetFormValues>({
    resolver: zodResolver(ResetFormSchema),
    mode: 'onChange',
    defaultValues: { otp: '', newPassword: '', confirmPassword: '' },
  });

  useEffect(() => {
    if (countdown <= 0) return undefined;
    const timer = setTimeout(() => setCountdown((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const sendCode = emailForm.handleSubmit(async (values) => {
    setErrorMessage('');
    try {
      const result = await requestCode.mutateAsync(values.email);
      setEmail(values.email);
      setCountdown(result.cooldownSec);
      router.push({
        pathname: '/(auth)/reset-password',
        params: { email: values.email, cooldownSec: String(result.cooldownSec) },
      } as unknown as Href);
    } catch (error) {
      setErrorMessage(
        isApiClientError(error) && error.isNetworkError
          ? 'Internet required to send a recovery code. Your email is still here.'
          : isApiClientError(error)
            ? error.message
            : 'We could not send a code. Please try again.',
      );
    }
  });

  const savePassword = resetForm.handleSubmit(async (values) => {
    setErrorMessage('');
    try {
      await resetPassword.mutateAsync({ email, otp: values.otp, newPassword: values.newPassword });
      resetForm.reset();
      setStep('success');
    } catch (error) {
      if (isApiClientError(error)) {
        if (error.code === 'OTP_EXPIRED')
          setErrorMessage('This recovery code expired. Request a new one.');
        else if (error.code === 'OTP_INVALID')
          setErrorMessage('That code is incorrect. Check it and try again.');
        else if (error.code === 'COOLDOWN_ACTIVE' || error.code === 'RATE_LIMITED') {
          setCountdown(Math.max(1, error.retryAfterSec ?? 60));
          setErrorMessage(error.message);
        } else
          setErrorMessage(
            error.isNetworkError
              ? 'Internet required to update your password. Your details are still here.'
              : error.message,
          );
      } else setErrorMessage('We could not update your password. Please try again.');
    } finally {
      resetPassword.reset();
    }
  });

  const resendCode = async () => {
    if (countdown > 0 || resend.isPending) return;
    setErrorMessage('');
    try {
      const result = await resend.mutateAsync({ email, purpose: 'RESET_PASSWORD' });
      setCountdown(result.cooldownSec);
    } catch (error) {
      if (isApiClientError(error)) {
        if (error.code === 'COOLDOWN_ACTIVE' || error.code === 'RATE_LIMITED')
          setCountdown(Math.max(1, error.retryAfterSec ?? 60));
        setErrorMessage(
          error.isNetworkError ? 'Internet required to resend your recovery code.' : error.message,
        );
      } else setErrorMessage('We could not resend the code. Please try again.');
    }
  };

  const newPassword = resetForm.watch('newPassword');
  const hasMinimumLength = (newPassword?.length ?? 0) >= 8;
  const hasLetterAndNumber =
    /[A-Za-z]/.test(newPassword ?? '') && /[\d\W_]/.test(newPassword ?? '');

  if (step === 'success') {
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
            styles.successIcon,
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
        />
      </AuthScreenShell>
    );
  }

  return (
    <AuthScreenShell
      title={step === 'email' ? 'Reset password' : 'Check your email'}
      subtitle={
        step === 'email'
          ? 'We’ll send a code if an account matches your email.'
          : `If an account matches ${email}, we sent a recovery code. Enter it below.`
      }
      onBack={() => (step === 'reset' ? setStep('email') : router.back())}
      illustration="hero_communities"
      testID="forgot-password"
    >
      {errorMessage ? <AuthAlert message={errorMessage} /> : null}
      {step === 'email' ? (
        <>
          <Controller
            control={emailForm.control}
            name="email"
            render={({ field, fieldState }) => (
              <TextInputField
                label="Email address"
                placeholder="you@example.com"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                errorMessage={fieldState.error?.message}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                editable={!requestCode.isPending}
                returnKeyType="send"
                onSubmitEditing={() => void sendCode()}
                testID="recovery-email"
              />
            )}
          />
          <Button
            label="Send recovery code"
            fullWidth
            loading={requestCode.isPending}
            disabled={!emailForm.formState.isValid || requestCode.isPending}
            onPress={() => void sendCode()}
          />
          <Button
            label="Back to sign in"
            variant="tertiary"
            fullWidth
            onPress={() => router.back()}
          />
        </>
      ) : (
        <>
          <OtpInputRow
            value={resetForm.watch('otp')}
            label="6-digit recovery code"
            testID="recovery-otp"
            error={Boolean(errorMessage)}
            onChange={(value) =>
              resetForm.setValue('otp', value, { shouldDirty: true, shouldValidate: true })
            }
          />
          <View style={styles.resendRow}>
            <Text
              style={[getTextStyle('mono-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              {countdown > 0
                ? `Resend code in ${formatCountdown(countdown)}`
                : 'Need another code?'}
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
            control={resetForm.control}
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
          <View style={styles.requirements} accessibilityLiveRegion="polite">
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
              Password requirements
            </Text>
            <Text
              style={[
                getTextStyle('body-sm', fontsLoaded),
                { color: hasMinimumLength ? colors.success : colors.onSurfaceVariant },
              ]}
            >
              {hasMinimumLength ? '✓' : '○'} At least 8 characters
            </Text>
            <Text
              style={[
                getTextStyle('body-sm', fontsLoaded),
                { color: hasLetterAndNumber ? colors.success : colors.onSurfaceVariant },
              ]}
            >
              {hasLetterAndNumber ? '✓' : '○'} A letter and a number or symbol
            </Text>
          </View>
          <Controller
            control={resetForm.control}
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
          <Button
            label="Update password"
            fullWidth
            loading={resetPassword.isPending}
            disabled={!resetForm.formState.isValid || resetPassword.isPending}
            onPress={() => void savePassword()}
          />
        </>
      )}
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  successIcon: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  resendRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  resendButton: { minHeight: 48, justifyContent: 'center' },
  requirements: { padding: 12, borderRadius: 14, gap: 6 },
});
