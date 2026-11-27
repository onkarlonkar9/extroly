import React from 'react';
import { PlaceholderShell } from '../../src/shared/components/PlaceholderShell';

export default function SignUpScreen(): React.JSX.Element {
  return (
    <PlaceholderShell
      screenId="SCR-AUTH-03"
      title="Create Account"
      subtitle="18+ age-gated Email Sign Up placeholder (TASK-012)."
      showBack
      actions={[{ label: 'Verify Email OTP', href: '/(auth)/verify-otp' }]}
    />
  );
}
