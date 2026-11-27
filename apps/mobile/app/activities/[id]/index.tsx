import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { PlaceholderShell } from '../../../src/shared/components/PlaceholderShell';

export default function ActivityDetailScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id?: string }>();

  return (
    <PlaceholderShell
      screenId="SCR-ACT-01"
      title={`Activity Detail (${id ?? 'plan'})`}
      subtitle="Focused detail screen pushed above the tab bar (bottom bar hidden)."
      showBack
      actions={[{ label: 'Report Plan / Safety', href: '/safety' }]}
    />
  );
}
