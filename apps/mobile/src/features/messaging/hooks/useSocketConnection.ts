import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { apiClient } from '../../../shared/api/client';
import { mobileEnv } from '../../../shared/config/env';
import { useAuthStore } from '../../auth/store/authStore';
import { useNetworkStore } from '../../../shared/store/networkStore';

export type RealtimeSocket = Socket;

/** Owns one authenticated, reconnecting Socket.IO namespace connection for the active room. */
export function useSocketConnection(enabled: boolean): {
  socket: RealtimeSocket | null;
  connected: boolean;
} {
  const accessToken = useAuthStore((state) => state.accessToken);
  const online = useNetworkStore((state) => state.isConnected !== false);
  const [socket, setSocket] = useState<RealtimeSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const refreshInFlight = useRef(false);

  useEffect(() => {
    if (!enabled || !online || !accessToken) {
      setSocket(null);
      setConnected(false);
      return undefined;
    }

    let disposed = false;
    const connection = io(mobileEnv.wsUrl, {
      autoConnect: false,
      auth: (callback) => callback({ token: useAuthStore.getState().accessToken }),
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 700,
      reconnectionDelayMax: 8_000,
      timeout: 10_000,
    });

    const refreshAndReconnect = async (): Promise<void> => {
      if (disposed || refreshInFlight.current) return;
      refreshInFlight.current = true;
      try {
        await apiClient.refreshSession();
        if (!disposed) {
          connection.auth = (callback) => callback({ token: useAuthStore.getState().accessToken });
          connection.connect();
        }
      } catch {
        // The API client clears an explicitly rejected refresh session; transient errors retry later.
      } finally {
        refreshInFlight.current = false;
      }
    };

    connection.on('connect', () => setConnected(true));
    connection.on('disconnect', (reason) => {
      setConnected(false);
      if (reason === 'io server disconnect' && !disposed) void refreshAndReconnect();
    });
    connection.on('connect_error', () => {
      setConnected(false);
      // Socket.IO stops automatic retries for namespace-auth rejection. Refresh once and retry
      // with the current in-memory token; transient connection errors keep the built-in backoff.
      if (!connection.active && !disposed) void refreshAndReconnect();
    });

    setSocket(connection);
    connection.connect();

    return () => {
      disposed = true;
      connection.removeAllListeners();
      connection.disconnect();
      setConnected(false);
      setSocket((current) => (current === connection ? null : current));
    };
  }, [accessToken, enabled, online]);

  return { socket, connected };
}
