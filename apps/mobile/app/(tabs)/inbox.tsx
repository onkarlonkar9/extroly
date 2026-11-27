import React from 'react';
import { PlaceholderShell } from '../../src/shared/components/PlaceholderShell';

export default function InboxTabScreen(): React.JSX.Element {
  return (
    <PlaceholderShell
      screenId="SCR-MSG-01"
      title="Inbox"
      subtitle="Unified Activity Group Chats and 1:1 Direct Messages shell."
      hasBottomTabs
      actions={[{ label: 'Open Sample Chat Thread', href: '/chat/sample-thread' }]}
    />
  );
}
