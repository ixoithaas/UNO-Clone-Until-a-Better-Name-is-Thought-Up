import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Card, CardBack } from "./Card";
import { PowerCardTray } from "./PowerCardTray";
import { PowerCardAnimation } from "./PowerCardAnimation";
import "./multiplayer.css";
import { setMatchInProgress } from "../appUpdates";
import { COLORS, COLOR_HEX, POWER_CARD_INFO, sortHand, type Color } from "../game/logic";
import {
  connectRoom,
  createRoom,
  isMultiplayerConfigured,
  joinRoom,
  loadSession,
  saveSession,
  type RoomSocket,
} from "../multiplayer/client";
import type { MultiplayerSession, RoomAction, RoomSnapshot } from "../multiplayer/types";

const MAX_PLAYERS = [2, 3, 4] as const;

export function MultiplayerFlow({ name, onBack }: { name: string; onBack: () => void }) {
  const [phase, setPhase] = useState<"home" | "lobby" | "game">("home");
  const [session, setSession] = useState<MultiplayerSession | null>(null);
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [roomCode, setRoomCode] = useState("");
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [pending, setPending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const socketRef = useRef<RoomSocket | null>(null);

  useEffect(() => {
    const saved = loadSession();
    if (!saved || !isMultiplayerConfigured) return;
    setSession(saved);
    setPhase("lobby");
  }, []);

  useEffect(() => {
    if (!session) return;
    setError("");
    const socket = connectRoom(
      session,
      (next) => {
        setError("");
        setSnapshot(next);
        setPhase(next.room.status === "lobby" ? "lobby" : "game");
      },
      (message) => setError(message),
      setConnected,
    );
    socketRef.current = socket;
    return () => {
      socket.close();
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [session]);

  const send = (action: RoomAction) => socketRef.current?.send(action);

  const enterRoom = (result: Awaited<ReturnType<typeof createRoom>>) => {
    saveSession(result.session);
    setSnapshot(result.snapshot);
    setSession(result.session);
    setPhase("lobby");
    setError("");
    setNotice("");
  };

  const hostRoom = async () => {
    setPending(true);
    setError("");
    try {
      enterRoom(await createRoom(name, maxPlayers));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create a room.");
    } finally {
      setPending(false);
    }
  };

  const join = async () => {
    const code = roomCode.trim().toUpperCase();
    if (!code) {
      setError("Enter a room code first.");
      return;
    }
    setPending(true);
    setError("");
    try {
      enterRoom(await joinRoom(code, name));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not join that room.");
    } finally {
      setPending(false);
    }
  };

  const leave = () => {
    send({ type: "leave" });
    socketRef.current?.close();
    socketRef.current = null;
    saveSession(null);
    setSession(null);
    setSnapshot(null);
    setPhase("home");
    setError("");
    setNotice("");
  };

  const copyCode = async () => {
    if (!snapshot) return;
    try {
      await navigator.clipboard.writeText(snapshot.room.code);
      setNotice("Room code copied.");
    } catch {
      setNotice(`Share this room code: ${snapshot.room.code}`);
    }
  };

  const room = snapshot?.room;
  const me = room?.players.find((player) => player.id === session?.playerId);
  const isHost = Boolean(me?.isHost);
  const readyToStart = Boolean(room && room.players.length >= 2 && room.players.every((player) => player.ready));

  return (
    <div className="fixed inset-0 z-[80] overflow-y-auto bg-[#10081d] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(46,24,79,0.8),transparent_68%)]" />
      <div className={`relative mx-auto flex min-h-full w-full flex-col ${phase === "game" ? "max-w-none px-2 py-2 sm:px-4 sm:py-3" : "max-w-3xl px-4 py-4 sm:px-7 sm:py-6"}`}>
        <header className={phase === "game" ? "hidden" : "flex items-center justify-between gap-3"}>
          <button className="btn btn-ghost !px-4 !py-2" onClick={phase === "home" ? onBack : leave}>
            ← {phase === "home" ? "Menu" : "Leave room"}
          </button>
          <div className="text-right text-xs font-bold uppercase tracking-[0.18em] text-white/55">Multiplayer</div>
        </header>

        {phase === "home" && (
          <div className="pop-in my-auto w-full max-w-xl self-center rounded-3xl border border-white/15 bg-black/35 p-5 shadow-2xl backdrop-blur sm:p-8">
            <h1 className="mb-2 text-center font-display text-4xl tracking-wide text-yellow-300 sm:text-5xl">PLAY WITH FRIENDS</h1>
            <p className="mb-6 text-center text-sm text-white/65">Create a room or join one with a code. Up to four players.</p>

            {!isMultiplayerConfigured && (
              <div className="mb-5 rounded-xl border border-amber-300/30 bg-amber-300/10 p-3 text-sm text-amber-100">
                Multiplayer is not connected yet. The Cloudflare Worker URL must be added to the site build before rooms can be created.
              </div>
            )}

            <div className="mb-5 rounded-2xl border border-white/10 bg-black/25 p-4">
              <h2 className="mb-2 font-display text-xl text-white">Host a room</h2>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-white/50">Room size</label>
              <select
                value={maxPlayers}
                onChange={(event) => setMaxPlayers(Number(event.target.value))}
                className="mb-3 w-full rounded-xl border border-white/20 bg-[#20132f] px-3 py-2.5 font-bold text-white outline-none focus:border-yellow-300"
              >
                {MAX_PLAYERS.map((count) => <option key={count} value={count}>{count} players</option>)}
              </select>
              <button className="btn btn-primary w-full" disabled={!isMultiplayerConfigured || pending} onClick={hostRoom}>
                {pending ? "Creating room…" : "Create room"}
              </button>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
              <h2 className="mb-2 font-display text-xl text-white">Join a room</h2>
              <div className="flex gap-2">
                <input
                  aria-label="Room code"
                  value={roomCode}
                  maxLength={7}
                  onChange={(event) => setRoomCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                  placeholder="ROOM CODE"
                  className="min-w-0 flex-1 rounded-xl border border-white/20 bg-black/40 px-3 py-2.5 font-mono text-lg font-black tracking-[0.2em] text-white outline-none placeholder:text-white/25 focus:border-yellow-300"
                />
                <button className="btn btn-ghost" disabled={!isMultiplayerConfigured || pending} onClick={() => void join()}>
                  Join
                </button>
              </div>
            </div>

            {error && <p className="mt-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-200">{error}</p>}
            <p className="mt-5 text-center text-xs text-white/40">Classic rules for now. More room options can be added later.</p>
          </div>
        )}

        {phase === "lobby" && room && session && (
          <div className="pop-in my-auto grid w-full gap-4 self-center md:grid-cols-[1.2fr_0.8fr]">
            <section className="rounded-3xl border border-white/15 bg-black/35 p-5 shadow-2xl backdrop-blur sm:p-7">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/50">Room code</p>
                  <button className="mt-1 font-mono text-3xl font-black tracking-[0.2em] text-yellow-300" onClick={() => void copyCode()} title="Copy room code">
                    {room.code}
                  </button>
                </div>
                <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${connected ? "bg-green-400/15 text-green-200" : "bg-amber-300/15 text-amber-100"}`}>
                  {connected ? "CONNECTED" : "RECONNECTING…"}
                </span>
              </div>
              <p className="mb-4 text-sm text-white/65">Share the code with friends, then wait for them to join.</p>
              <div className="space-y-2">
                {room.players.map((player, index) => (
                  <div key={player.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/25 p-3">
                    <div className="grid h-10 w-10 place-items-center rounded-full border-2 border-white/15 bg-white/10 text-xl">
                      {index === 0 ? "🙂" : ["🦊", "🐙", "🤖"][index - 1]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{player.name}{player.id === session.playerId ? " (you)" : ""}</p>
                      <p className="text-xs text-white/50">{player.isHost ? "Host" : player.connected ? "In room" : "Disconnected"}</p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-black ${player.ready ? "bg-green-400/15 text-green-200" : "bg-white/10 text-white/50"}`}>
                      {player.ready ? "READY" : "WAITING"}
                    </span>
                  </div>
                ))}
                {Array.from({ length: Math.max(0, room.maxPlayers - room.players.length) }, (_, index) => (
                  <div key={`empty-${index}`} className="flex items-center gap-3 rounded-2xl border border-dashed border-white/10 p-3 text-white/35">
                    <div className="grid h-10 w-10 place-items-center rounded-full bg-white/5">＋</div>
                    <span>Waiting for player…</span>
                  </div>
                ))}
              </div>
              {notice && <p className="mt-3 text-sm text-green-200">{notice}</p>}
              {error && <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-200">{error}</p>}
              <div className="mt-5 flex flex-wrap gap-2">
                {!isHost && (
                  <button className={`btn ${me?.ready ? "btn-primary" : "btn-ghost"}`} onClick={() => send({ type: "ready", ready: !me?.ready })}>
                    {me?.ready ? "✓ Ready — click to undo" : "I’m ready"}
                  </button>
                )}
                <button className="btn btn-ghost" onClick={() => void copyCode()}>Copy code</button>
                {isHost && (
                  <button className="btn btn-primary ml-auto" disabled={!readyToStart} onClick={() => send({ type: "start" })}>
                    {room.players.length < 2 ? "Waiting for players" : readyToStart ? "Start game" : "Waiting for ready players"}
                  </button>
                )}
              </div>
            </section>

            <aside className="rounded-3xl border border-white/15 bg-black/35 p-5 shadow-xl backdrop-blur sm:p-7">
              <h2 className="mb-1 font-display text-2xl text-yellow-300">ROOM SETTINGS</h2>
              <p className="mb-4 text-xs leading-relaxed text-white/50">The host controls the lobby. House rules can be added later.</p>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-white/50">Maximum players</label>
              <select
                value={room.maxPlayers}
                disabled={!isHost}
                onChange={(event) => send({ type: "set-max-players", maxPlayers: Number(event.target.value) })}
                className="mb-5 w-full rounded-xl border border-white/20 bg-[#20132f] px-3 py-2.5 font-bold text-white outline-none focus:border-yellow-300 disabled:opacity-60"
              >
                {MAX_PLAYERS.filter((count) => count >= room.players.length).map((count) => <option key={count} value={count}>{count} players</option>)}
              </select>
              <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                <p className="font-bold text-white/90">Classic Crazy Power Rush</p>
                <p className="mt-1 text-xs leading-relaxed text-white/50">Seven cards each · match colour, number, or symbol · first player to empty their hand wins.</p>
              </div>
              <p className="mt-4 text-xs text-white/40">Players: {room.players.length} / {room.maxPlayers}</p>
            </aside>
          </div>
        )}

        {phase === "game" && snapshot?.game && room && session && (
          <LiveGame
            game={snapshot.game}
            room={room}
            viewerId={session.playerId}
            send={send}
            onLeave={leave}
            connected={connected}
            error={error}
          />
        )}
      </div>
    </div>
  );
}

function LiveGame({
  game,
  room,
  viewerId,
  send,
  onLeave,
  connected,
  error,
}: {
  game: NonNullable<RoomSnapshot["game"]>;
  room: RoomSnapshot["room"];
  viewerId: string;
  send: (action: RoomAction) => void;
  onLeave: () => void;
  connected: boolean;
  error: string;
}) {
  const [wildCardId, setWildCardId] = useState<number | null>(null);
  const [powerColorId, setPowerColorId] = useState<number | null>(null);
  const [powerTargetId, setPowerTargetId] = useState<number | null>(null);
  const [powerAnimationKey, setPowerAnimationKey] = useState(0);
  const [peekClock, setPeekClock] = useState(Date.now());
  const [visibleNotice, setVisibleNotice] = useState<{ id: number; text: string; color: string } | null>(null);
  const lastNoticeId = useRef<number | null>(null);

  useEffect(() => {
    setMatchInProgress(game.winnerId == null);
    return () => setMatchInProgress(false);
  }, [game.winnerId]);

  useEffect(() => {
    const notice = game.notice;
    if (!notice || lastNoticeId.current === notice.id) return;
    lastNoticeId.current = notice.id;
    const nextNotice = notice.kind === "reverse"
      ? { id: notice.id, text: "REVERSE!", color: "#1664d6" }
      : notice.kind === "hand-swap"
        ? { id: notice.id, text: notice.automatic ? "FINAL CARD AMBUSH!" : "HAND EXCHANGE!", color: "#c084fc" }
        : notice.kind === "final-card"
          ? { id: notice.id, text: "FINAL CARD!", color: "#f6c910" }
          : { id: notice.id, text: `+${notice.count}`, color: "#e5312b" };
    setVisibleNotice(nextNotice);
    window.setTimeout(() => {
      setVisibleNotice((current) => current?.id === notice.id ? null : current);
    }, 1400);
  }, [game.notice]);

  useEffect(() => {
    if (game.peekUntil == null) return;
    setPeekClock(Date.now());
    const timer = window.setInterval(() => setPeekClock(Date.now()), 60);
    return () => window.clearInterval(timer);
  }, [game.peekUntil]);

  const peekPending = game.peekUntil != null && game.peekUntil > peekClock;
  const peekSeconds = peekPending && game.peekUntil != null ? Math.ceil((game.peekUntil - peekClock) / 1000) : 0;
  const me = game.players.find((player) => player.id === viewerId);
  const choosingOpeningColor = game.currentPlayerId === viewerId && game.chooseColorPending && game.winnerId == null;
  const myTurn = game.currentPlayerId === viewerId && !game.chooseColorPending && !peekPending && game.winnerId == null;
  const choosingColor = choosingOpeningColor || wildCardId != null || powerColorId != null;
  const hand = useMemo(() => sortHand(game.hand), [game.hand]);
  const playable = useMemo(() => new Set(game.playableIds), [game.playableIds]);
  const cardSize = Math.round(Math.max(52, Math.min(window.innerWidth < 640 ? 76 : 100, window.innerHeight * 0.14)));
  const currentPlayer = game.players.find((player) => player.id === game.currentPlayerId);
  const opponents = game.players.filter((player) => player.id !== viewerId);
  const positions = opponents.map((player, index) => ({
    player,
    place: opponents.length === 1 ? "top" : opponents.length === 2 ? (index === 0 ? "left" : "right") : index === 0 ? "left" : index === 1 ? "top" : "right",
  }));
  const directionLabel = game.direction === 1 ? "Clockwise" : "Counter-clockwise";
  const statusText = choosingOpeningColor
    ? "Choose the opening colour"
    : peekPending
      ? `Secret peek · ${peekSeconds}s`
      : myTurn
        ? game.drawn ? "Card drawn · play it or pass" : "Your turn · play a card or draw"
        : `${currentPlayer?.name ?? "Player"}'s turn`;
  const activeColor = COLOR_HEX[game.activeColor];

  const tryPlay = (cardId: number, color?: Color) => {
    send(color ? { type: "play", cardId, color } : { type: "play", cardId });
    setWildCardId(null);
  };

  const activatePower = (powerCardId: number) => {
    const power = game.powerCards.find((card) => card.id === powerCardId);
    if (!power) return;
    const selection = POWER_CARD_INFO[power.kind].selection;
    if (selection === "color") {
      setPowerColorId(powerCardId);
      return;
    }
    if (selection === "player") {
      setPowerTargetId(powerCardId);
      return;
    }
    if (power.kind === "shuffle-opponent-hands") setPowerAnimationKey((key) => key + 1);
    send({ type: "use-power", powerCardId });
  };

  return (
    <div className="mp-game-shell pop-in flex w-full flex-1 min-h-0 flex-col items-center gap-2 py-1">
      {peekPending && game.peekHands && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#10071deF] p-4 backdrop-blur-md">
          <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-purple-200/40 bg-[#1a0d2e] p-5 shadow-2xl shadow-purple-950/60">
            <div className="mb-5 text-center">
              <p className="text-[10px] font-black uppercase tracking-[0.24em] text-purple-200">Incognito peek · {peekSeconds}s</p>
              <h2 className="mt-1 font-display text-3xl text-white">Remember what you see</h2>
              <p className="mt-1 text-sm text-white/60">Only you can see these hands.</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {Object.entries(game.peekHands).map(([playerId, cards]) => {
                const player = game.players.find((candidate) => candidate.id === playerId);
                return (
                  <section key={playerId} className="rounded-2xl border border-white/10 bg-black/20 p-3">
                    <h3 className="mb-2 text-center font-bold">{player?.name ?? "Opponent"} · {cards.length} cards</h3>
                    <div className="flex flex-wrap justify-center gap-1">
                      {sortHand(cards).map((card) => <Card key={card.id} card={card} size={Math.min(52, cardSize * 0.62)} />)}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {powerAnimationKey > 0 && (
        <PowerCardAnimation key={powerAnimationKey} onComplete={() => setPowerAnimationKey(0)} />
      )}
      {visibleNotice && (
        <div className="banner pointer-events-none fixed inset-x-0 top-[36%] z-[80]" style={{ position: "fixed" }}>
          <div className="banner-text" style={{ ["--bc" as any]: visibleNotice.color }}>{visibleNotice.text}</div>
        </div>
      )}
      <div className="mp-hud">
        <button className="hud-btn" onClick={onLeave} aria-label="Leave match">←</button>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/45">Room {room.code}</p>
          <p className="truncate font-display text-lg sm:text-xl">{statusText}</p>
        </div>
        <span className={`mp-live-pill ${connected ? "is-live" : ""}`}><i />{connected ? "LIVE" : "RECONNECTING"}</span>
      </div>

      <section className="mp-table-arena" aria-label="Multiplayer game table">
        <div className="mp-table-felt" />
        <div className="mp-seat mp-seat-you" style={{ "--seat-accent": "#f6c910" } as CSSProperties}>
          <div className={`mp-seat-profile ${myTurn && game.winnerId == null ? "active" : ""}`}>
            <div className="avatar" style={{ background: "#f6c910", color: "#251333" }}>{me?.name.slice(0, 1).toUpperCase() ?? "🙂"}</div>
            <div className="min-w-0"><p className="seat-name">{me?.name ?? "You"}</p><div className="seat-count"><span className="count-badge">{hand.length}</span>{hand.length === 1 && <span className="final-card-tag">FINAL</span>}</div></div>
            {me?.isDealer && <span className="dealer-tag">DEALER</span>}
          </div>
        </div>
        {positions.map(({ player, place }) => (
          <div key={player.id} className={`mp-seat mp-seat-${place}`} style={{ "--seat-accent": player.isHost ? "#f6c910" : "#8b7aff" } as CSSProperties}>
            <div className={`mp-seat-profile ${player.id === game.currentPlayerId && game.winnerId == null ? "active" : ""}`}>
              <div className="avatar" style={{ background: player.isHost ? "#f6c910" : "#7962d8", color: "white" }}>{player.name.slice(0, 1).toUpperCase()}</div>
              <div className="min-w-0"><p className="seat-name">{player.name}</p><div className="seat-count"><span className="count-badge">{player.handCount}</span><span className="text-[10px] text-white/60">cards</span>{player.handCount === 1 && <span className="final-card-tag">FINAL</span>}</div></div>
              {player.isDealer && <span className="dealer-tag">DEALER</span>}
            </div>
            <div className="mp-seat-fan" aria-label={`${player.handCount} hidden cards`}>
              {Array.from({ length: Math.min(player.handCount, 7) }, (_, index) => <span key={index} style={{ transform: `translateX(${index * 9}px) rotate(${(index - 3) * 4}deg)`, zIndex: index }}><CardBack size={Math.min(45, cardSize * 0.46)} /></span>)}
              {player.handCount > 7 && <b>+{player.handCount - 7}</b>}
            </div>
          </div>
        ))}

        <div className="mp-table-center">
          <div className="mp-turn-ring" style={{ "--active-color": activeColor } as CSSProperties}>
            <div className="mp-piles">
              <button className={`mp-draw-pile ${myTurn && !game.drawn ? "is-available" : ""}`} disabled={!myTurn || game.drawn} onClick={() => send({ type: "draw" })} aria-label="Draw a card">
                {[2, 1, 0].map((layer) => <span key={layer} style={{ transform: `translate(${layer * 2}px, ${-layer * 2}px)` }}><CardBack size={cardSize} /></span>)}
                <small>{game.drawCount} left</small>
              </button>
              {game.discard.length > 0 && <div className="mp-discard-pile">
                {game.discard.slice(-3).map((card, index) => <span key={card.id} style={{ transform: `rotate(${(card.id % 13) - 6}deg) translate(${index * 2}px, ${-index * 2}px)`, zIndex: index }}><Card card={card} size={cardSize} /></span>)}
              </div>}
            </div>
            <div className="mp-color-indicator"><i style={{ background: activeColor }} />{game.activeColor}</div>
          </div>
          <div className="mp-direction"><span>{game.direction === 1 ? "↻" : "↺"}</span><small>{directionLabel}</small></div>
          {myTurn && <div className="mp-turn-hint">{game.drawn ? "Play the drawn card or pass" : "Play a card or tap the deck to draw"}</div>}
        </div>
      </section>

      {game.winnerId && (
        <div className="mp-winner-banner">
          <p>{game.players.find((player) => player.id === game.winnerId)?.name ?? "A player"} wins!</p>
          <button className="btn btn-ghost mt-2" onClick={onLeave}>Return to menu</button>
        </div>
      )}

      <div className="mp-action-row">
        <button className="btn btn-ghost" disabled={!myTurn || game.drawn} onClick={() => send({ type: "draw" })}>Draw card</button>
        <button className="btn btn-primary" disabled={!myTurn || !game.drawn} onClick={() => send({ type: "pass" })}>Pass turn ⏭</button>
        {!myTurn && !game.winnerId && <span className="mp-wait-copy">Waiting for {currentPlayer?.name ?? "player"}…</span>}
      </div>

      {error && <p className="w-full rounded-xl bg-red-500/15 p-3 text-center text-sm text-red-200">{error}</p>}

      <div className={`mp-hand-area ${choosingColor ? "color-choice-open" : ""}`}>
        <div className="mp-hand-caption"><span>Your hand</span><small>{hand.length} {hand.length === 1 ? "card" : "cards"} · tap a lit card to play</small></div>
        <div className="mp-hand-scroll">
          <div className="mp-hand-fan">
            {hand.map((card, index) => {
              const allowed = playable.has(card.id);
              const middle = (hand.length - 1) / 2;
              const offset = index - middle;
              return (
                <button
                  key={card.id}
                  aria-label={`Play ${card.color} ${card.kind === "num" ? card.n : card.kind}`}
                  className={`mp-hand-card ${choosingColor ? "is-color-choice" : !myTurn ? "is-dimmed" : allowed ? "is-playable" : "is-unplayable"}`}
                  style={{ transform: `translateY(${Math.pow(Math.abs(offset) / Math.max(middle, 1), 2) * 17}px) rotate(${offset * Math.min(3, 28 / Math.max(hand.length, 1))}deg)`, zIndex: index }}
                  disabled={!myTurn || !allowed || choosingColor}
                  onClick={() => card.color === "wild" ? setWildCardId(card.id) : tryPlay(card.id)}
                >
                  <Card card={card} size={Math.min(cardSize, 84)} />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {game.winnerId == null && !game.chooseColorPending && powerColorId == null && powerTargetId == null && (
        <PowerCardTray
          cards={game.powerCards.map((power) => {
            const info = POWER_CARD_INFO[power.kind];
            const disabled = !myTurn || info.automatic
              || (power.kind === "replace-draw-fours" && !game.drawFourSwapAvailable)
              || (power.kind === "shuffle-opponent-hands" && game.players.length < 3)
              || (info.selection === "color" && !COLORS.some((color) => game.hand.some((card) => card.color === color)))
              || (power.kind.startsWith("convert-to-") && !game.hand.some((card) => card.kind === "num"));
            return {
              id: power.id,
              name: info.name,
              description: info.description,
              disabled,
              onUse: () => activatePower(power.id),
            };
          })}
        />
      )}

      {powerTargetId != null && (
        <div className="fixed inset-0 z-[96] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/20 bg-[#1a0d2e] p-5 shadow-2xl">
            <h2 className="mb-2 text-center font-display text-2xl text-white">Choose a hand to swap</h2>
            <p className="mb-4 text-center text-sm text-white/65">This uses your turn.</p>
            <div className="grid gap-2">
              {opponents.map((player) => (
                <button key={player.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 font-bold hover:bg-white/10" onClick={() => {
                  send({ type: "use-power", powerCardId: powerTargetId, targetPlayerId: player.id });
                  setPowerTargetId(null);
                }}>
                  <span>{player.name}</span>
                  <span className="text-xs text-white/60">{player.handCount} cards</span>
                </button>
              ))}
            </div>
            <button className="btn btn-ghost mt-4 w-full" onClick={() => setPowerTargetId(null)}>Cancel</button>
          </div>
        </div>
      )}

      {powerColorId != null && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="rounded-2xl border border-white/20 bg-[#1a0d2e] p-5 shadow-2xl">
            <h2 className="mb-4 text-center font-display text-2xl text-white">Choose a colour to clear</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {COLORS.filter((color) => game.hand.some((card) => card.color === color)).map((color) => (
                <button key={color} className="rounded-xl px-3 py-2 font-bold capitalize text-white" style={{ background: COLOR_HEX[color] }} onClick={() => {
                  send({ type: "use-power", powerCardId: powerColorId, color });
                  setPowerColorId(null);
                }}>
                  {color}
                </button>
              ))}
            </div>
            <button className="btn btn-ghost mt-4 w-full" onClick={() => setPowerColorId(null)}>Cancel</button>
          </div>
        </div>
      )}

      {choosingOpeningColor && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="rounded-2xl border border-white/20 bg-[#1a0d2e] p-5 shadow-2xl">
            <h2 className="mb-4 text-center font-display text-2xl text-white">Choose the opening colour</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {COLORS.map((color) => (
                <button key={color} className="rounded-xl px-3 py-2 font-bold capitalize text-white" style={{ background: COLOR_HEX[color] }} onClick={() => send({ type: "choose-color", color })}>
                  {color}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {wildCardId != null && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="rounded-2xl border border-white/20 bg-[#1a0d2e] p-5 shadow-2xl">
            <h2 className="mb-4 text-center font-display text-2xl text-white">Choose a colour</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {COLORS.map((color) => (
                <button key={color} className="rounded-xl px-3 py-2 font-bold capitalize text-white" style={{ background: COLOR_HEX[color] }} onClick={() => tryPlay(wildCardId, color)}>
                  {color}
                </button>
              ))}
            </div>
            <button className="btn btn-ghost mt-4 w-full" onClick={() => setWildCardId(null)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
