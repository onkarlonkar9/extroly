import React from 'react';
import { PlaceholderShell } from '../../src/shared/components/PlaceholderShell';

export default function SettingsScreen(): React.JSX.Element {
  return (
    <PlaceholderShell
      screenId="SCR-SET-01"
      title="Settings"
      subtitle="Account preferences, privacy controls, and DPDP erasure entry placeholder."
      showBack
    />
  );
}
