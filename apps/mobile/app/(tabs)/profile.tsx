import React from 'react';
import { PlaceholderShell } from '../../src/shared/components/PlaceholderShell';

export default function ProfileTabScreen(): React.JSX.Element {
  return (
    <PlaceholderShell
      screenId="SCR-PRO-01"
      title="Profile"
      subtitle="Member profile, My Activities, Communities, Safety Centre, and Settings hub."
      hasBottomTabs
      actions={[
        { label: 'Safety Centre', href: '/safety' },
        { label: 'Settings', href: '/settings' },
      ]}
    />
  );
}
