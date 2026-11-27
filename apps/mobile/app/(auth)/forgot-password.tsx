import React from 'react';
import { PlaceholderShell } from '../../src/shared/components/PlaceholderShell';

export default function ForgotPasswordScreen(): React.JSX.Element {
  return (
    <PlaceholderShell
      screenId="SCR-AUTH-06"
      title="Reset Password"
      subtitle="Email OTP password recovery placeholder (TASK-012)."
      showBack
    />
  );
}
