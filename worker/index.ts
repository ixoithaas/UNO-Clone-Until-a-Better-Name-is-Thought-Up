import {
  COLORS,
  aiStep,
  canPlay,
  canUsePowerCard,
  chooseGameColor,
  drawTurn,
  getPowerCardColors,
  newGame,
  passTurn,
  playCard,
  playableIds,
  topCard,
  usePowerCard,
  type Card,
  type Color,
  type Game,
} from "../src/game/logic";
import { normalizePlayerName } from "../src/game/names";

interface Env {
  ROOMS: DurableObjectNamespace;
  ALLOWED_ORIGINS?: string;
}

interface Player {
  id: string;
  token: string;
  name: string;
  ready: boolean;
  connected: boolean;
  isBot: boolean;
  botControl: boolean;
}

interface Room {
  code: string;
  hostId: string;
  maxPlayers: number;
  status: "lobby" | "playing" | "finished";
  players: Player[];
  game?: Game;
}

interface SocketIdentity {
  playerId: string;
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const roomKey = "room";

function json(data: unknown, status = 200, headers?: HeadersInit): Response {
  const out = new Headers(headers);
  out.set("content-type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(data), { status, headers: out });
}

function allowedOrigin(origin: string | null, env: Env): boolean {
  if (!origin) return true;
  const configured = env.ALLOWED_ORIGINS?.split(",").map((value) => value.trim()).filter(Boolean);
  if (configured?.includes(origin)) return true;
  return origin === "http://localhost:5173" || origin.endsWith(".github.io") || origin.endsWith(".pages.dev") || origin.endsWith(".e2b.app");
}

function corsHeaders(origin: string | null): Headers {
  const headers = new Headers({
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
    vary: "Origin",
  });
  if (origin) headers.set("access-control-allow-origin", origin);
  return headers;
}

function makeCode(): string {
  const bytes = new Uint8Array(7);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join("");
}

function cleanName(value: unknown): string {
  return normalizePlayerName(value);
}

function validMaxPlayers(value: unknown): value is number {
  return value === 2 || value === 3 || value === 4;
}

function isColor(value: unknown): value is Color {
  return typeof value === "string" && COLORS.some((color) => color === value);
}

async function callRoom(env: Env, code: string, path: string, body?: unknown): Promise<Response> {
  const id = env.ROOMS.idFromName(code);
  const stub = env.ROOMS.get(id);
  return stub.fetch(`https://room.internal${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("origin");
    const cors = corsHeaders(origin);
    if (!allowedOrigin(origin, env)) return json({ error: "This game origin is not allowed." }, 403);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    try {
      if (path === "/health" && request.method === "GET") {
        return json({ ok: true, service: "wild-rush-multiplayer" }, 200, cors);
      }

      if (path === "/api/rooms" && request.method === "POST") {
        const payload = (await request.json()) as { name?: unknown; maxPlayers?: unknown };
        const name = cleanName(payload.name);
        const maxPlayers = validMaxPlayers(payload.maxPlayers) ? payload.maxPlayers : 4;
        for (let attempt = 0; attempt < 5; attempt++) {
          const code = makeCode();
          const response = await callRoom(env, code, "/create", { code, name, maxPlayers });
          if (response.status !== 409) return withCors(response, cors);
        }
        return json({ error: "Could not reserve a room code. Please try again." }, 503, cors);
      }

      const joinMatch = path.match(/^\/api\/rooms\/([A-Z0-9]+)\/join$/i);
      if (joinMatch && request.method === "POST") {
        const code = joinMatch[1].toUpperCase();
        const payload = (await request.json()) as { name?: unknown };
        const response = await callRoom(env, code, "/join", { name: cleanName(payload.name) });
        return withCors(response, cors);
      }

      const socketMatch = path.match(/^\/api\/rooms\/([A-Z0-9]+)\/ws$/i);
      if (socketMatch && request.method === "GET") {
        const code = socketMatch[1].toUpperCase();
        const roomId = env.ROOMS.idFromName(code);
        const stub = env.ROOMS.get(roomId);
        const forwarded = new Request(`https://room.internal/ws${url.search}`, request);
        return stub.fetch(forwarded);
      }

      return json({ error: "Not found." }, 404, cors);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected server error.";
      return json({ error: message }, 400, cors);
    }
  },
};

function withCors(response: Response, cors: Headers): Response {
  const headers = new Headers(response.headers);
  cors.forEach((value, key) => headers.set(key, value));
  return new Response(response.body, { status: response.status, headers });
}

export class RoomDurableObject {
  constructor(
    private readonly state: DurableObjectState,
    private readonly env: Env,
  ) {}

  async fetch(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (path === "/create" && request.method === "POST") return this.createRoom(request);
    if (path === "/join" && request.method === "POST") return this.joinRoom(request);
    if (path === "/ws" && request.headers.get("Upgrade")?.toLowerCase() === "websocket") return this.openSocket(request);
    return json({ error: "Not found." }, 404);
  }

  async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const identity = socket.deserializeAttachment() as SocketIdentity | null;
    if (!identity) return;
    try {
      const raw = typeof message === "string" ? message : new TextDecoder().decode(message);
      const action = JSON.parse(raw) as Record<string, unknown>;
      await this.handleAction(socket, identity.playerId, action);
    } catch {
      this.sendError(socket, "That action could not be read.");
    }
  }

  async webSocketClose(socket: WebSocket): Promise<void> {
    const identity = socket.deserializeAttachment() as SocketIdentity | null;
    if (!identity) return;
    const stillConnected = this.state.getWebSockets().some((candidate) => {
      const data = candidate.deserializeAttachment() as SocketIdentity | null;
      return data?.playerId === identity.playerId;
    });
    if (!stillConnected) {
      const room = await this.getRoom();
      if (!room) return;
      const player = room.players.find((item) => item.id === identity.playerId);
      if (player) {
        player.connected = false;
        if (room.status === "playing" && !player.isBot) player.botControl = true;
        await this.saveAndBroadcast(room);
      }
    }
  }

  async webSocketError(socket: WebSocket): Promise<void> {
    await this.webSocketClose(socket);
  }

  private async createRoom(request: Request): Promise<Response> {
    const body = (await request.json()) as { code?: unknown; name?: unknown; maxPlayers?: unknown };
    const code = typeof body.code === "string" ? body.code : "";
    const current = await this.getRoom();
    if (current) return json({ error: "Room code already exists." }, 409);
    const maxPlayers = validMaxPlayers(body.maxPlayers) ? body.maxPlayers : 4;
    const host: Player = {
      id: crypto.randomUUID(),
      token: crypto.randomUUID() + crypto.randomUUID(),
      name: cleanName(body.name),
      ready: true,
      connected: false,
      isBot: false,
      botControl: false,
    };
    const room: Room = { code, hostId: host.id, maxPlayers, status: "lobby", players: [host] };
    await this.state.storage.put(roomKey, room);
    await this.state.storage.setAlarm(Date.now() + 24 * 60 * 60 * 1000);
    return json({ session: this.session(room, host), snapshot: this.snapshot(room, host.id) }, 201);
  }

  private async joinRoom(request: Request): Promise<Response> {
    const body = (await request.json()) as { name?: unknown };
    const room = await this.getRoom();
    if (!room) return json({ error: "Room not found. Check the code and try again." }, 404);
    if (room.status !== "lobby") return json({ error: "This game has already started." }, 409);
    if (room.players.length >= room.maxPlayers) return json({ error: "This room is full." }, 409);
    const player: Player = {
      id: crypto.randomUUID(),
      token: crypto.randomUUID() + crypto.randomUUID(),
      name: cleanName(body.name),
      ready: false,
      connected: false,
      isBot: false,
      botControl: false,
    };
    room.players.push(player);
    await this.saveAndBroadcast(room);
    return json({ session: this.session(room, player), snapshot: this.snapshot(room, player.id) }, 201);
  }

  private async openSocket(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const playerId = url.searchParams.get("playerId") ?? "";
    const token = url.searchParams.get("token") ?? "";
    const room = await this.getRoom();
    const player = room?.players.find((item) => item.id === playerId && item.token === token);
    if (!room || !player || player.isBot) return json({ error: "Room session is invalid. Rejoin the room." }, 401);
    if (typeof WebSocketPair === "undefined") return json({ error: "WebSockets are unavailable." }, 501);

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    server.serializeAttachment({ playerId } satisfies SocketIdentity);
    this.state.acceptWebSocket(server);
    player.connected = true;
    if (!player.isBot) player.botControl = false;
    await this.saveAndBroadcast(room);
    server.send(JSON.stringify(this.snapshot(room, player.id)));
    return new Response(null, { status: 101, webSocket: client });
  }

  private async handleAction(socket: WebSocket, playerId: string, action: Record<string, unknown>): Promise<void> {
    const room = await this.getRoom();
    if (!room) return this.sendError(socket, "This room no longer exists.");
    const actor = room.players.find((player) => player.id === playerId);
    if (!actor) return this.sendError(socket, "You are no longer in this room.");
    if (actor.isBot) return this.sendError(socket, "Bots are controlled by the game.");
    if (actor.botControl && !actor.connected) return this.sendError(socket, "A bot is controlling your seat while you are disconnected.");

    if (action.type === "ready") {
      if (room.status !== "lobby") return this.sendError(socket, "The match has already started.");
      actor.ready = action.ready === true;
      await this.saveAndBroadcast(room);
      return;
    }

    if (action.type === "set-max-players") {
      if (playerId !== room.hostId) return this.sendError(socket, "Only the host can change room settings.");
      if (room.status !== "lobby") return this.sendError(socket, "Room settings are locked after the match starts.");
      if (!validMaxPlayers(action.maxPlayers) || action.maxPlayers < room.players.length) {
        return this.sendError(socket, "Choose a room size that fits the players already here.");
      }
      room.maxPlayers = action.maxPlayers;
      await this.saveAndBroadcast(room);
      return;
    }

    if (action.type === "add-bot") {
      if (playerId !== room.hostId) return this.sendError(socket, "Only the host can add bots.");
      if (room.status !== "lobby") return this.sendError(socket, "Bots can only be added before the match starts.");
      if (room.maxPlayers < 3) return this.sendError(socket, "Bots are available in 3-player and 4-player rooms.");
      if (room.players.length >= room.maxPlayers) return this.sendError(socket, "This room has no open seats for another bot.");
      const playerNames = new Set(room.players.map((player) => player.name.toLowerCase()));
      let botNumber = 1;
      while (playerNames.has(`bot ${botNumber}`)) botNumber++;
      room.players.push({
        id: `bot-${crypto.randomUUID()}`,
        token: "",
        name: `Bot ${botNumber}`,
        ready: true,
        connected: false,
        isBot: true,
        botControl: true,
      });
      await this.saveAndBroadcast(room);
      return;
    }

    if (action.type === "remove-bot") {
      if (playerId !== room.hostId) return this.sendError(socket, "Only the host can remove bots.");
      if (room.status !== "lobby") return this.sendError(socket, "Bots cannot be removed after the match starts.");
      const botIndex = room.players.findIndex((player) => player.id === action.playerId && player.isBot);
      if (botIndex < 0) return this.sendError(socket, "That bot is no longer in this room.");
      room.players.splice(botIndex, 1);
      await this.saveAndBroadcast(room);
      return;
    }

    if (action.type === "start") {
      if (playerId !== room.hostId) return this.sendError(socket, "Only the host can start the game.");
      if (room.status !== "lobby") return this.sendError(socket, "The match has already started.");
      if (room.players.length < 2) return this.sendError(socket, "At least two players are needed to start.");
      if (!room.players.every((player) => player.ready)) return this.sendError(socket, "Wait for everyone to be ready.");
      room.game = newGame(room.players.length, null);
      room.status = "playing";
      await this.saveAndBroadcast(room);
      return;
    }

    if (action.type === "leave") {
      if (room.status === "playing") return this.sendError(socket, "A player cannot leave after the game starts yet.");
      room.players = room.players.filter((player) => player.id !== playerId);
      if (!room.players.some((player) => !player.isBot)) {
        await this.state.storage.delete(roomKey);
        for (const client of this.state.getWebSockets()) client.close(1000, "Room closed");
        return;
      }
      if (room.hostId === playerId) {
        const nextHost = room.players.find((player) => !player.isBot)!;
        room.hostId = nextHost.id;
        nextHost.ready = true;
      }
      await this.saveAndBroadcast(room);
      socket.close(1000, "Left room");
      return;
    }

    if (room.status !== "playing" || !room.game) return this.sendError(socket, "The match has not started.");
    const game = room.game;
    const seat = room.players.findIndex((player) => player.id === playerId);
    if (seat < 0) return this.sendError(socket, "Your seat is no longer in this room.");
    if (game.winner != null) return this.sendError(socket, "The match is over.");

    if (action.type === "choose-color") {
      if (game.pendingColorFor !== seat) return this.sendError(socket, "You are not being asked to choose a colour.");
      if (!isColor(action.color)) return this.sendError(socket, "Choose a valid colour.");
      room.game = chooseGameColor(game, seat, action.color);
      await this.saveAndBroadcast(room);
      return;
    }

    if (game.pendingColorFor != null) return this.sendError(socket, "Choose a colour before taking your turn.");
    if (game.cur !== seat) return this.sendError(socket, "It is not your turn.");
    if (game.peek && game.peek.until > Date.now()) return this.sendError(socket, "Finish your secret peek before taking your turn.");

    if (action.type === "use-power") {
      if (typeof action.powerCardId !== "number" || !canUsePowerCard(game, seat, action.powerCardId)) {
        return this.sendError(socket, "That Power Card cannot be used right now.");
      }
      const power = game.powerHands[seat].find((card) => card.id === action.powerCardId);
      if (power?.kind === "clear-color" && (!isColor(action.color) || !getPowerCardColors(game, seat).includes(action.color))) {
        return this.sendError(socket, "Choose a colour in your hand.");
      }
      const targetSeat = typeof action.targetPlayerId === "string"
        ? room.players.findIndex((player) => player.id === action.targetPlayerId)
        : undefined;
      const nextGame = usePowerCard(game, seat, action.powerCardId, action.color as Color | undefined, targetSeat);
      if (nextGame === game) return this.sendError(socket, "Choose valid cards for that Power Card.");
      room.game = nextGame;
      if (room.game.winner != null) room.status = "finished";
    } else if (action.type === "draw") {
      if (game.drew) return this.sendError(socket, "You already drew this turn.");
      room.game = drawTurn(game, seat);
    } else if (action.type === "pass") {
      if (!game.drew) return this.sendError(socket, "Draw a card before passing.");
      room.game = passTurn(game, seat);
    } else if (action.type === "play") {
      if (typeof action.cardId !== "number") return this.sendError(socket, "Choose a card from your hand.");
      const card = game.hands[seat].find((candidate) => candidate.id === action.cardId);
      if (!card) return this.sendError(socket, "That card is not in your hand.");
      if (!canPlay(card, topCard(game), game.color, game.hands[seat])) return this.sendError(socket, "That card cannot be played right now.");
      const chosen = card.color === "wild" ? action.color : undefined;
      if (card.color === "wild" && !isColor(chosen)) return this.sendError(socket, "Choose a valid colour for the wild card.");
      room.game = playCard(game, seat, card.id, chosen as Color | undefined);
      if (room.game.winner != null) room.status = "finished";
    } else {
      return this.sendError(socket, "Unknown game action.");
    }

    await this.saveAndBroadcast(room);
  }

  private async getRoom(): Promise<Room | null> {
    return (await this.state.storage.get<Room>(roomKey)) ?? null;
  }

  private async saveAndBroadcast(room: Room): Promise<void> {
    if (room.status === "playing") {
      for (const player of room.players) {
        if (!player.isBot && !player.connected) player.botControl = true;
      }
    }
    await this.state.storage.put(roomKey, room);
    this.broadcast(room);
    await this.scheduleNextAlarm(room);
  }

  private async scheduleNextAlarm(room: Room): Promise<void> {
    const currentGame = room.status === "playing" ? room.game : undefined;
    const currentSeat = currentGame?.cur;
    const currentPlayer = currentSeat == null ? undefined : room.players[currentSeat];
    if (currentGame && currentPlayer && (currentPlayer.isBot || currentPlayer.botControl)) {
      const now = Date.now();
      const peek = currentGame.peek;
      const peekUntil = peek && peek.owner === currentSeat ? peek.until : 0;
      await this.state.storage.setAlarm(Math.max(now + 850, peekUntil + 50));
      return;
    }
    await this.state.storage.setAlarm(Date.now() + 24 * 60 * 60 * 1000);
  }

  private broadcast(room: Room): void {
    for (const socket of this.state.getWebSockets()) {
      const identity = socket.deserializeAttachment() as SocketIdentity | null;
      if (!identity) continue;
      const payload = this.snapshot(room, identity.playerId);
      try {
        socket.send(JSON.stringify(payload));
      } catch {
        socket.close(1011, "Unable to deliver room update");
      }
    }
  }

  private snapshot(room: Room, viewerId: string): unknown {
    const viewer = room.players.find((player) => player.id === viewerId);
    const publicRoom = {
      code: room.code,
      hostId: room.hostId,
      maxPlayers: room.maxPlayers,
      status: room.status,
      players: room.players.map((player) => ({
        id: player.id,
        name: player.name,
        ready: player.ready,
        connected: player.connected,
        isHost: player.id === room.hostId,
        isBot: Boolean(player.isBot),
        botControlled: Boolean(player.botControl),
      })),
    };
    const result: Record<string, unknown> = { type: "snapshot", room: publicRoom, viewerId };
    if (!room.game || !viewer) return result;

    const seat = room.players.findIndex((player) => player.id === viewerId);
    const game = room.game;
    const publicPlayers = room.players.map((player, index) => ({
      id: player.id,
      name: player.name,
      handCount: game.hands[index]?.length ?? 0,
      isHost: player.id === room.hostId,
      isDealer: index === game.dealer,
      isBot: Boolean(player.isBot),
      botControlled: Boolean(player.botControl),
      connected: player.connected,
    }));
    const forcedDraw = game.events.find((event) => event.t === "draw" && event.forced);
    const handSwap = game.events.find((event) => event.t === "hands-swapped");
    const finalCard = game.events.find((event) => event.t === "play" && game.hands[event.by]?.length === 1);
    const lastPlay = game.events.find((event) => event.t === "play");
    const win = game.events.find((event) => event.t === "win");
    const notice = forcedDraw?.t === "draw" && room.players[forcedDraw.who]?.id === viewerId
      ? { id: game.tick, kind: "draw-penalty" as const, count: forcedDraw.count }
      : handSwap?.t === "hands-swapped"
        ? { id: game.tick, kind: "hand-swap" as const, automatic: handSwap.automatic }
        : game.events.some((event) => event.t === "reverse")
          ? { id: game.tick, kind: "reverse" as const }
          : finalCard?.t === "play"
            ? { id: game.tick, kind: "final-card" as const }
            : win?.t === "win"
              ? { id: game.tick, kind: "win" as const, winnerId: room.players[win.by]?.id ?? "", playerName: room.players[win.by]?.name ?? "A player" }
              : lastPlay?.card.kind === "skip" && game.events.some((event) => event.t === "skip")
                ? { id: game.tick, kind: "skip" as const }
                : game.events.some((event) => event.t === "reshuffle")
                  ? { id: game.tick, kind: "reshuffle" as const }
                  : null;
    const peekActive = game.peek?.owner === seat && game.peek.until > Date.now();
    const peekHands = peekActive && game.peek
      ? Object.fromEntries(game.peek.targets.map((target) => [room.players[target]?.id, game.hands[target] ?? []]).filter(([id]) => typeof id === "string")) as Record<string, Card[]>
      : null;
    result.game = {
      hand: game.hands[seat] ?? [],
      powerCards: game.powerHands[seat] ?? [],
      drawFourSwapAvailable: game.hands.some((hand, index) => index !== seat && hand.some((card) => card.kind === "w4")),
      peekHands,
      peekUntil: peekActive && game.peek ? game.peek.until : null,
      notice,
      dealerId: room.players[game.dealer]?.id ?? "",
      lastById: room.players[game.lastBy]?.id ?? null,
      chooseColorPending: game.pendingColorFor === seat,
      discard: game.discard,
      drawCount: game.draw.length,
      activeColor: game.color,
      currentPlayerId: room.players[game.cur]?.id ?? "",
      direction: game.dir,
      drawn: game.cur === seat && game.drew,
      drawnCardId: game.cur === seat ? game.drewId : null,
      playableIds: Array.from(playableIds(game, seat)),
      winnerId: game.winner == null ? null : room.players[game.winner]?.id ?? null,
      players: publicPlayers,
      turn: game.turns,
    };
    return result;
  }

  private session(room: Room, player: Player): unknown {
    return { roomCode: room.code, playerId: player.id, token: player.token };
  }

  private sendError(socket: WebSocket, message: string): void {
    try {
      socket.send(JSON.stringify({ type: "error", message }));
    } catch {
      socket.close(1011, "Unable to deliver error");
    }
  }

  async alarm(): Promise<void> {
    const room = await this.getRoom();
    if (!room) return;
    if (room.status === "playing" && room.game) {
      for (const player of room.players) {
        if (!player.isBot && !player.connected) player.botControl = true;
      }
      const seat = room.game.cur;
      const currentPlayer = room.players[seat];
      if (currentPlayer && (currentPlayer.isBot || currentPlayer.botControl)) {
        const now = Date.now();
        if (room.game.peek && room.game.peek.owner === seat && room.game.peek.until > now) {
          await this.state.storage.setAlarm(room.game.peek.until + 50);
          return;
        }
        const nextGame = aiStep(room.game);
        if (nextGame === room.game) {
          await this.state.storage.setAlarm(now + 1000);
          return;
        }
        room.game = nextGame;
        if (room.game.winner != null) room.status = "finished";
        await this.state.storage.put(roomKey, room);
        this.broadcast(room);
        await this.scheduleNextAlarm(room);
        return;
      }
      if (room.players.some((player) => player.connected)) {
        await this.state.storage.setAlarm(Date.now() + 24 * 60 * 60 * 1000);
        return;
      }
    }
    if (room.status === "lobby" && room.players.some((player) => player.connected)) {
      await this.state.storage.setAlarm(Date.now() + 24 * 60 * 60 * 1000);
      return;
    }
    await this.state.storage.deleteAll();
    for (const socket of this.state.getWebSockets()) socket.close(1000, "Room expired");
  }
}
