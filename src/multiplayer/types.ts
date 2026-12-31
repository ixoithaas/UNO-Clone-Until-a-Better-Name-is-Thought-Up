import type { Card, Color, PowerCard } from "../game/logic";

export interface MultiplayerSession {
  roomCode: string;
  playerId: string;
  token: string;
}

export interface LobbyPlayer {
  id: string;
  name: string;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
  isBot: boolean;
  botControlled: boolean;
}

export interface PublicRoom {
  code: string;
  hostId: string;
  maxPlayers: number;
  status: "lobby" | "playing" | "finished";
  players: LobbyPlayer[];
}

export interface MultiplayerPlayer {
  id: string;
  name: string;
  handCount: number;
  isHost: boolean;
  isDealer: boolean;
  isBot: boolean;
  botControlled: boolean;
  connected: boolean;
}

export type MultiplayerNotice =
  | { id: number; kind: "draw-penalty"; count: number }
  | { id: number; kind: "reverse" }
  | { id: number; kind: "hand-swap"; automatic: boolean }
  | { id: number; kind: "final-card" }
  | { id: number; kind: "skip" }
  | { id: number; kind: "reshuffle" }
  | { id: number; kind: "win"; winnerId: string; playerName: string };

export interface MultiplayerGameState {
  hand: Card[];
  powerCards: PowerCard[];
  drawFourSwapAvailable: boolean;
  peekHands: Record<string, Card[]> | null;
  peekUntil: number | null;
  notice: MultiplayerNotice | null;
  dealerId: string;
  lastById: string | null;
  chooseColorPending: boolean;
  discard: Card[];
  drawCount: number;
  activeColor: Color;
  currentPlayerId: string;
  direction: 1 | -1;
  drawn: boolean;
  drawnCardId: number | null;
  playableIds: number[];
  winnerId: string | null;
  players: MultiplayerPlayer[];
  turn: number;
}

export interface RoomSnapshot {
  type: "snapshot";
  room: PublicRoom;
  viewerId: string;
  game?: MultiplayerGameState;
}

export interface CreateRoomResponse {
  session: MultiplayerSession;
  snapshot: RoomSnapshot;
}

export type RoomAction =
  | { type: "ready"; ready: boolean }
  | { type: "set-max-players"; maxPlayers: number }
  | { type: "start" }
  | { type: "add-bot" }
  | { type: "remove-bot"; playerId: string }
  | { type: "leave" }
  | { type: "draw" }
  | { type: "pass" }
  | { type: "choose-color"; color: Color }
  | { type: "play"; cardId: number; color?: Color }
  | { type: "use-power"; powerCardId: number; color?: Color; targetPlayerId?: string };
