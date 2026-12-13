/**
 * React Hook for WebSocket Real-Time Messaging
 * 
 * Provides convenient React hooks for:
 * - WebSocket connection management
 * - Joining/leaving conversations
 * - Sending messages
 * - Receiving real-time events
 * - Typing indicators
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import websocketService, {
  type MessageEvent,
  type TypingEvent,
  type ReadEvent,
  type SystemEvent,
  type MessageAck,
  type ErrorEvent,
} from '../services/websocket.service';

/**
 * Hook to manage WebSocket connection with auth token
 * Automatically connects/disconnects based on auth state
 */
export function useWebSocketConnection(authToken: string | null): {
  isConnected: boolean;
} {
  const [isConnected, setIsConnected] = useState(false);
  const appState = useRef<string>(AppState.currentState ?? 'active');

  useEffect(() => {
    if (!authToken) {
      websocketService.disconnect();
      setIsConnected(false);
      return;
    }

    // Connect when authenticated
    websocketService.connect(authToken);

    // Listen for connection changes
    const unsubscribe = websocketService.onConnectionChange(setIsConnected);

    // Handle app state changes (foreground/background)
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        // App came to foreground - reconnect if disconnected
        if (!websocketService.isConnected() && authToken) {
          console.log('[useWebSocket] App foregrounded - reconnecting');
          websocketService.connect(authToken);
        }
      }
      appState.current = nextAppState;
    });

    return () => {
      unsubscribe();
      subscription.remove();
    };
  }, [authToken]);

  return { isConnected };
}

/**
 * Hook to manage conversation room membership
 * Automatically joins conversation and cleans up on unmount
 */
export function useConversationRoom(conversationId: string | null): {
  isConnected: boolean;
} {
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!conversationId) return;

    // Join conversation room
    websocketService.joinConversation(conversationId);

    // Listen for connection status
    const unsubscribe = websocketService.onConnectionChange(setIsConnected);

    return () => {
      // Leave conversation room on unmount
      websocketService.leaveConversation(conversationId);
      unsubscribe();
    };
  }, [conversationId]);

  return { isConnected };
}

/**
 * Hook to listen for new messages in real-time
 */
export function useMessageListener(
  conversationId: string | null,
  onMessage: (message: MessageEvent) => void,
): void {
  useEffect(() => {
    const unsubscribe = websocketService.onMessage((message) => {
      // Only handle messages for this conversation
      if (message.conversationId === conversationId) {
        onMessage(message);
      }
    });

    return unsubscribe;
  }, [conversationId, onMessage]);
}

/**
 * Hook to send messages via WebSocket
 */
export function useSendMessage(): {
  sendMessage: (conversationId: string, body: string, clientMessageId: string) => void;
  onAck: (callback: (ack: MessageAck) => void) => () => void;
  onError: (callback: (error: ErrorEvent) => void) => () => void;
} {
  const sendMessage = useCallback(
    (conversationId: string, body: string, clientMessageId: string) => {
      websocketService.sendMessage(conversationId, body, clientMessageId);
    },
    [],
  );

  const onAck = useCallback((callback: (ack: MessageAck) => void) => {
    return websocketService.onMessageAck(callback);
  }, []);

  const onError = useCallback((callback: (error: ErrorEvent) => void) => {
    return websocketService.onMessageError(callback);
  }, []);

  return { sendMessage, onAck, onError };
}

/**
 * Hook for typing indicators
 */
export function useTypingIndicators(
  conversationId: string | null,
  currentUserId: string | null,
): {
  typingUsers: Map<string, { displayName: string; timestamp: number }>;
  startTyping: () => void;
  stopTyping: () => void;
} {
  const [typingUsers, setTypingUsers] = useState<
    Map<string, { displayName: string; timestamp: number }>
  >(new Map());
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Listen for typing events
  useEffect(() => {
    const unsubscribeStart = websocketService.onTypingStart((event: TypingEvent) => {
      if (event.conversationId === conversationId && event.userId !== currentUserId) {
        setTypingUsers((prev) => {
          const next = new Map(prev);
          next.set(event.userId, { displayName: event.displayName, timestamp: Date.now() });
          return next;
        });
      }
    });

    const unsubscribeStop = websocketService.onTypingStop((event: TypingEvent) => {
      if (event.conversationId === conversationId) {
        setTypingUsers((prev) => {
          const next = new Map(prev);
          next.delete(event.userId);
          return next;
        });
      }
    });

    // Auto-cleanup typing indicators after 5 seconds
    const cleanupInterval = setInterval(() => {
      const now = Date.now();
      setTypingUsers((prev) => {
        const next = new Map(prev);
        let changed = false;
        for (const [userId, data] of next.entries()) {
          if (now - data.timestamp > 5000) {
            next.delete(userId);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);

    return () => {
      unsubscribeStart();
      unsubscribeStop();
      clearInterval(cleanupInterval);
    };
  }, [conversationId, currentUserId]);

  const startTyping = useCallback(() => {
    if (!conversationId) return;

    websocketService.startTyping(conversationId);

    // Auto-stop after 3 seconds
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      websocketService.stopTyping(conversationId);
    }, 3000);
  }, [conversationId]);

  const stopTyping = useCallback(() => {
    if (!conversationId) return;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    websocketService.stopTyping(conversationId);
  }, [conversationId]);

  return { typingUsers, startTyping, stopTyping };
}

/**
 * Hook to listen for system events (activity updates, etc)
 */
export function useSystemEventListener(
  conversationId: string | null,
  onSystemEvent: (event: SystemEvent) => void,
): void {
  useEffect(() => {
    const unsubscribe = websocketService.onSystemEvent((event) => {
      if (event.conversationId === conversationId) {
        onSystemEvent(event);
      }
    });

    return unsubscribe;
  }, [conversationId, onSystemEvent]);
}

/**
 * Hook to mark conversation as read
 */
export function useMarkAsRead(): {
  markAsRead: (conversationId: string, lastReadMessageId: string) => void;
} {
  const markAsRead = useCallback((conversationId: string, lastReadMessageId: string) => {
    websocketService.markAsRead(conversationId, lastReadMessageId);
  }, []);

  return { markAsRead };
}

/**
 * Hook to listen for read receipts
 */
export function useReadReceiptListener(
  conversationId: string | null,
  onRead: (event: ReadEvent) => void,
): void {
  useEffect(() => {
    const unsubscribe = websocketService.onRead((event) => {
      if (event.conversationId === conversationId) {
        onRead(event);
      }
    });

    return unsubscribe;
  }, [conversationId, onRead]);
}

/**
 * Combined hook for full conversation real-time features
 */
export function useConversationRealtime(
  conversationId: string | null,
  currentUserId: string | null,
  options: {
    onMessage?: (message: MessageEvent) => void;
    onSystemEvent?: (event: SystemEvent) => void;
    onRead?: (event: ReadEvent) => void;
  } = {},
) {
  const { isConnected } = useConversationRoom(conversationId);
  const { typingUsers, startTyping, stopTyping } = useTypingIndicators(conversationId, currentUserId);
  const { sendMessage, onAck, onError } = useSendMessage();
  const { markAsRead } = useMarkAsRead();

  useMessageListener(conversationId, options.onMessage || (() => {}));
  useSystemEventListener(conversationId, options.onSystemEvent || (() => {}));
  useReadReceiptListener(conversationId, options.onRead || (() => {}));

  return {
    isConnected,
    typingUsers,
    startTyping,
    stopTyping,
    sendMessage,
    markAsRead,
    onMessageAck: onAck,
    onMessageError: onError,
  };
}
