export interface PersistedMessageView {
  id: string;
  kind: 'TEXT' | 'SYSTEM';
  systemEventType: string | null;
  body: string | null;
  createdAt: string;
  sender: { userId: string; displayName: string | null; avatarUrl: string | null } | null;
  isHiddenBlockedUser: boolean;
}

export interface MessagePersistedEvent {
  conversationId: string;
  clientMessageId: string;
  message: PersistedMessageView;
}

export interface MessageBroadcastRecipient {
  [key: string]: unknown;
  userId: string;
  isHiddenBlockedUser: boolean;
}
