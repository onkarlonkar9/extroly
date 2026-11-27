import React from 'react';
import { PlaceholderShell } from '../../src/shared/components/PlaceholderShell';

export default function SignInScreen(): React.JSX.Element {
  return (
    <PlaceholderShell
      screenId="SCR-AUTH-05"
      title="Sign In"
      subtitle="Email + Password Sign In placeholder (TASK-012)."
      showBack
      actions={[{ label: 'Forgot password?', href: '/(auth)/forgot-password' }]}
    />
  );
}
