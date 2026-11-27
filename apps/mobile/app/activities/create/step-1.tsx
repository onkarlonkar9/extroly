import React from 'react';
import { PlaceholderShell } from '../../../src/shared/components/PlaceholderShell';

export default function CreateActivityStepOneScreen(): React.JSX.Element {
  return (
    <PlaceholderShell
      screenId="SCR-CRT-01"
      title="Create Plan — Step 1 of 3"
      subtitle="Modal activity creation wizard launched by intercepting Tab 3 (+)."
      showBack
    />
  );
}
