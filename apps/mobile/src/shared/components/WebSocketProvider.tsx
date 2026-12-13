/**
 * WebSocket Provider Component
 * 
 * Initializes and manages WebSocket connection for real-time features.
 * Should be rendered once at the root level after authentication is established.
 */

import { useEffect } from 'react';
import { useAuthStore } from '../../features/auth/store/authStore';
import { useWebSocketConnection } from '../hooks/useWebSocket';

export function WebSocketProvider(): null {
  const accessToken = useAuthStore((state) => state.accessToken);
  const authStatus = useAuthStore((state) => state.status);

  // Connect to WebSocket when authenticated
  const { isConnected } = useWebSocketConnection(
    authStatus === 'authenticated' ? accessToken : null,
  );

  useEffect(() => {
    if (isConnected) {
      console.log('[WebSocketProvider] Connected to real-time services');
    } else if (authStatus === 'authenticated') {
      console.log('[WebSocketProvider] Disconnected from real-time services');
    }
  }, [isConnected, authStatus]);

  return null;
}
