import React from 'react';
import { PlaceholderShell } from '../../src/shared/components/PlaceholderShell';

export default function VerifyOtpScreen(): React.JSX.Element {
  return (
    <PlaceholderShell
      screenId="SCR-AUTH-04"
      title="Verify Email OTP"
      subtitle="6-digit OTP verification placeholder (TASK-012)."
      showBack
    />
  );
}
