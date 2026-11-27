import React from 'react';
import { PlaceholderShell } from '../../src/shared/components/PlaceholderShell';

export default function WelcomeScreen(): React.JSX.Element {
  return (
    <PlaceholderShell
      screenId="SCR-AUTH-02"
      title="EXTROLY — Create your own circle"
      subtitle="Welcome carousel and onboarding entry placeholder (TASK-012)."
      actions={[
        { label: 'Get started (Sign Up)', href: '/(auth)/sign-up' },
        { label: 'Sign in', href: '/(auth)/sign-in' },
      ]}
    />
  );
}
