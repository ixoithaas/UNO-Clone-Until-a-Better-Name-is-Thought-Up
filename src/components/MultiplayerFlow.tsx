import { useEffect, useRef, useState } from "react";
import { MultiplayerGame } from "./MultiplayerGame";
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
    <div className={`fixed inset-0 z-[80] text-white ${phase === "game" ? "overflow-hidden bg-[#12081f]" : "overflow-y-auto bg-[#10081d]"}`}>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(46,24,79,0.8),transparent_68%)]" />
      <div className={`relative mx-auto flex min-h-full w-full flex-col ${phase === "game" ? "max-w-none p-0" : "max-w-3xl px-4 py-4 sm:px-7 sm:py-6"}`}>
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
                      {player.isBot ? "🤖" : index === 0 ? "🙂" : ["🦊", "🐙", "🦊"][index - 1]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{player.name}{player.id === session.playerId ? " (you)" : ""}</p>
                      <p className="text-xs text-white/50">{player.isBot ? "Bot player" : player.botControlled ? "Bot is filling in while disconnected" : player.isHost ? "Host" : player.connected ? "In room" : "Disconnected"}</p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-black ${player.ready ? "bg-green-400/15 text-green-200" : "bg-white/10 text-white/50"}`}>
                      {player.ready ? "READY" : "WAITING"}
                    </span>
                    {isHost && player.isBot && (
                      <button className="rounded-lg border border-white/15 px-2 py-1 text-[10px] font-bold text-white/65 hover:bg-white/10" onClick={() => send({ type: "remove-bot", playerId: player.id })}>
                        Remove
                      </button>
                    )}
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
                    {me?.ready ? "Unready" : "I’m ready"}
                  </button>
                )}
                {isHost && room.maxPlayers >= 3 && (
                  <button className="btn btn-ghost" disabled={room.players.length >= room.maxPlayers} onClick={() => send({ type: "add-bot" })}>
                    + Add bot
                  </button>
                )}
                {!isHost && room.maxPlayers >= 3 && <span className="self-center text-xs text-white/40">The host can add bots to open seats.</span>}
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
              {room.maxPlayers >= 3 && <p className="-mt-3 mb-4 text-xs leading-relaxed text-white/45">In 3- and 4-player rooms, the host can add bots to open seats. Bots are ready automatically and can be removed before the match starts.</p>}
              <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                <p className="font-bold text-white/90">Classic Crazy Power Rush</p>
                <p className="mt-1 text-xs leading-relaxed text-white/50">Seven cards each · match colour, number, or symbol · first player to empty their hand wins.</p>
              </div>
              <p className="mt-4 text-xs text-white/40">Players: {room.players.length} / {room.maxPlayers}</p>
            </aside>
          </div>
        )}

        {phase === "game" && snapshot?.game && room && session && (
          <MultiplayerGame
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
