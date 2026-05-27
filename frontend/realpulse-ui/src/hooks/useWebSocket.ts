import { useEffect, useRef, useState } from 'react';
import { Client, type IMessage, type StompSubscription } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

export interface Subscription {
  destination: string;
  onMessage: (body: unknown) => void;
}

function resolveWsUrl(): string {
  const configured = import.meta.env.VITE_WS_URL || '/ws';
  if (configured.startsWith('http')) return configured;
  // SockJS needs an absolute http(s) URL.
  const origin = window.location.origin;
  return `${origin}${configured.startsWith('/') ? '' : '/'}${configured}`;
}

/**
 * STOMP-over-SockJS connection with exponential-backoff auto-reconnect.
 * Subscriptions are re-applied automatically on every (re)connect.
 */
export function useWebSocket(subscriptions: Subscription[]): { connected: boolean } {
  const [connected, setConnected] = useState(false);
  // Keep latest subscriptions without forcing a reconnect when callbacks change.
  const subsRef = useRef(subscriptions);
  subsRef.current = subscriptions;

  useEffect(() => {
    let backoff = 1000;
    const active: StompSubscription[] = [];

    const client = new Client({
      webSocketFactory: () => new SockJS(resolveWsUrl()),
      reconnectDelay: backoff,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        setConnected(true);
        backoff = 1000;
        client.configure({ reconnectDelay: backoff });
        subsRef.current.forEach((s) => {
          active.push(
            client.subscribe(s.destination, (msg: IMessage) => {
              try {
                s.onMessage(JSON.parse(msg.body));
              } catch {
                s.onMessage(msg.body);
              }
            }),
          );
        });
      },
      onWebSocketClose: () => {
        setConnected(false);
        backoff = Math.min(backoff * 2, 15000);
        client.configure({ reconnectDelay: backoff });
      },
      onStompError: () => setConnected(false),
    });

    client.activate();

    return () => {
      active.forEach((s) => s.unsubscribe());
      client.deactivate();
      setConnected(false);
    };
    // Re-create the connection only when the set of destinations changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subscriptions.map((s) => s.destination).join('|')]);

  return { connected };
}
