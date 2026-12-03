import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LoginSchema } from '@extroly/contracts';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { z } from 'zod';
import { establishSession } from '../../src/features/auth/session';
import { AuthAlert, AuthScreenShell } from '../../src/features/auth/components/AuthScreenShell';
import { GoogleOAuthButton } from '../../src/features/auth/components/GoogleOAuthButton';
import { useLoginMutation } from '../../src/features/auth/hooks/useAuthMutations';
import { useAuthStore } from '../../src/features/auth/store/authStore';
import { isApiClientError } from '../../src/shared/api/types';
import { Button, TextInputField } from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const SignInSchema = LoginSchema.pick({ email: true, password: true });
type SignInFormInput = z.input<typeof SignInSchema>;
type SignInFormValues = z.output<typeof SignInSchema>;

export default function SignInScreen(): React.JSX.Element {
  const router = useRouter();
  const params = useLocalSearchParams<{ passwordReset?: string }>();
  const { colors, fontsLoaded } = useTheme();
  const login = useLoginMutation();
  const sessionExpiredNotice = useAuthStore((state) => state.sessionExpiredNotice);
  const dismissSessionExpiredNotice = useAuthStore((state) => state.dismissSessionExpiredNotice);
  const [errorMessage, setErrorMessage] = useState('');
  const [suspensionMessage, setSuspensionMessage] = useState('');
  const [rateLimitSeconds, setRateLimitSeconds] = useState(0);

  const form = useForm<SignInFormInput, unknown, SignInFormValues>({
    resolver: zodResolver(SignInSchema),
    mode: 'onChange',
    defaultValues: { email: '', password: '' },
  });

  useEffect(() => {
    if (rateLimitSeconds <= 0) return undefined;
    const timer = setTimeout(
      () => setRateLimitSeconds((seconds) => Math.max(0, seconds - 1)),
      1000,
    );
    return () => clearTimeout(timer);
  }, [rateLimitSeconds]);

  const submit = form.handleSubmit(async (values) => {
    setErrorMessage('');
    setSuspensionMessage('');
    try {
      const session = await login.mutateAsync(values);
      await establishSession(session);
      form.reset({ email: values.email, password: '' });
      dismissSessionExpiredNotice();
      router.replace(session.nextRoute);
    } catch (error) {
      if (isApiClientError(error) && error.code === 'EMAIL_UNVERIFIED') {
        router.push({
          pathname: '/(auth)/verify-otp',
          params: { email: values.email, purpose: 'VERIFY_EMAIL', cooldownSec: '0' },
        });
        return;
      }
      if (isApiClientError(error) && error.code === 'ACCOUNT_SUSPENDED') {
        setSuspensionMessage(
          error.message || 'Your account is suspended. Contact support for help.',
        );
        return;
      }
      if (isApiClientError(error) && error.code === 'ACCOUNT_BANNED') {
        setSuspensionMessage(
          error.message || 'This account is unavailable. Contact support if you need help.',
        );
        return;
      }
      if (
        isApiClientError(error) &&
        (error.code === 'RATE_LIMITED' || error.code === 'OTP_LOCKED')
      ) {
        setRateLimitSeconds(Math.max(1, error.retryAfterSec ?? 60));
        setErrorMessage('Too many sign-in attempts. Please wait before trying again.');
        return;
      }
      setErrorMessage(
        isApiClientError(error) &&
          (error.code === 'INVALID_CREDENTIALS' || error.code === 'WRONG_PASSWORD')
          ? 'Incorrect email or password.'
          : isApiClientError(error) && error.isNetworkError
            ? 'Internet required to sign in. Check your connection and try again.'
            : isApiClientError(error)
              ? error.message
              : 'We could not sign you in. Please try again.',
      );
    } finally {
      login.reset();
    }
  });

  const email = form.watch('email');
  const password = form.watch('password');
  const canSubmit =
    Boolean(email?.trim() && password) &&
    form.formState.isValid &&
    !login.isPending &&
    rateLimitSeconds === 0;

  return (
    <AuthScreenShell
      title="Welcome back"
      subtitle="Pick up where your next good plan starts."
      onBack={() => router.back()}
      illustration="hero_profile_sky"
      testID="sign-in"
    >
      {sessionExpiredNotice ? (
        <AuthAlert tone="info" message="Session expired — please sign in again." />
      ) : null}
      {params.passwordReset === 'success' ? (
        <AuthAlert
          tone="info"
          message="Your password was updated. Sign in with your new password."
        />
      ) : null}
      {suspensionMessage ? <AuthAlert message={suspensionMessage} /> : null}
      {errorMessage ? <AuthAlert message={errorMessage} /> : null}

      <Controller
        control={form.control}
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
            editable={!login.isPending}
            returnKeyType="next"
            testID="signin-email"
          />
        )}
      />
      <Controller
        control={form.control}
        name="password"
        render={({ field, fieldState }) => (
          <TextInputField
            label="Password"
            placeholder="Enter your password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            errorMessage={fieldState.error?.message}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            editable={!login.isPending}
            testID="signin-password"
          />
        )}
      />
      <View style={styles.forgotRow}>
        {rateLimitSeconds > 0 ? (
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Try again in {rateLimitSeconds}s
          </Text>
        ) : (
          <View />
        )}
        <Link
          href={{ pathname: '/(auth)/forgot-password', params: email ? { email } : {} }}
          asChild
        >
          <Pressable accessibilityRole="link" style={styles.linkHit}>
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
              Forgot password?
            </Text>
          </Pressable>
        </Link>
      </View>
      <Button
        label="Sign in"
        fullWidth
        loading={login.isPending}
        disabled={!canSubmit}
        onPress={() => void submit()}
        style={styles.submit}
        testID="signin-submit"
      />
      <GoogleOAuthButton
        mode="sign-in"
        disabled={login.isPending}
        onError={(message) => setErrorMessage(message)}
        testID="signin-google"
      />
      <View style={styles.signupRow}>
        <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          New to Extroly?{' '}
        </Text>
        <Link href="/(auth)/sign-up" asChild>
          <Pressable accessibilityRole="link" style={styles.linkHit}>
            <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.primary }]}>
              Create account
            </Text>
          </Pressable>
        </Link>
      </View>
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  forgotRow: {
    minHeight: 48,
    marginTop: -8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  linkHit: { minHeight: 48, justifyContent: 'center' },
  submit: { marginTop: 4 },
  signupRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
