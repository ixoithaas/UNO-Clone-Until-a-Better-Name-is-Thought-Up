import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { setMatchInProgress } from "../appUpdates";
import { COLORS, COLOR_HEX, POWER_CARD_INFO, sortHand, type Card as CardData, type Color } from "../game/logic";
import type { MultiplayerGameState, MultiplayerPlayer, PublicRoom, RoomAction } from "../multiplayer/types";
import { Card, CardBack } from "./Card";
import { Hand } from "./Hand";
import { ColorPicker } from "./Screens";
import { PowerCardTray } from "./PowerCardTray";
import { PowerCardAnimation } from "./PowerCardAnimation";

const PLAYER_AVATARS = ["🦊", "🤖", "🐙"];
const PLAYER_ACCENTS = ["#e5312b", "#1664d6", "#2fa62b"];
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

type SeatPosition = "top" | "left" | "right";

function MultiplayerOpponentSeat({
  player,
  count,
  active,
  position,
  cardSize,
  compact,
  dealer,
  revealedHand,
  paletteIndex,
}: {
  player: MultiplayerPlayer;
  count: number;
  active: boolean;
  position: SeatPosition;
  cardSize: number;
  compact: boolean;
  dealer: boolean;
  revealedHand?: CardData[];
  paletteIndex: number;
}) {
  const visibleCount = revealedHand ? revealedHand.length : Math.min(count, 10);
  const middle = (visibleCount - 1) / 2;
  const cardStep = cardSize * (position === "top" ? 0.35 : compact ? 0.14 : 0.28);
  const fanSpan = cardSize + Math.max(0, visibleCount - 1) * cardStep;
  const fanStyle = position === "top"
    ? { width: fanSpan, height: cardSize * 1.65 }
    : { width: cardSize * 1.5, height: fanSpan };
  const accent = PLAYER_ACCENTS[paletteIndex % PLAYER_ACCENTS.length];
  const avatar = player.isBot || player.botControlled ? "🤖" : PLAYER_AVATARS[paletteIndex % PLAYER_AVATARS.length];

  return (
    <div className={`opponent-seat seat-${position} ${active ? "active" : ""}`} style={{ ["--ac" as string]: accent } as CSSProperties}>
      <div className="seat-profile">
        <div className="avatar" style={{ background: accent }}>{avatar}</div>
        <div className="seat-profile-text">
          <div className="seat-name">{player.name}</div>
          <div className="seat-count">
            <span key={count} className="count-badge">{count}</span>
            {count === 1 && <span className="final-card-tag">FINAL</span>}
          </div>
        </div>
        {(player.isBot || player.botControlled) && <span className="dealer-tag">BOT</span>}
        {dealer && <span className="dealer-tag">DEALER</span>}
      </div>
      <div className={`seat-fan ${position === "top" ? "seat-fan-top" : "seat-fan-side"}`} style={fanStyle}>
        {Array.from({ length: visibleCount }, (_, index) => (
          <div
            key={revealedHand?.[index]?.id ?? index}
            className="seat-card"
            style={position === "top"
              ? { left: index * cardStep, top: Math.abs(index - middle) * cardSize * 0.045, transform: `rotate(${(index - middle) * 1.5}deg)` }
              : { left: cardSize * 0.25, top: index * cardStep - cardSize * 0.25, transform: `rotate(${position === "left" ? -90 : 90}deg)` }}
          >
            {revealedHand?.[index] ? <Card card={revealedHand[index]} size={cardSize} /> : <CardBack size={cardSize} />}
          </div>
        ))}
      </div>
    </div>
  );
}

interface BurstPart { dx: number; dy: number; color: string; size: number; rotation: number }
interface ConfettiPiece { left: number; delay: number; duration: number; color: string; x: number; rotation: number; width: number }

export function MultiplayerGame({
  game,
  room,
  viewerId,
  send,
  onLeave,
  connected,
  error,
}: {
  game: MultiplayerGameState;
  room: PublicRoom;
  viewerId: string;
  send: (action: RoomAction) => void;
  onLeave: () => void;
  connected: boolean;
  error: string;
}) {
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [selected, setSelected] = useState(-1);
  const [wildCardId, setWildCardId] = useState<number | null>(null);
  const [powerColorId, setPowerColorId] = useState<number | null>(null);
  const [powerTargetId, setPowerTargetId] = useState<number | null>(null);
  const [powerAnimationKey, setPowerAnimationKey] = useState(0);
  const [peekClock, setPeekClock] = useState(Date.now());
  const [paused, setPaused] = useState(false);
  const [visibleNotice, setVisibleNotice] = useState<{ id: number; text: string; color: string } | null>(null);
  const [dealingIds, setDealingIds] = useState<Set<number>>(new Set());
  const [burst, setBurst] = useState<{ cardId: number; parts: BurstPart[] } | null>(null);
  const [confetti, setConfetti] = useState<ConfettiPiece[]>([]);
  const [shake, setShake] = useState<{ id: number; n: number } | null>(null);
  const lastNoticeId = useRef<number | null>(null);
  const previousHandIds = useRef<Set<number>>(new Set());
  const previousTopCardId = useRef<number | null>(null);
  const handSizeTimer = useRef<number | null>(null);
  const burstTimer = useRef<number | null>(null);

  useEffect(() => {
    const resize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", resize);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("orientationchange", resize);
    };
  }, []);

  useEffect(() => {
    setMatchInProgress(game.winnerId == null);
    return () => setMatchInProgress(false);
  }, [game.winnerId]);

  const me = game.players.find((player) => player.id === viewerId);
  const hand = useMemo(() => sortHand(game.hand), [game.hand]);
  const playable = useMemo(() => new Set(game.playableIds), [game.playableIds]);
  const playerIndex = game.players.findIndex((player) => player.id === viewerId);
  const opponents = Array.from({ length: Math.max(0, game.players.length - 1) }, (_, index) => game.players[(playerIndex + index + 1) % game.players.length]);
  const positions: { player: MultiplayerPlayer; place: SeatPosition; seatIndex: number; paletteIndex: number }[] = opponents.map((player, index) => ({
    player,
    place: opponents.length === 1 ? "top" : opponents.length === 2 ? index === 0 ? "left" : "right" : index === 0 ? "left" : index === 1 ? "top" : "right",
    seatIndex: (playerIndex + index + 1) % game.players.length,
    paletteIndex: index,
  }));
  const peekPending = game.peekUntil != null && game.peekUntil > peekClock;
  const peekSeconds = peekPending && game.peekUntil != null ? Math.ceil((game.peekUntil - peekClock) / 1000) : 0;
  const choosingOpeningColor = game.currentPlayerId === viewerId && game.chooseColorPending && game.winnerId == null;
  const myTurn = game.currentPlayerId === viewerId && !game.chooseColorPending && !peekPending && !paused && game.winnerId == null;
  const choosingColor = choosingOpeningColor || wildCardId != null || powerColorId != null;
  const small = size.width < 640;
  const compactSeats = size.width < 900;
  const cardSize = Math.round(clamp(Math.min(size.height * 0.105, small ? size.width * 0.14 : 120), 44, 104));
  const tableWidth = cardSize;
  const coreWidthScale = small ? 2.4 : 6.2;
  const coreHeightScale = small ? 3 : 5.4;
  const ringWidthScale = small ? 4.4 : 5.8;
  const ringHeightScale = small ? 3 : 3.8;
  const pileGap = tableWidth * 0.22;
  const handGutter = small ? 54 : clamp(size.width * 0.12, 120, 170);
  const handWidth = Math.max(0, size.width - handGutter * 2);
  const currentPlayer = game.players.find((player) => player.id === game.currentPlayerId);
  const top = game.discard[game.discard.length - 1];
  const accent = COLOR_HEX[game.activeColor];
  const mustDraw = myTurn && !game.drawn && playable.size === 0;
  const colorChoiceOpen = !paused && choosingColor;
  const status = game.winnerId != null
    ? ""
    : choosingOpeningColor
      ? "CHOOSE A COLOUR"
      : peekPending
        ? `SECRET PEEK · ${peekSeconds}s`
        : myTurn
          ? game.drawn
            ? playable.size ? "Play it — or pass" : "No match — passing…"
            : playable.size ? "YOUR TURN" : "No match — draw a card!"
          : `${currentPlayer?.name ?? "Player"} is thinking…`;

  useEffect(() => {
    if (!game.notice || lastNoticeId.current === game.notice.id) return;
    lastNoticeId.current = game.notice.id;
    const notice = game.notice;
    const next = notice.kind === "reverse"
      ? { id: notice.id, text: "REVERSE!", color: "#1664d6" }
      : notice.kind === "hand-swap"
        ? { id: notice.id, text: notice.automatic ? "FINAL CARD AMBUSH!" : "HAND EXCHANGE!", color: "#c084fc" }
        : notice.kind === "final-card"
          ? { id: notice.id, text: "FINAL CARD!", color: "#e5312b" }
          : notice.kind === "draw-penalty"
            ? { id: notice.id, text: `+${notice.count}`, color: "#e5312b" }
            : notice.kind === "skip"
              ? { id: notice.id, text: "SKIP!", color: "#f6c910" }
              : notice.kind === "reshuffle"
                ? { id: notice.id, text: "RESHUFFLE", color: "#8b5cf6" }
                : { id: notice.id, text: notice.winnerId === viewerId ? "YOU WIN!" : `${notice.playerName.toUpperCase()} WINS`, color: notice.winnerId === viewerId ? "#f6c910" : "#e5312b" };
    setVisibleNotice(next);
    const timer = window.setTimeout(() => setVisibleNotice((current) => current?.id === notice.id ? null : current), 1200);
    return () => window.clearTimeout(timer);
  }, [game.notice, viewerId]);

  useEffect(() => {
    if (!peekPending) return;
    const timer = window.setInterval(() => setPeekClock(Date.now()), 60);
    return () => window.clearInterval(timer);
  }, [game.peekUntil, peekPending]);

  useEffect(() => {
    const currentIds = new Set(hand.map((card) => card.id));
    const incoming = hand.filter((card) => !previousHandIds.current.has(card.id));
    previousHandIds.current = currentIds;
    if (!incoming.length) return;
    setDealingIds(new Set(incoming.map((card) => card.id)));
    if (handSizeTimer.current != null) window.clearTimeout(handSizeTimer.current);
    handSizeTimer.current = window.setTimeout(() => setDealingIds(new Set()), 850);
    return () => {
      if (handSizeTimer.current != null) window.clearTimeout(handSizeTimer.current);
    };
  }, [hand]);

  useEffect(() => {
    if (!top || previousTopCardId.current === top.id) return;
    const firstCard = previousTopCardId.current == null;
    previousTopCardId.current = top.id;
    if (firstCard) return;
    const parts = Array.from({ length: 16 }, (_, index) => {
      const angle = (index / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const distance = 40 + Math.random() * 50;
      return {
        dx: Math.cos(angle) * distance * (cardSize / 70 + 0.3),
        dy: Math.sin(angle) * distance * (cardSize / 70 + 0.3),
        color: top.color === "wild" ? COLOR_HEX[COLORS[index % COLORS.length]] : COLOR_HEX[top.color],
        size: 5 + Math.random() * 5,
        rotation: Math.random() * 360,
      };
    });
    setBurst({ cardId: top.id, parts });
    if (burstTimer.current != null) window.clearTimeout(burstTimer.current);
    burstTimer.current = window.setTimeout(() => setBurst((current) => current?.cardId === top.id ? null : current), 760);
    return () => {
      if (burstTimer.current != null) window.clearTimeout(burstTimer.current);
    };
  }, [top?.id, cardSize]);

  useEffect(() => {
    if (game.winnerId == null) return;
    setConfetti(Array.from({ length: 90 }, () => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.9,
      duration: 2.2 + Math.random() * 1.8,
      color: COLOR_HEX[COLORS[Math.floor(Math.random() * COLORS.length)]],
      x: Math.random() * 240 - 120,
      rotation: 360 + Math.random() * 720,
      width: 6 + Math.random() * 6,
    })));
  }, [game.winnerId]);

  useEffect(() => {
    if (!myTurn || !game.drawn || playable.size > 0) return;
    const timer = window.setTimeout(() => send({ type: "pass" }), 750);
    return () => window.clearTimeout(timer);
  }, [myTurn, game.drawn, playable.size, send]);

  const playCard = (cardId: number, color?: Color) => {
    send(color ? { type: "play", cardId, color } : { type: "play", cardId });
    setWildCardId(null);
    setSelected(-1);
  };

  const attemptPlay = (index: number, keepSelected: boolean) => {
    if (!myTurn || choosingColor || paused) return;
    const card = hand[index];
    if (!card) return;
    if (!playable.has(card.id)) {
      setShake((current) => ({ id: card.id, n: (current?.n ?? 0) + 1 }));
      return;
    }
    if (card.color === "wild" && hand.length > 1) {
      setWildCardId(card.id);
      return;
    }
    playCard(card.id, card.color === "wild" ? "red" : undefined);
    if (keepSelected) setSelected(-1);
  };

  const onHandTap = (index: number, pointer: string) => {
    if (pointer === "mouse") {
      attemptPlay(index, false);
      return;
    }
    const count = hand.length;
    const available = size.width - cardSize - 24;
    const step = count > 1 ? Math.min(cardSize * 0.78, available / (count - 1)) : 0;
    const dense = step < cardSize * 0.42;
    if (!dense || selected === index) attemptPlay(index, false);
    else setSelected(index);
  };

  const handleDrawPile = () => {
    if (!myTurn) return;
    send(game.drawn ? { type: "pass" } : { type: "draw" });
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

  const lastByIndex = game.players.findIndex((player) => player.id === game.lastById);
  const fromVector = (playerIndex: number) => {
    if (playerIndex < 0) return [0, -size.height * 0.38];
    if (playerIndex === playerIndexLocal) return [0, size.height * 0.34];
    const opponentSeat = positions.find((seat) => seat.seatIndex === playerIndex);
    if (opponentSeat?.place === "left") return [-size.width * 0.38, 0];
    if (opponentSeat?.place === "right") return [size.width * 0.38, 0];
    return [0, -size.height * 0.34];
  };
  const playerIndexLocal = playerIndex;
  const peekHands = peekPending ? game.peekHands : null;
  const discardShown = game.discard.slice(-5);
  const lastDiscardIndex = game.discard.length - 1;
  const topOpening = game.turn === 0 && game.discard.length === 1;

  return (
    <div className="app relative" style={{ ["--accent" as string]: accent, height: "100dvh" } as CSSProperties} onContextMenu={(event) => event.preventDefault()}>
      <div className="felt" />
      <div className="vignette" />
      {powerAnimationKey > 0 && <PowerCardAnimation key={powerAnimationKey} onComplete={() => setPowerAnimationKey(0)} />}

      <div className="relative z-10 flex h-full flex-col">
        <div className="hud">
          <button className="hud-btn" aria-label="Pause multiplayer view" onClick={() => setPaused(true)}>⏸</button>
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center leading-tight">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/55">Room {room.code} · {connected ? "LIVE" : "RECONNECTING"}</div>
            <div className="text-center font-display text-lg sm:text-xl">{choosingOpeningColor ? "Choose the opening colour" : peekPending ? `Secret peek · ${peekSeconds}s` : game.currentPlayerId === viewerId ? game.drawn ? "Play it — or pass" : "Your turn" : `${currentPlayer?.name ?? "Player"} is thinking…`}</div>
          </div>
          <button className="hud-btn" aria-label="Leave room" onClick={onLeave}>⌂</button>
        </div>

        {peekPending && game.peekHands && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#10071deF] p-4 backdrop-blur-md">
            <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-purple-200/40 bg-[#1a0d2e] p-5 shadow-2xl shadow-purple-950/60">
              <div className="mb-5 text-center">
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-purple-200">Incognito peek · {peekSeconds}s</p>
                <h2 className="mt-1 font-display text-3xl text-white">Remember what you see</h2>
                <p className="mt-1 text-sm text-white/60">Only you can see these hands.</p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {Object.entries(game.peekHands).map(([playerId, cards]) => (
                  <section key={playerId} className="rounded-2xl border border-white/10 bg-black/20 p-3">
                    <h3 className="mb-2 text-center font-bold">{game.players.find((player) => player.id === playerId)?.name ?? "Opponent"} · {cards.length} cards</h3>
                    <div className="flex flex-wrap justify-center gap-1">{sortHand(cards).map((card) => <Card key={card.id} card={card} size={Math.min(52, cardSize * 0.62)} />)}</div>
                  </section>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="table-arena relative flex min-h-0 flex-1 items-center justify-center">
          {positions.map(({ player, place, paletteIndex }) => (
            <MultiplayerOpponentSeat
              key={player.id}
              player={player}
              count={player.handCount}
              active={player.id === game.currentPlayerId && game.winnerId == null}
              position={place}
              cardSize={cardSize}
              compact={compactSeats}
              dealer={player.isDealer}
              revealedHand={peekHands?.[player.id]}
              paletteIndex={paletteIndex}
            />
          ))}
          <div className="table-center flex flex-col items-center justify-center" style={{ transform: `translateY(${tableWidth * 0.55}px)` }}>
            <div className="table-core" style={{ width: tableWidth * coreWidthScale, height: tableWidth * coreHeightScale, transform: `translateY(${tableWidth * 0.35}px)` }}>
              <div className="pointer-events-none absolute left-1/2 top-1/2" style={{ width: tableWidth * ringWidthScale, height: tableWidth * ringHeightScale, marginLeft: -(tableWidth * ringWidthScale) / 2, marginTop: -(tableWidth * ringHeightScale) / 2, transform: game.direction === 1 ? "none" : "scaleX(-1)" }}>
                <svg viewBox="0 0 100 100" className="ring-spin h-full w-full" fill="none" stroke={accent} strokeWidth="1.6" strokeLinecap="round" opacity="0.55">
                  <path d="M50 6 A44 44 0 0 1 94 50" /><path d="M50 94 A44 44 0 0 1 6 50" /><path d="M88 44 L94 51 L100 44" strokeLinejoin="round" /><path d="M12 56 L6 49 L0 56" strokeLinejoin="round" />
                </svg>
              </div>

              <div
                className={`pile-wrap draw-pile ${mustDraw || (myTurn && game.drawn) ? "needs" : ""}`}
                style={{ width: tableWidth, height: tableWidth * 1.5, left: "50%", top: "50%", translate: `${-tableWidth - pileGap / 2}px ${-tableWidth * 0.75}px` }}
                onClick={handleDrawPile}
                role="button"
                tabIndex={0}
                aria-label={game.drawn ? "Pass turn" : "Draw pile"}
                onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") handleDrawPile(); }}
              >
                {[2, 1, 0].map((index) => <div key={index} className="absolute left-0 top-0" style={{ transform: `translate(${-index * 2}px, ${-index * 2}px)` }}><CardBack size={tableWidth} /></div>)}
                <div className="pile-count">{game.drawCount}</div>
                {myTurn && game.drawn && <div className="pass-tag">PASS ⏭</div>}
                {mustDraw && <div className="pass-tag">DRAW</div>}
              </div>

              <div className="pile-wrap discard-pile" style={{ width: tableWidth, height: tableWidth * 1.5, left: "50%", top: "50%", translate: `${pileGap / 2}px ${-tableWidth * 0.75}px` }}>
                <div className="pile-glow" style={{ boxShadow: `0 0 ${tableWidth * 0.5}px ${tableWidth * 0.12}px ${accent}` }} />
                {discardShown.map((card) => {
                  const isTop = card.id === top?.id;
                  const source = isTop ? fromVector(lastByIndex) : [0, 0];
                  const discardIndex = game.discard.indexOf(card);
                  const isOpening = isTop && discardIndex === lastDiscardIndex && topOpening;
                  return (
                    <div
                      key={card.id}
                      className={`pcard ${isTop && !isOpening && game.turn > 0 ? "land" : ""} ${isOpening ? "opening-deal" : ""}`}
                      style={{ ["--r" as string]: `${((card.id * 37) % 21) - 10}deg`, ["--ox" as string]: `${((card.id * 53) % 13) - 6}px`, ["--oy" as string]: `${((card.id * 29) % 11) - 5}px`, ["--fx" as string]: `${source[0]}px`, ["--fy" as string]: `${source[1]}px`, ["--fr" as string]: `${((card.id * 17) % 61) - 30}deg`, ["--deal-x" as string]: `${-tableWidth - pileGap}px` } as CSSProperties}
                    >
                      {isOpening ? <div className="opening-card-flip" style={{ fontSize: tableWidth }}><CardBack size={tableWidth} /><Card card={card} size={tableWidth} /></div> : <Card card={card} size={tableWidth} />}
                    </div>
                  );
                })}
                {burst?.cardId === top?.id && (
                  <div className="burst">
                    {burst.parts.map((part, index) => <i key={index} className="spark" style={{ ["--dx" as string]: `${part.dx}px`, ["--dy" as string]: `${part.dy}px`, ["--sr" as string]: `${part.rotation}deg`, width: part.size, height: part.size, background: part.color } as CSSProperties} />)}
                  </div>
                )}
              </div>
            </div>
            <div className={`status ${myTurn ? "mine" : ""}`} style={{ marginTop: tableWidth * 0.28, transform: `translateY(-${tableWidth * 0.1}px)` }}>
              <span className="status-dot" style={{ background: accent }} />{status}
            </div>
          </div>
        </div>

        <div className="player-hand-wrap relative pb-[max(env(safe-area-inset-bottom),6px)]">
          <div className={`local-player-seat ${myTurn ? "active" : ""}`} style={{ ["--ac" as string]: "#f6c910", left: "50%", transform: "translateX(-50%)" } as CSSProperties}>
            <div className="avatar" style={{ background: "#f6c910", color: "#24142e" }}>🙂</div>
            <div className="local-player-meta">
              <div className="seat-name">{me?.name ?? "You"}</div>
              <div className="seat-count"><span key={hand.length} className="count-badge">{hand.length}</span>{hand.length === 1 && <span className="final-card-tag">FINAL</span>}</div>
            </div>
            {me?.isDealer && <span className="dealer-tag">DEALER</span>}
          </div>
          <div className={`player-hand-cards ${colorChoiceOpen ? "color-choice-open" : ""}`} style={{ width: handWidth, marginInline: "auto", paddingBottom: 48 }}>
            <Hand
              hand={hand}
              playable={playable}
              myTurn={myTurn}
              choosingColor={colorChoiceOpen}
              sel={selected >= hand.length ? hand.length - 1 : selected}
              cw={cardSize}
              width={handWidth}
              dealing={false}
              dealingIds={dealingIds}
              shake={shake}
              onTap={onHandTap}
              onMouseMove={() => { if (selected >= 0) setSelected(-1); }}
            />
          </div>
        </div>
      </div>

      {visibleNotice && (
        <div key={visibleNotice.id} className="banner" style={{ ["--bc" as string]: visibleNotice.color } as CSSProperties}>
          <div className="banner-text">{visibleNotice.text}</div>
        </div>
      )}
      {confetti.length > 0 && (
        <div className="confetti">
          {confetti.map((piece, index) => <i key={index} style={{ left: `${piece.left}%`, background: piece.color, width: piece.width, height: piece.width * 1.6, animationDelay: `${piece.delay}s`, animationDuration: `${piece.duration}s`, ["--cx" as string]: `${piece.x}px`, ["--cr" as string]: `${piece.rotation}deg` } as CSSProperties} />)}
        </div>
      )}
      {error && <div className="fixed bottom-4 left-1/2 z-[88] w-[min(92vw,560px)] -translate-x-1/2 rounded-xl bg-red-500/90 p-3 text-center text-sm font-bold text-white shadow-xl">{error}</div>}

      {paused && (
        <div className="absolute inset-0 z-[95] flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
          <div className="pop-in w-full max-w-sm rounded-3xl border-2 border-white/20 bg-[#1a0d2e] p-6 text-center shadow-2xl">
            <h2 className="mb-2 font-display text-4xl tracking-wide text-yellow-300">PAUSED</h2>
            <p className="mb-5 text-sm leading-relaxed text-white/60">Your multiplayer room keeps running while this view is paused.</p>
            <div className="flex flex-col gap-3">
              <button className="btn btn-primary" autoFocus onClick={() => setPaused(false)}>▶ Resume</button>
              <button className="btn btn-ghost" onClick={onLeave}>⌂ Leave room</button>
            </div>
          </div>
        </div>
      )}

      {game.winnerId && (
        <div className="absolute inset-0 z-[96] flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
          <div className="pop-in w-full max-w-sm rounded-3xl border-2 border-white/20 bg-[#1a0d2e] p-6 text-center shadow-2xl">
            <h2 className={`mb-2 font-display text-4xl tracking-wide ${game.winnerId === viewerId ? "text-yellow-300" : "text-red-300"}`}>{game.winnerId === viewerId ? "YOU WIN!" : `${game.players.find((player) => player.id === game.winnerId)?.name ?? "A player"} WINS`}</h2>
            <p className="mb-5 text-sm text-white/60">Match complete · no score table in multiplayer</p>
            <button className="btn btn-primary w-full" onClick={onLeave}>Return to menu</button>
          </div>
        </div>
      )}

      {powerTargetId != null && (
        <div className="fixed inset-0 z-[96] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/20 bg-[#1a0d2e] p-5 shadow-2xl">
            <h2 className="mb-2 text-center font-display text-2xl text-white">Choose a hand to swap</h2>
            <p className="mb-4 text-center text-sm text-white/65">This uses your turn.</p>
            <div className="grid gap-2">
              {opponents.map((player) => (
                <button key={player.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 font-bold hover:bg-white/10" onClick={() => { send({ type: "use-power", powerCardId: powerTargetId, targetPlayerId: player.id }); setPowerTargetId(null); }}>
                  <span>{player.name}</span><span className="text-xs text-white/60">{player.handCount} cards</span>
                </button>
              ))}
            </div>
            <button className="btn btn-ghost mt-4 w-full" onClick={() => setPowerTargetId(null)}>Cancel</button>
          </div>
        </div>
      )}

      {choosingColor && (
        <ColorPicker
          colors={powerColorId != null ? COLORS.filter((color) => hand.some((card) => card.color === color)) : COLORS}
          onPick={(color) => {
            if (powerColorId != null) {
              send({ type: "use-power", powerCardId: powerColorId, color });
              setPowerColorId(null);
            } else if (choosingOpeningColor) {
              send({ type: "choose-color", color });
            } else if (wildCardId != null) {
              playCard(wildCardId, color);
            }
          }}
        />
      )}

      {game.winnerId == null && !paused && !choosingColor && powerTargetId == null && (
        <PowerCardTray
          cards={game.powerCards.map((power) => {
            const info = POWER_CARD_INFO[power.kind];
            const disabled = !myTurn || info.automatic
              || (power.kind === "replace-draw-fours" && !game.drawFourSwapAvailable)
              || (power.kind === "shuffle-opponent-hands" && game.players.length < 3)
              || (power.kind === "clear-color" && !COLORS.some((color) => hand.some((card) => card.color === color)))
              || (power.kind.startsWith("convert-to-") && !hand.some((card) => card.kind === "num"));
            return { id: power.id, name: info.name, description: info.description, disabled, onUse: () => activatePower(power.id) };
          })}
        />
      )}
    </div>
  );
}
