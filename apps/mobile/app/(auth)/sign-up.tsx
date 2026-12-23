import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ageIsAtLeast18InIst,
  AuthRegisterSchema,
  type AuthRegisterInput,
} from '@extroly/contracts';
import { Link, useRouter } from 'expo-router';
import { isApiClientError } from '../../src/shared/api/types';
import { Button, PickerField, TextInputField } from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import { AuthAlert, AuthScreenShell } from '../../src/features/auth/components/AuthScreenShell';
import { ConsentSummaryModal } from '../../src/features/auth/components/ConsentSummaryModal';
import { DatePickerSheet } from '../../src/features/auth/components/DatePickerSheet';
import { GoogleOAuthButton } from '../../src/features/auth/components/GoogleOAuthButton';
import { LegalSheet, type LegalDocument } from '../../src/features/auth/components/LegalSheet';
import {
  useNeighborhoodsQuery,
  useRegisterMutation,
} from '../../src/features/auth/hooks/useAuthMutations';

function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDisplayDate(isoDate: string): string {
  const [year = 1970, month = 1, day = 1] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month - 1, day));
}

function initialAdultDate(): Date {
  const today = new Date();
  return new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
}

export default function SignUpScreen(): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded, radii } = useTheme();
  const neighborhoods = useNeighborhoodsQuery();
  const register = useRegisterMutation();
  const [dob, setDob] = useState<string | null>(null);
  const [showDobPicker, setShowDobPicker] = useState(false);
  const [showNeighborhoodPicker, setShowNeighborhoodPicker] = useState(false);
  const [legalDocument, setLegalDocument] = useState<LegalDocument | null>(null);
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [guidelinesChecked, setGuidelinesChecked] = useState(false);
  const [weeklyDigestOptIn, setWeeklyDigestOptIn] = useState(false);

  const form = useForm<AuthRegisterInput>({
    resolver: zodResolver(AuthRegisterSchema),
    mode: 'onChange',
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      dob: '',
      neighborhoodId: '',
      // The checkbox UI starts clear; submit remains disabled until the user checks it.
      acceptedTerms: true,
    },
  });

  const goUnder18 = () => {
    register.reset();
    form.reset();
    setDob(null);
    setConsentChecked(false);
    setGuidelinesChecked(false);
    setWeeklyDigestOptIn(false);
    setSubmitError('');
    router.replace('/(auth)/under-18');
  };

  const submit = form.handleSubmit(async (values) => {
    if (!consentChecked || !guidelinesChecked) {
      setSubmitError(
        'Please accept the Terms of Service, Privacy Policy, and Community Safety Guidelines.',
      );
      setShowConsentModal(true);
      return;
    }
    setSubmitError('');
    try {
      const result = await register.mutateAsync({
        ...values,
        safetyGuidelinesAccepted: true,
        weeklyDigestOptIn,
      });
      const email = values.email;
      form.reset();
      setDob(null);
      setConsentChecked(false);
      setGuidelinesChecked(false);
      setWeeklyDigestOptIn(false);
      register.reset();
      router.push({
        pathname: '/(auth)/verify-otp',
        params: {
          email,
          emailMasked: result.emailMasked,
          purpose: 'VERIFY_EMAIL',
          cooldownSec: String(result.resendCooldownSec),
        },
      });
    } catch (error) {
      if (isApiClientError(error) && error.code === 'AGE_UNDER_18') {
        goUnder18();
        return;
      }
      if (isApiClientError(error) && error.code === 'EMAIL_EXISTS') {
        form.setValue('password', '', { shouldValidate: true });
        setSubmitError('This email is already registered. Sign in instead?');
        return;
      }
      setSubmitError(
        isApiClientError(error) && error.isNetworkError
          ? 'Internet required to create an account. Check your connection and try again.'
          : isApiClientError(error)
            ? error.message
            : 'We could not create your account. Please try again.',
      );
    } finally {
      register.reset();
    }
  });

  const handleDobSelect = (date: Date) => {
    setShowDobPicker(false);
    const isoDate = formatIsoDate(date);
    if (!ageIsAtLeast18InIst(isoDate, new Date())) {
      goUnder18();
      return;
    }
    setDob(isoDate);
    form.setValue('dob', isoDate, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
  };

  const prepareGoogleSignUp = (): boolean => {
    if (!dob) {
      setSubmitError('Select your date of birth before continuing with Google.');
      setShowDobPicker(true);
      return false;
    }
    if (!ageIsAtLeast18InIst(dob, new Date())) {
      goUnder18();
      return false;
    }
    if (!consentChecked || !guidelinesChecked) {
      setSubmitError(
        'Please accept the Terms of Service, Privacy Policy, and Community Safety Guidelines.',
      );
      setShowConsentModal(true);
      return false;
    }
    setSubmitError('');
    return true;
  };

  return (
    <>
      <AuthScreenShell
        title="Create account"
        subtitle="Join Pune's local circles"
        onBack={() => router.back()}
        illustration="hero_communities"
        testID="sign-up"
      >
        {submitError ? (
          <View style={styles.errorGroup}>
            <AuthAlert message={submitError} />
            {submitError.includes('Sign in instead') ? (
              <Button
                label="Sign in instead"
                variant="tertiary"
                onPress={() => router.replace('/(auth)/sign-in')}
              />
            ) : null}
          </View>
        ) : null}

        <Controller
          control={form.control}
          name="fullName"
          render={({ field, fieldState }) => (
            <TextInputField
              label="Full name"
              placeholder="Your name"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              errorMessage={fieldState.error?.message}
              autoCapitalize="words"
              autoCorrect={false}
              autoComplete="name"
              editable={!register.isPending}
              returnKeyType="next"
              testID="signup-full-name"
            />
          )}
        />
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
              editable={!register.isPending}
              returnKeyType="next"
              testID="signup-email"
            />
          )}
        />
        <Controller
          control={form.control}
          name="dob"
          render={({ fieldState }) => (
            <View style={styles.pickerGroup}>
              <PickerField
                label="Date of birth"
                value={dob ? formatDisplayDate(dob) : null}
                placeholder="Select your date of birth"
                iconName="event"
                onPress={() => setShowDobPicker(true)}
                accessibilityHint="Used only to verify that you are at least 18 years old. It is never shown publicly."
                errorMessage={fieldState.error?.message}
                disabled={register.isPending}
                testID="signup-dob"
              />
              <Text
                accessibilityHint="Explains why your birth date is requested"
                style={[getTextStyle('label-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                Used only to verify 18+ eligibility — never shown publicly.
              </Text>
            </View>
          )}
        />
        <Controller
          control={form.control}
          name="neighborhoodId"
          render={({ field, fieldState }) => {
            const selected = neighborhoods.data?.find((item) => item.id === field.value);
            return (
              <View style={styles.pickerGroup}>
                <PickerField
                  label="Home Pune neighborhood"
                  value={selected ? `${selected.name} · ${selected.zone}` : null}
                  placeholder={
                    neighborhoods.isLoading ? 'Loading neighborhoods…' : 'Choose a neighborhood'
                  }
                  iconName="location_on"
                  onPress={() => setShowNeighborhoodPicker(true)}
                  errorMessage={fieldState.error?.message}
                  disabled={
                    register.isPending || neighborhoods.isLoading || !neighborhoods.data?.length
                  }
                  testID="signup-neighborhood"
                />
                {neighborhoods.isError ? (
                  <View style={styles.retryRow}>
                    <Text
                      style={[
                        getTextStyle('body-sm', fontsLoaded),
                        { color: colors.onSurfaceVariant, flex: 1 },
                      ]}
                    >
                      Neighborhoods are unavailable right now.
                    </Text>
                    <Button
                      label="Retry"
                      variant="tertiary"
                      compact
                      onPress={() => void neighborhoods.refetch()}
                    />
                  </View>
                ) : null}
              </View>
            );
          }}
        />
        <Controller
          control={form.control}
          name="password"
          render={({ field, fieldState }) => (
            <TextInputField
              label="Password"
              placeholder="At least 8 characters"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              errorMessage={fieldState.error?.message}
              helperText="Use at least 8 characters, with a letter and a number or symbol."
              accessibilityHint="At least 8 characters, including a letter and a number or symbol."
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="new-password"
              textContentType="newPassword"
              editable={!register.isPending}
              testID="signup-password"
            />
          )}
        />

        <View style={styles.consentSection}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: consentChecked, disabled: register.isPending }}
            accessibilityLabel="Accept Terms of Service and Privacy Policy"
            onPress={() => {
              setConsentChecked((checked) => !checked);
              setSubmitError('');
            }}
            disabled={register.isPending}
            style={styles.consentRow}
            testID="signup-consent-checkbox"
          >
            <View
              style={[
                styles.checkbox,
                {
                  borderColor: consentChecked ? colors.primary : colors.outline,
                  backgroundColor: consentChecked ? colors.primary : colors.surfaceContainerLowest,
                  borderRadius: radii.sm,
                },
              ]}
            >
              {consentChecked ? (
                <Text style={[styles.checkMark, { color: colors.onPrimary }]}>✓</Text>
              ) : null}
            </View>
            <Text
              style={[
                getTextStyle('body-sm', fontsLoaded),
                { color: colors.onSurfaceVariant, flex: 1 },
              ]}
            >
              I agree to the Terms of Service and Privacy Policy. *
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: guidelinesChecked, disabled: register.isPending }}
            accessibilityLabel="Accept Community Safety Guidelines"
            onPress={() => {
              setGuidelinesChecked((checked) => !checked);
              setSubmitError('');
            }}
            disabled={register.isPending}
            style={styles.consentRow}
            testID="signup-guidelines-checkbox"
          >
            <View
              style={[
                styles.checkbox,
                {
                  borderColor: guidelinesChecked ? colors.primary : colors.outline,
                  backgroundColor: guidelinesChecked
                    ? colors.primary
                    : colors.surfaceContainerLowest,
                  borderRadius: radii.sm,
                },
              ]}
            >
              {guidelinesChecked ? (
                <Text style={[styles.checkMark, { color: colors.onPrimary }]}>✓</Text>
              ) : null}
            </View>
            <Text
              style={[
                getTextStyle('body-sm', fontsLoaded),
                { color: colors.onSurfaceVariant, flex: 1 },
              ]}
            >
              I agree to follow Extroly’s Community Safety Guidelines. *
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: weeklyDigestOptIn, disabled: register.isPending }}
            accessibilityLabel="Weekly neighborhood plan highlights opt in"
            onPress={() => setWeeklyDigestOptIn((checked) => !checked)}
            disabled={register.isPending}
            style={styles.consentRow}
            testID="signup-digest-checkbox"
          >
            <View
              style={[
                styles.checkbox,
                {
                  borderColor: weeklyDigestOptIn ? colors.primary : colors.outline,
                  backgroundColor: weeklyDigestOptIn
                    ? colors.primary
                    : colors.surfaceContainerLowest,
                  borderRadius: radii.sm,
                },
              ]}
            >
              {weeklyDigestOptIn ? (
                <Text style={[styles.checkMark, { color: colors.onPrimary }]}>✓</Text>
              ) : null}
            </View>
            <Text
              style={[
                getTextStyle('body-sm', fontsLoaded),
                { color: colors.onSurfaceVariant, flex: 1 },
              ]}
            >
              Send me weekly neighborhood plan highlights (optional).
            </Text>
          </Pressable>

          <View style={styles.legalLinks}>
            <Pressable
              accessibilityRole="button"
              style={styles.legalLink}
              onPress={() => setShowConsentModal(true)}
            >
              <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
                Review consent summary
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="link"
              style={styles.legalLink}
              onPress={() => setLegalDocument('terms')}
            >
              <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
                Terms of Service
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="link"
              style={styles.legalLink}
              onPress={() => setLegalDocument('privacy')}
            >
              <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
                Privacy Policy
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="link"
              style={styles.legalLink}
              onPress={() => setLegalDocument('guidelines')}
            >
              <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
                Community Guidelines
              </Text>
            </Pressable>
          </View>
        </View>

        <Button
          label="Create account"
          fullWidth
          loading={register.isPending}
          disabled={register.isPending}
          accessibilityHint="Create your Extroly account and send an email verification code"
          onPress={() => void submit()}
          style={styles.submit}
          testID="signup-submit"
        />
        <GoogleOAuthButton
          mode="sign-up"
          signupDetails={{
            dob,
            acceptedTerms: consentChecked,
            safetyGuidelinesAccepted: guidelinesChecked,
            weeklyDigestOptIn,
          }}
          onBeforeSignUp={prepareGoogleSignUp}
          disabled={register.isPending}
          testID="signup-google"
        />
        <View style={styles.signInRow}>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Already have an account?{' '}
          </Text>
          <Link href="/(auth)/sign-in" asChild>
            <Pressable accessibilityRole="link">
              <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.primary }]}>
                Sign in
              </Text>
            </Pressable>
          </Link>
        </View>
      </AuthScreenShell>

      <DatePickerSheet
        visible={showDobPicker}
        initialDate={dob ? new Date(`${dob}T12:00:00`) : initialAdultDate()}
        onCancel={() => setShowDobPicker(false)}
        onSelect={handleDobSelect}
      />
      <Modal
        visible={showNeighborhoodPicker}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setShowNeighborhoodPicker(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close neighborhood picker"
            onPress={() => setShowNeighborhoodPicker(false)}
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrimModal }]}
          />
          <View
            accessibilityViewIsModal
            style={[
              styles.neighborhoodSheet,
              {
                backgroundColor: colors.surfaceContainerLowest,
                borderTopLeftRadius: radii['2xl'],
                borderTopRightRadius: radii['2xl'],
              },
            ]}
          >
            <Text
              accessibilityRole="header"
              style={[getTextStyle('headline-md', fontsLoaded), { color: colors.onSurface }]}
            >
              Choose your neighborhood
            </Text>
            <ScrollView keyboardShouldPersistTaps="handled">
              {neighborhoods.data?.map((neighborhood) => (
                <Pressable
                  key={neighborhood.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${neighborhood.name}, ${neighborhood.zone}`}
                  onPress={() => {
                    form.setValue('neighborhoodId', neighborhood.id, {
                      shouldDirty: true,
                      shouldTouch: true,
                      shouldValidate: true,
                    });
                    setShowNeighborhoodPicker(false);
                  }}
                  style={[styles.neighborhoodRow, { borderBottomColor: colors.outlineVariant }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}
                    >
                      {neighborhood.name}
                    </Text>
                    <Text
                      style={[
                        getTextStyle('body-sm', fontsLoaded),
                        { color: colors.onSurfaceVariant },
                      ]}
                    >
                      {neighborhood.zone}
                    </Text>
                  </View>
                  {neighborhood.id === form.getValues('neighborhoodId') ? (
                    <Text style={{ color: colors.primary }}>✓</Text>
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
            <Button
              label="Done"
              variant="secondary"
              fullWidth
              onPress={() => setShowNeighborhoodPicker(false)}
            />
          </View>
        </View>
      </Modal>
      <ConsentSummaryModal
        visible={showConsentModal}
        termsAccepted={consentChecked}
        guidelinesAccepted={guidelinesChecked}
        weeklyDigestOptIn={weeklyDigestOptIn}
        onToggleTerms={() => setConsentChecked((prev) => !prev)}
        onToggleGuidelines={() => setGuidelinesChecked((prev) => !prev)}
        onToggleDigest={() => setWeeklyDigestOptIn((prev) => !prev)}
        onOpenDocument={(doc) => {
          setShowConsentModal(false);
          setLegalDocument(doc);
        }}
        onAcceptAllAndContinue={() => {
          setConsentChecked(true);
          setGuidelinesChecked(true);
          setSubmitError('');
          setShowConsentModal(false);
        }}
        onDecline={() => setShowConsentModal(false)}
      />
      <LegalSheet document={legalDocument} onClose={() => setLegalDocument(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  errorGroup: { gap: 4 },
  pickerGroup: { gap: 6 },
  retryRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  consentSection: { gap: 8 },
  consentRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: { fontSize: 15, fontWeight: '700' },
  legalLinks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
  legalLink: { minHeight: 48, justifyContent: 'center' },
  submit: { marginTop: 8 },
  signInRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end' },
  neighborhoodSheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '80%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 14,
  },
  neighborhoodRow: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
});
