import { useRef, useEffect, useCallback, useState } from 'react';
import useAuthStore from '../store/authStore';

const RECONNECT_BASE_DELAY = 1000;
const RECONNECT_MAX_DELAY = 30000;
const HEARTBEAT_INTERVAL = 30000;
const HEARTBEAT_TIMEOUT = 10000;

/**
 * WebSocket hook with auto-reconnect, heartbeat, and event dispatching.
 *
 * @param {Object} options
 * @param {string}  options.url          - WebSocket URL (without token; token is appended automatically)
 * @param {Function} options.onMessage    - Callback for incoming messages
 * @param {Function} options.onNotification - Callback for notification events
 * @param {Function} options.onTyping     - Callback for typing events
 * @param {Function} options.onPresence   - Callback for presence events
 * @param {Function} options.onReadReceipt - Callback for read receipt events
 * @param {boolean} options.autoConnect   - Whether to connect on mount (default: true)
 */
export default function useWebSocket({
  url,
  onMessage,
  onNotification,
  onTyping,
  onPresence,
  onReadReceipt,
  autoConnect = true,
} = {}) {
  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const reconnectAttemptsRef = useRef(0);
  const heartbeatTimerRef = useRef(null);
  const heartbeatTimeoutRef = useRef(null);
  const manualCloseRef = useRef(false);
  const callbacksRef = useRef({ onMessage, onNotification, onTyping, onPresence, onReadReceipt });

  // Keep callbacks ref in sync without triggering re-renders
  useEffect(() => {
    callbacksRef.current = { onMessage, onNotification, onTyping, onPresence, onReadReceipt };
  }, [onMessage, onNotification, onTyping, onPresence, onReadReceipt]);

  const [connectionState, setConnectionState] = useState('disconnected'); // 'connecting' | 'connected' | 'disconnected'

  const getWsUrl = useCallback(() => {
    const token = useAuthStore.getState().accessToken;
    const base = url || `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/api/v1/ws`;
    const separator = base.includes('?') ? '&' : '?';
    return token ? `${base}${separator}token=${token}` : base;
  }, [url]);

  const clearHeartbeat = useCallback(() => {
    if (heartbeatTimerRef.current) {
      clearInterval(heartbeatTimerRef.current);
      heartbeatTimerRef.current = null;
    }
    if (heartbeatTimeoutRef.current) {
      clearTimeout(heartbeatTimeoutRef.current);
      heartbeatTimeoutRef.current = null;
    }
  }, []);

  const startHeartbeat = useCallback(() => {
    clearHeartbeat();
    heartbeatTimerRef.current = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'ping' }));

        // If no pong received within timeout, close and reconnect
        heartbeatTimeoutRef.current = setTimeout(() => {
          wsRef.current?.close();
        }, HEARTBEAT_TIMEOUT);
      }
    }, HEARTBEAT_INTERVAL);
  }, [clearHeartbeat]);

  const getReconnectDelay = useCallback(() => {
    const delay = Math.min(
      RECONNECT_BASE_DELAY * Math.pow(2, reconnectAttemptsRef.current),
      RECONNECT_MAX_DELAY
    );
    return delay + Math.random() * 500; // jitter
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN || wsRef.current?.readyState === WebSocket.CONNECTING) {
      return;
    }

    manualCloseRef.current = false;
    setConnectionState('connecting');

    const wsUrl = getWsUrl();
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      reconnectAttemptsRef.current = 0;
      setConnectionState('connected');
      startHeartbeat();
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const cbs = callbacksRef.current;

        // Handle pong from server
        if (data.type === 'pong') {
          if (heartbeatTimeoutRef.current) {
            clearTimeout(heartbeatTimeoutRef.current);
            heartbeatTimeoutRef.current = null;
          }
          return;
        }

        // Dispatch based on event type
        switch (data.type) {
          case 'message':
            cbs.onMessage?.(data);
            break;
          case 'notification':
            cbs.onNotification?.(data);
            break;
          case 'typing':
            cbs.onTyping?.(data);
            break;
          case 'presence':
            cbs.onPresence?.(data);
            break;
          case 'read_receipt':
            cbs.onReadReceipt?.(data);
            break;
          default:
            // Fallback: dispatch to generic onMessage handler
            cbs.onMessage?.(data);
        }
      } catch {
        // Non-JSON message
        callbacksRef.current.onMessage?.(event.data);
      }
    };

    ws.onclose = (event) => {
      clearHeartbeat();
      setConnectionState('disconnected');
      wsRef.current = null;

      if (!manualCloseRef.current && !event.wasClean) {
        // Auto-reconnect with exponential backoff
        const delay = getReconnectDelay();
        reconnectTimerRef.current = setTimeout(() => {
          reconnectAttemptsRef.current += 1;
          connect();
        }, delay);
      }
    };

    ws.onerror = () => {
      // onclose will fire after onerror, so reconnection is handled there
    };
  }, [getWsUrl, startHeartbeat, clearHeartbeat, getReconnectDelay]);

  const disconnect = useCallback(() => {
    manualCloseRef.current = true;
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    clearHeartbeat();
    if (wsRef.current) {
      wsRef.current.close(1000, 'Manual disconnect');
      wsRef.current = null;
    }
    setConnectionState('disconnected');
  }, [clearHeartbeat]);

  const sendMessage = useCallback((data) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(typeof data === 'string' ? data : JSON.stringify(data));
      return true;
    }
    return false;
  }, []);

  const joinConversation = useCallback((conversationId) => {
    return sendMessage({ type: 'join_conversation', conversation_id: conversationId });
  }, [sendMessage]);

  const sendTyping = useCallback((conversationId) => {
    return sendMessage({ type: 'typing', conversation_id: conversationId });
  }, [sendMessage]);

  const markRead = useCallback((conversationId) => {
    return sendMessage({ type: 'mark_read', conversation_id: conversationId });
  }, [sendMessage]);

  // Auto-connect on mount if enabled
  useEffect(() => {
    if (autoConnect && useAuthStore.getState().accessToken) {
      connect();
    }
    return () => {
      disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoConnect]);

  return {
    connectionState,
    isConnected: connectionState === 'connected',
    isConnecting: connectionState === 'connecting',
    connect,
    disconnect,
    sendMessage,
    joinConversation,
    sendTyping,
    markRead,
  };
}
