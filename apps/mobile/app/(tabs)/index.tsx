import React from 'react';
import { PlaceholderShell } from '../../src/shared/components/PlaceholderShell';

export default function HomeTabScreen(): React.JSX.Element {
  return (
    <PlaceholderShell
      screenId="SCR-HOME-01"
      title="Home — Pune"
      subtitle="Home feed shell. Tap below to inspect pushed child screens hiding the tab bar."
      hasBottomTabs
      actions={[
        { label: 'Open Sample Activity Detail', href: '/activities/sample-pune-walk' },
        { label: 'Browse Pune Communities', href: '/communities' },
      ]}
    />
  );
}
