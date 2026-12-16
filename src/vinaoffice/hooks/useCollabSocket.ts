import { useCallback, useEffect, useRef, useState } from 'react';
import type { CollaboratorPresence, TeamChatMessage } from '../types';

const COLORS = ['#2563EB', '#059669', '#EA580C', '#7C3AED', '#0891B2', '#DB2777'];

function pickColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % COLORS.length;
  }
  return COLORS[Math.abs(hash) % COLORS.length];
}

interface UseCollabSocketOptions {
  docId: string | null;
  userId: string;
  userName: string;
  onRemoteSync?: (patch: unknown, senderName: string) => void;
}

export function useCollabSocket({
  docId,
  userId,
  userName,
  onRemoteSync,
}: UseCollabSocketOptions) {
  const [connected, setConnected] = useState(false);
  const [collaborators, setCollaborators] = useState<CollaboratorPresence[]>([]);
  const [chatMessages, setChatMessages] = useState<TeamChatMessage[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const clientIdRef = useRef<string>(
    `cli_${Math.random().toString(36).slice(2, 10)}`
  );
  const onRemoteSyncRef = useRef(onRemoteSync);
  onRemoteSyncRef.current = onRemoteSync;

  useEffect(() => {
    if (!docId) {
      setCollaborators([]);
      setChatMessages([]);
      return;
    }

    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    setChatMessages([]);

    const connect = () => {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/collab`;
      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (cancelled) return;
          setConnected(true);
          ws.send(
            JSON.stringify({
              type: 'room:join',
              docId,
              clientId: clientIdRef.current,
              userId,
              name: userName,
              color: pickColor(userId || userName),
              locationLabel: '',
            })
          );
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'presence:update' && Array.isArray(data.users)) {
              setCollaborators(data.users);
            } else if (data.type === 'doc:sync' && data.senderId !== clientIdRef.current) {
              onRemoteSyncRef.current?.(data.patch, data.senderName || 'Đồng nghiệp');
            } else if (data.type === 'chat:message') {
              setChatMessages((prev) => {
                if (prev.some((m) => m.id === data.id)) return prev;
                return [
                  ...prev.slice(-49),
                  {
                    id: data.id,
                    senderId: data.senderId,
                    senderName: data.senderName,
                    senderColor: data.senderColor,
                    text: data.text,
                    timestamp: data.timestamp || Date.now(),
                  },
                ];
              });
            }
          } catch {
            // Ignore malformed message
          }
        };

        ws.onclose = () => {
          if (cancelled) return;
          setConnected(false);
          reconnectTimer = setTimeout(connect, 3500);
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        setConnected(false);
      }
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
      setConnected(false);
    };
  }, [docId, userId, userName]);

  const sendLocation = useCallback((locationLabel: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'cursor:move', locationLabel }));
    }
  }, []);

  const broadcastPatch = useCallback((patch: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'doc:sync', patch }));
    }
  }, []);

  const sendChatMessage = useCallback((text: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN && text.trim()) {
      const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      wsRef.current.send(JSON.stringify({ type: 'chat:message', id, text: text.trim() }));
    }
  }, []);

  return {
    connected,
    collaborators,
    chatMessages,
    sendLocation,
    broadcastPatch,
    sendChatMessage,
    clientId: clientIdRef.current,
  };
}
