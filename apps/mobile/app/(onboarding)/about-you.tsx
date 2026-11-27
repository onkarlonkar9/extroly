import React from 'react';
import { PlaceholderShell } from '../../src/shared/components/PlaceholderShell';

export default function OnboardingAboutYouScreen(): React.JSX.Element {
  return (
    <PlaceholderShell
      screenId="SCR-ONB-01"
      title="About You (Step 1 of 4)"
      subtitle="Display name, photo, and Pune bio prompt chips placeholder (TASK-014)."
      actions={[{ label: 'Continue to Interests', href: '/(onboarding)/interests' }]}
    />
  );
}
