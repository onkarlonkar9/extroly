import React from 'react';
import { PlaceholderShell } from '../../src/shared/components/PlaceholderShell';

export default function OnboardingInterestsScreen(): React.JSX.Element {
  return (
    <PlaceholderShell
      screenId="SCR-ONB-02"
      title="Pick Interests (Step 2 of 4)"
      subtitle="Minimum 3 Pune interest selections placeholder (TASK-014)."
      showBack
      actions={[{ label: 'Continue to Neighborhood', href: '/(onboarding)/neighborhood' }]}
    />
  );
}
