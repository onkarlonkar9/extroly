import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { PlaceholderShell } from '../../src/shared/components/PlaceholderShell';

export default function ChatThreadScreen(): React.JSX.Element {
  const { threadId } = useLocalSearchParams<{ threadId?: string }>();

  return (
    <PlaceholderShell
      screenId="SCR-MSG-02"
      title={`Chat Thread (${threadId ?? 'room'})`}
      subtitle="Full-screen Activity Group or 1:1 Direct chat placeholder (tab bar hidden)."
      showBack
    />
  );
}
