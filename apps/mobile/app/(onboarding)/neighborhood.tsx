import React from 'react';
import { PlaceholderShell } from '../../src/shared/components/PlaceholderShell';

export default function OnboardingNeighborhoodScreen(): React.JSX.Element {
  return (
    <PlaceholderShell
      screenId="SCR-ONB-03"
      title="Pune Neighborhood (Step 3 of 4)"
      subtitle="Foreground-only location pre-prompt and locality selector placeholder (TASK-014)."
      showBack
      actions={[{ label: 'Continue to Preview', href: '/(onboarding)/preview' }]}
    />
  );
}
