import { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { useAuthStore } from '../stores/authStore';
import { useNotificationStore } from '../stores/notificationStore';
import { useTimerStore } from '../stores/timerStore';

const WS_URL = 'ws://localhost:8000/ws/notifications/';
const RECONNECT_DELAY = 3000;
const PING_INTERVAL = 30000;

export function useWebSocket() {
  const { accessToken } = useAuthStore();
  const { addNotification, setWsConnected } = useNotificationStore();
  const { setElapsedSeconds } = useTimerStore();

  const wsRef = useRef<WebSocket | null>(null);
  const pingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Track the token value we last connected with — prevents reconnect on same token
  const connectedTokenRef = useRef<string | null>(null);
  // Prevent reconnect loop after intentional close
  const intentionalCloseRef = useRef(false);

  const clearTimers = () => {
    if (pingRef.current) { clearInterval(pingRef.current); pingRef.current = null; }
    if (reconnectRef.current) { clearTimeout(reconnectRef.current); reconnectRef.current = null; }
  };

  const connect = (token: string) => {
    // Already connected with this exact token — skip
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING) &&
      connectedTokenRef.current === token
    ) {
      return;
    }

    // Close any existing socket cleanly before opening a new one
    if (wsRef.current && wsRef.current.readyState !== WebSocket.CLOSED) {
      intentionalCloseRef.current = true;
      wsRef.current.close();
    }

    intentionalCloseRef.current = false;
    connectedTokenRef.current = token;

    const ws = new WebSocket(`${WS_URL}?token=${token}`);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      clearTimers();
      pingRef.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, PING_INTERVAL);
    };

    ws.onclose = (e) => {
      setWsConnected(false);
      clearTimers();

      // Don't reconnect if: intentional close, invalid token, or no token
      if (intentionalCloseRef.current) return;
      if (e.code === 4001) return; // invalid/expired token

      reconnectRef.current = setTimeout(() => {
        const currentToken = useAuthStore.getState().accessToken;
        if (currentToken) connect(currentToken);
      }, RECONNECT_DELAY);
    };

    ws.onerror = () => {
      // onclose will fire after onerror — let it handle reconnect
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.type === 'notification' && data.notification) {
          addNotification(data.notification);
          toast(data.notification.title ?? data.notification.message, { icon: '🔔' });
        }

        if (data.type === 'timer_update' && typeof data.elapsed_seconds === 'number') {
          setElapsedSeconds(data.elapsed_seconds);
        }

        if (data.type === 'timer_paused') {
          useTimerStore.getState().setStatus('paused');
          toast('Timer auto-paused due to inactivity', { icon: '⏸' });
        }

        if (data.type === 'timer_resumed') {
          useTimerStore.getState().setStatus('running');
        }

        if (data.type === 'timer_force_stopped') {
          useTimerStore.getState().reset();
          toast.error('Your timer was stopped by a manager');
        }

        // pong — keepalive response, no action needed
      } catch {
        // ignore malformed messages
      }
    };
  };

  useEffect(() => {
    if (!accessToken) return;

    // Only connect if token actually changed value
    if (connectedTokenRef.current === accessToken &&
        wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    connect(accessToken);

    return () => {
      intentionalCloseRef.current = true;
      clearTimers();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      connectedTokenRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);
}
