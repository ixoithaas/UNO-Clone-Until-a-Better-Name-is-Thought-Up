import type { CreateRoomResponse, MultiplayerSession, RoomAction, RoomSnapshot } from "./types";

const configuredApiUrl = (import.meta.env.VITE_MULTIPLAYER_API_URL as string | undefined)?.replace(/\/+$/, "") ?? "";
const SESSION_KEY = "wild-rush-room-session";

export const isMultiplayerConfigured = Boolean(configuredApiUrl || import.meta.env.DEV);

function requireApiUrl(): string {
  if (configuredApiUrl) return configuredApiUrl;
  if (import.meta.env.DEV) return window.location.origin;
  throw new Error("The multiplayer service has not been configured yet.");
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${requireApiUrl()}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload: unknown = await response.json();
  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : "The multiplayer service returned an error.";
    throw new Error(message);
  }
  return payload as T;
}

export function createRoom(name: string, maxPlayers: number): Promise<CreateRoomResponse> {
  return post<CreateRoomResponse>("/api/rooms", { name, maxPlayers });
}

export function joinRoom(roomCode: string, name: string): Promise<CreateRoomResponse> {
  return post<CreateRoomResponse>(`/api/rooms/${encodeURIComponent(roomCode.toUpperCase())}/join`, { name });
}

export function saveSession(session: MultiplayerSession | null): void {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // The room still works in this tab if session storage is unavailable.
  }
}

export function loadSession(): MultiplayerSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<MultiplayerSession>;
    if (typeof value.roomCode !== "string" || typeof value.playerId !== "string" || typeof value.token !== "string") return null;
    return value as MultiplayerSession;
  } catch {
    return null;
  }
}

export interface RoomSocket {
  send(action: RoomAction): void;
  close(): void;
}

export function connectRoom(
  session: MultiplayerSession,
  onSnapshot: (snapshot: RoomSnapshot) => void,
  onError: (message: string) => void,
  onConnection: (connected: boolean) => void,
): RoomSocket {
  const base = new URL(requireApiUrl());
  base.protocol = base.protocol === "https:" ? "wss:" : "ws:";
  base.pathname = `/api/rooms/${encodeURIComponent(session.roomCode)}/ws`;
  base.search = new URLSearchParams({ playerId: session.playerId, token: session.token }).toString();

  let socket: WebSocket | null = null;
  let reconnectTimer = 0;
  let stopped = false;
  let attempts = 0;

  const open = () => {
    if (stopped) return;
    socket = new WebSocket(base.toString());
    socket.onopen = () => {
      attempts = 0;
      onConnection(true);
    };
    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(String(event.data)) as RoomSnapshot | { type: "error"; message: string };
        if (payload.type === "error") onError(payload.message);
        else if (payload.type === "snapshot") onSnapshot(payload);
      } catch {
        onError("The room sent an unreadable update.");
      }
    };
    socket.onerror = () => onConnection(false);
    socket.onclose = () => {
      onConnection(false);
      if (!stopped) {
        attempts += 1;
        reconnectTimer = window.setTimeout(open, Math.min(1000 * 2 ** Math.min(attempts, 4), 15000));
      }
    };
  };

  open();
  return {
    send(action) {
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        onError("Connection interrupted. Reconnecting…");
        return;
      }
      socket.send(JSON.stringify(action));
    },
    close() {
      stopped = true;
      window.clearTimeout(reconnectTimer);
      socket?.close(1000, "Client closed connection");
      onConnection(false);
    },
  };
}

