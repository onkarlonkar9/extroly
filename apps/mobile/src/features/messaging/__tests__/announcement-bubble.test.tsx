import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../../shared/theme';
import { MessageBubble } from '../components/MessageBubble';

function TestHost({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 44, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider fontsLoaded>{children}</ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('MessageBubble announcements', () => {
  it('renders host announcement messages with Announcement badge and body', async () => {
    await render(
      <TestHost>
        <MessageBubble
          currentUserId="user-2"
          isGroup
          message={{
            id: 'msg-ann-1',
            conversationId: 'conv-1',
            kind: 'ANNOUNCEMENT',
            systemEventType: null,
            body: 'Meet near the Court 3 gate 10 mins early!',
            createdAt: '2026-12-20T13:00:00.000Z',
            sender: { userId: 'user-1', displayName: 'Rohan', avatarUrl: null },
            isHiddenBlockedUser: false,
          }}
        />
      </TestHost>,
    );

    expect(screen.getByTestId('announcement-message-msg-ann-1')).toBeTruthy();
    expect(screen.getByText('Announcement · Rohan')).toBeTruthy();
    expect(screen.getByText('Meet near the Court 3 gate 10 mins early!')).toBeTruthy();
  });
});
