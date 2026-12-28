import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  COLORS,
  COLOR_HEX,
  PLAYER_NAMES,
  POWER_CARD_INFO,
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
  sortHand,
  topCard,
  usePowerCard,
  type Card as CardT,
  type Color,
  type Game,
  type GEvent,
} from "../game/logic";
import { addScore, clearScores, getMuted, getName, loadScores, setMutedStore, setName as storeName, type ScoreEntry } from "../game/storage";
import { sanitizePlayerName } from "../game/names";
import { buzz, setMuted as audioMuted, sfx, unlock } from "../game/audio";
import { Card, CardBack } from "./Card";
import { Hand } from "./Hand";
import { PowerCardTray } from "./PowerCardTray";
import { PowerCardAnimation } from "./PowerCardAnimation";
import { ColorPicker, HowToPlayScreen, OverScreen, PauseScreen, StartScreen } from "./Screens";
import { MultiplayerFlow } from "./MultiplayerFlow";

type Screen = "menu" | "play" | "over";

interface Fx {
  id: number;
  kind: "burst" | "score" | "ghost" | "confetti";
  [k: string]: any;
}
interface Banner {
  id: number;
  text: string;
  color: string;
}

const AVATARS = ["🙂", "🦊", "🤖", "🐙"];
const AV_COLORS = ["#f6c910", "#e5312b", "#1664d6", "#2fa62b"];

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function Score({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const first = useRef(true);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const from = shown.current;
    const el = ref.current;
    if (el && !first.current) {
      el.classList.remove("bump");
      void el.offsetWidth;
      el.classList.add("bump");
    }
    first.current = false;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 550);
      const v = Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3)));
      shown.current = v;
      if (ref.current) ref.current.textContent = v.toLocaleString();
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <span ref={ref} className="inline-block tabular-nums">
      0
    </span>
  );
}

type OpponentPosition = "top" | "left" | "right";

function OpponentSeat({
  player,
  count,
  active,
  position,
  cardSize,
  compact,
  dealer,
  revealedHand,
}: {
  player: number;
  count: number;
  active: boolean;
  position: OpponentPosition;
  cardSize: number;
  compact: boolean;
  dealer: boolean;
  revealedHand?: CardT[];
}) {
  const visibleCount = revealedHand ? revealedHand.length : Math.min(count, 10);
  const mid = (visibleCount - 1) / 2;
  const cardStep = cardSize * (position === "top" ? 0.35 : compact ? 0.14 : 0.28);
  const fanSpan = cardSize + Math.max(0, visibleCount - 1) * cardStep;
  const fanStyle =
    position === "top"
      ? { width: fanSpan, height: cardSize * 1.65 }
      : { width: cardSize * 1.5, height: fanSpan };

  return (
    <div className={`opponent-seat seat-${position} ${active ? "active" : ""}`} style={{ ["--ac" as any]: AV_COLORS[player] }}>
      <div className="seat-profile">
        <div className="avatar" style={{ background: AV_COLORS[player] }}>
          {AVATARS[player]}
        </div>
        <div className="seat-profile-text">
          <div className="seat-name">{PLAYER_NAMES[player]}</div>
          <div className="seat-count">
            <span key={count} className="count-badge">
              {count}
            </span>
            {count === 1 && <span className="uno-tag">UNO</span>}
          </div>
        </div>
        {dealer && <span className="dealer-tag">DEALER</span>}
      </div>
      <div className={`seat-fan ${position === "top" ? "seat-fan-top" : "seat-fan-side"}`} style={fanStyle}>
        {Array.from({ length: visibleCount }, (_, i) => {
          const topAngle = (i - mid) * 1.5;
          return (
            <div
              key={i}
              className="seat-card"
              style={
                position === "top"
                  ? { left: i * cardStep, top: Math.abs(i - mid) * cardSize * 0.045, transform: `rotate(${topAngle}deg)` }
                  : {
                      left: cardSize * 0.25,
                      top: i * cardStep - cardSize * 0.25,
                      transform: `rotate(${position === "left" ? -90 : 90}deg)`,
                    }
              }
            >
              {revealedHand?.[i] ? <Card card={revealedHand[i]} size={cardSize} /> : <CardBack size={cardSize} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function GameApp() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [showMultiplayer, setShowMultiplayer] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [paused, setPaused] = useState(false);
  const [g, setG] = useState<Game>(() => newGame());
  const [name, setNameState] = useState(() => sanitizePlayerName(getName()));
  const [muted, setMutedState] = useState(() => getMuted());
  const [scores, setScores] = useState<ScoreEntry[]>(() => loadScores());
  const [result, setResult] = useState<{ id: string; rank: number }>({ id: "", rank: 0 });
  const [matchId, setMatchId] = useState(0);
  const [sel, setSel] = useState(-1);
  const [picker, setPicker] = useState<CardT | null>(null);
  const [powerColorId, setPowerColorId] = useState<number | null>(null);
  const [powerTargetId, setPowerTargetId] = useState<number | null>(null);
  const [powerAnimationKey, setPowerAnimationKey] = useState(0);
  const [peekClock, setPeekClock] = useState(Date.now());
  const [shake, setShake] = useState<{ id: number; n: number } | null>(null);
  const [fx, setFx] = useState<Fx[]>([]);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [armed, setArmed] = useState(false);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });

  const gRef = useRef(g);
  gRef.current = g;
  const fxId = useRef(1);
  const rootRef = useRef<HTMLDivElement>(null);
  const prevCur = useRef(0);

  /* ---------- sizing ---------- */
  useEffect(() => {
    let raf = 0;
    const f = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setSize({ w: window.innerWidth, h: window.innerHeight }));
    };
    window.addEventListener("resize", f);
    window.addEventListener("orientationchange", f);
    return () => {
      window.removeEventListener("resize", f);
      window.removeEventListener("orientationchange", f);
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    if (!g.peek) return;
    const timer = window.setInterval(() => setPeekClock(Date.now()), 60);
    return () => window.clearInterval(timer);
  }, [g.peek]);

  const peekActive = g.peek != null && g.peek.until > peekClock;
  const peekRemaining = peekActive && g.peek ? Math.ceil((g.peek.until - peekClock) / 1000) : 0;
  const small = size.w < 640;
  const compactSeats = size.w < 900;
  const cw = Math.round(clamp(Math.min(size.h * 0.105, small ? size.w * 0.14 : 120), 44, 104));
  const tw = cw;
  const tableCoreWidthScale = small ? 2.4 : 6.2;
  const tableCoreHeightScale = small ? 3 : 5.4;
  const ringWidthScale = small ? 4.4 : 5.8;
  const ringHeightScale = small ? 3 : 3.8;
  const pileGap = tw * 0.22;
  const handGutter = small ? 54 : clamp(size.w * 0.12, 120, 170);
  const handWidth = Math.max(0, size.w - handGutter * 2);

  /* ---------- helpers ---------- */
  useEffect(() => {
    audioMuted(muted);
    setMutedStore(muted);
  }, [muted]);

  const commit = useCallback((n: Game) => {
    gRef.current = n;
    if (n.peek) setPeekClock(Date.now());
    setG(n);
  }, []);

  const addFx = useCallback((items: Omit<Fx, "id">[], ttl: number) => {
    const withIds = items.map((i) => ({ ...i, id: fxId.current++ })) as Fx[];
    setFx((f) => [...f, ...withIds]);
    const ids = new Set(withIds.map((i) => i.id));
    window.setTimeout(() => setFx((f) => f.filter((x) => !ids.has(x.id))), ttl);
  }, []);

  const showBanner = useCallback((text: string, color = "#f6c910") => {
    setBanner({ id: fxId.current++, text, color });
  }, []);

  const kick = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    el.classList.remove("kick");
    void el.offsetWidth;
    el.classList.add("kick");
  }, []);

  /* ---------- game event feedback ---------- */
  useEffect(() => {
    const evs: GEvent[] = g.events;
    if (screen === "menu") return;
    let lastKind = "";
    for (const e of evs) {
      switch (e.t) {
        case "play": {
          lastKind = e.card.kind;
          const col = e.card.color === "wild" ? null : COLOR_HEX[e.card.color];
          const parts = Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2 + rnd(-0.2, 0.2);
            const d = rnd(40, 90) * (cw / 70 + 0.3);
            return {
              dx: Math.cos(a) * d,
              dy: Math.sin(a) * d,
              c: col ?? COLOR_HEX[COLORS[i % COLORS.length]],
              s: rnd(5, 10),
              r: rnd(0, 360),
            };
          });
          addFx([{ kind: "burst", parts }], 750);
          if (e.by === 0) {
            sfx.play(e.combo);
            buzz(10);
            const txt = `+${e.pts}`;
            addFx([{ kind: "score", text: txt, sub: e.combo >= 2 ? `COMBO ×${e.combo}` : e.quick ? "QUICK!" : "" }], 1000);
          } else sfx.oppPlay();
          if (e.card.kind === "wild" || e.card.kind === "w4") sfx.wild();
          break;
        }
        case "skip":
          if (lastKind === "skip") {
            sfx.skip();
            showBanner("SKIP!", "#f6c910");
            if (e.who === 0) buzz([30, 40, 30]);
          }
          break;
        case "reverse":
          sfx.reverse();
          showBanner("REVERSE!", "#1664d6");
          break;
        case "draw":
          if (e.forced) {
            sfx.heavy();
            showBanner(`+${e.count}`, "#e5312b");
            if (e.who === 0) {
              kick();
              buzz([60, 30, 60]);
            }
          } else sfx.draw();
          if (e.who !== 0) {
            const dx = (e.who - 2) * (size.w / 3) + tw * 0.5 + 14;
            const dy = -size.h * 0.3;
            addFx(
              Array.from({ length: Math.min(e.count, 4) }, (_, i) => ({ kind: "ghost", dx, dy, delay: i * 90 })),
              900
            );
          }
          break;
        case "uno":
          sfx.uno();
          showBanner("UNO!", "#e5312b");
          if (e.by !== 0) buzz(30);
          break;
        case "reshuffle":
          showBanner("RESHUFFLE", "#8b5cf6");
          break;
        case "hands-swapped":
          showBanner(e.automatic ? "UNO AMBUSH!" : "HAND EXCHANGE!", "#c084fc");
          break;
        case "win":
          if (e.by === 0) {
            sfx.win();
            buzz([40, 40, 40, 40, 120]);
            addFx(
              [
                {
                  kind: "confetti",
                  pieces: Array.from({ length: 90 }, () => ({
                    l: rnd(0, 100),
                    d: rnd(0, 0.9),
                    t: rnd(2.2, 4),
                    c: COLOR_HEX[COLORS[Math.floor(rnd(0, COLORS.length))]],
                    x: rnd(-120, 120),
                    r: rnd(360, 1080),
                    w: rnd(6, 12),
                  })),
                },
              ],
              5000
            );
            showBanner("YOU WIN!", "#f6c910");
          } else {
            sfx.lose();
            showBanner(`${PLAYER_NAMES[e.by]} WINS`, "#e5312b");
          }
          break;
      }
    }
    if (g.cur === 0 && prevCur.current !== 0 && g.winner == null && g.tick > 0) sfx.turn();
    prevCur.current = g.cur;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.tick, matchId]);

  useEffect(() => {
    if (!banner) return;
    const t = window.setTimeout(() => setBanner((b) => (b && b.id === banner.id ? null : b)), 1000);
    return () => clearTimeout(t);
  }, [banner]);

  /* ---------- AI ---------- */
  useEffect(() => {
    if (screen !== "play" || paused || g.winner != null || g.cur === 0) return;
    const turnDelay = g.drew ? 620 : g.tick <= 1 ? 900 : 860;
    const peekDelay = g.peek && g.peek.until > Date.now() ? g.peek.until - Date.now() + 40 : 0;
    const delay = Math.max(turnDelay, peekDelay);
    const t = window.setTimeout(() => commit(aiStep(gRef.current)), delay);
    return () => clearTimeout(t);
  }, [g.tick, g.cur, g.winner, g.drew, paused, screen, commit]);

  /* ---------- auto pass after fruitless draw ---------- */
  useEffect(() => {
    if (screen !== "play" || paused || g.winner != null || g.cur !== 0 || !g.drew) return;
    if (playableIds(g).size > 0) return;
    const t = window.setTimeout(() => {
      const cur = gRef.current;
      if (cur.cur === 0 && cur.drew) commit(passTurn(cur, 0));
    }, 750);
    return () => clearTimeout(t);
  }, [g, paused, screen, commit]);

  /* ---------- match end ---------- */
  useEffect(() => {
    if (screen !== "play" || g.winner == null) return;
    const t = window.setTimeout(() => {
      const entry: ScoreEntry = {
        id: `${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
        name: sanitizePlayerName(name) || "Player",
        score: g.score,
        win: g.winner === 0,
        left: g.hands[0].length,
        turns: g.turns,
        date: Date.now(),
      };
      const { list, rank } = addScore(entry);
      setScores(list);
      setResult({ id: entry.id, rank });
      setScreen("over");
    }, 1900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.winner, screen]);

  /* ---------- flow ---------- */
  const startMatch = useCallback(() => {
    unlock();
    sfx.click();
    const n = sanitizePlayerName(name) || "Player";
    setNameState(n);
    storeName(n);
    const ng = newGame();
    gRef.current = ng;
    setG(ng);
    setMatchId((m) => m + 1);
    setSel(-1);
    setPicker(null);
    setPowerColorId(null);
    setPowerTargetId(null);
    setPeekClock(Date.now());
    setFx([]);
    setBanner(null);
    setPaused(false);
    setArmed(false);
    prevCur.current = 0;
    setScreen("play");
  }, [name]);

  const toMenu = useCallback(() => {
    sfx.click();
    setScreen("menu");
    setPaused(false);
    setPicker(null);
    setScores(loadScores());
  }, []);

  const pause = useCallback(() => {
    if (screen !== "play" || gRef.current.winner != null) return;
    setPicker(null);
    setPaused(true);
    sfx.click();
  }, [screen]);
  const resume = useCallback(() => {
    gRef.current.turnStart = Date.now();
    setPaused(false);
    sfx.click();
  }, []);

  useEffect(() => {
    const h = () => {
      if (document.hidden) setPaused((p) => (screen === "play" && gRef.current.winner == null ? true : p));
    };
    document.addEventListener("visibilitychange", h);
    return () => document.removeEventListener("visibilitychange", h);
  }, [screen]);

  /* ---------- human actions ---------- */
  const myHand = useMemo(() => sortHand(g.hands[0]), [g.hands[0]]);
  const playable = useMemo(() => playableIds(g), [g]);
  const myTurn = screen === "play" && !paused && !peekActive && g.cur === 0 && g.pendingColorFor !== 0 && g.winner == null;
  const colorChoiceOpen = screen === "play" && !paused && (picker != null || g.pendingColorFor === 0 || powerColorId != null);
  const selIdx = sel >= myHand.length ? myHand.length - 1 : sel;

  const badTap = useCallback((id: number) => {
    sfx.bad();
    buzz(25);
    setShake((s) => ({ id, n: (s?.n ?? 0) + 1 }));
  }, []);

  const doPlay = useCallback(
    (c: CardT, color: Color | undefined, keepSel: boolean) => {
      const cur = gRef.current;
      if (cur.cur !== 0 || cur.winner != null) return;
      setPicker(null);
      if (!keepSel) setSel(-1);
      commit(playCard(cur, 0, c.id, color));
    },
    [commit]
  );

  const attemptPlay = useCallback(
    (idx: number, keepSel: boolean) => {
      const cur = gRef.current;
      if (screen !== "play" || paused || peekActive || picker || cur.pendingColorFor === 0 || cur.cur !== 0 || cur.winner != null) return;
      const hand = sortHand(cur.hands[0]);
      const c = hand[idx];
      if (!c) return;
      if (!canPlay(c, topCard(cur), cur.color, cur.hands[0])) return badTap(c.id);
      if (c.color === "wild" && hand.length > 1) {
        setPicker(c);
        return;
      }
      doPlay(c, "red", keepSel);
    },
    [screen, paused, peekActive, picker, badTap, doPlay]
  );

  const activatePowerCard = useCallback((powerCardId: number) => {
    const cur = gRef.current;
    if (!canUsePowerCard(cur, 0, powerCardId)) return;
    const card = cur.powerHands[0].find((power) => power.id === powerCardId);
    if (!card) return;
    sfx.click();
    if (POWER_CARD_INFO[card.kind].selection === "color") {
      setPowerColorId(card.id);
      return;
    }
    if (POWER_CARD_INFO[card.kind].selection === "player") {
      setPowerTargetId(card.id);
      return;
    }
    if (card.kind === "shuffle-opponent-hands") setPowerAnimationKey((key) => key + 1);
    commit(usePowerCard(cur, 0, card.id));
  }, [commit]);

  const humanDraw = useCallback(() => {
    const cur = gRef.current;
    if (screen !== "play" || paused || peekActive || picker || cur.pendingColorFor === 0 || cur.cur !== 0 || cur.winner != null) return;
    if (cur.drew) {
      sfx.click();
      commit(passTurn(cur, 0));
      return;
    }
    const n = drawTurn(cur, 0);
    commit(n);
  }, [screen, paused, peekActive, picker, commit]);

  const onTap = useCallback(
    (idx: number, pointer: string) => {
      if (pointer === "mouse") return attemptPlay(idx, false);
      const hand = sortHand(gRef.current.hands[0]);
      const n = hand.length;
      const avail = size.w - cw - 24;
      const step = n > 1 ? Math.min(cw * 0.78, avail / (n - 1)) : 0;
      const dense = step < cw * 0.42;
      if (!dense || sel === idx) return attemptPlay(idx, false);
      sfx.click();
      setSel(idx);
    },
    [attemptPlay, size.w, cw, sel]
  );

  /* ---------- derived view ---------- */
  const top = topCard(g);
  const accent = COLOR_HEX[g.color];
  const mustDraw = myTurn && !g.drew && playable.size === 0;
  const peekedSeats = new Set(peekActive && g.peek?.owner === 0 ? g.peek.targets : []);
  const status =
    g.winner != null
      ? ""
      : g.pendingColorFor === 0
        ? "CHOOSE A COLOUR"
        : peekActive && g.peek?.owner === 0
          ? `SECRET PEEK · ${peekRemaining}s`
          : g.cur === 0
        ? g.drew
          ? playable.size
            ? "Play it — or pass"
            : "No match — passing…"
          : playable.size
            ? "YOUR TURN"
            : "No match — draw a card!"
        : `${PLAYER_NAMES[g.cur]} is thinking…`;

  const discardShown = g.discard.slice(-5);
  const lastIdx = g.discard.length - 1;
  const fromVec = (by: number) => {
    if (by < 0) return [0, -size.h * 0.4];
    if (by === 0) return [0, size.h * 0.34];
    if (by === 1) return [-size.w * 0.38, 0];
    if (by === 3) return [size.w * 0.38, 0];
    return [0, -size.h * 0.34];
  };

  return (
    <div
      ref={rootRef}
      className="app"
      style={{ ["--accent" as any]: accent, height: "100dvh" }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="felt" />
      <div className="vignette" />
      {powerAnimationKey > 0 && (
        <PowerCardAnimation key={powerAnimationKey} onComplete={() => setPowerAnimationKey(0)} />
      )}

      {screen !== "menu" && (
        <div key={matchId} className="relative z-10 flex h-full flex-col">
          {/* HUD */}
          <div className="hud">
            <button className="hud-btn" tabIndex={-1} onClick={pause} aria-label="Pause">
              ⏸
            </button>
            <div className="flex flex-1 items-center justify-center gap-3">
              <div className="text-center leading-none">
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/60">Score</div>
                <div className="font-display text-3xl text-yellow-300 sm:text-4xl">
                  <Score value={g.score} />
                </div>
              </div>
              {g.combo >= 2 && (
                <div key={g.combo} className="combo">
                  🔥 ×{g.combo}
                </div>
              )}
            </div>
            <button className="hud-btn" tabIndex={-1} onClick={() => setMutedState((m) => !m)} aria-label="Mute">
              {muted ? "🔇" : "🔊"}
            </button>
            <button
              className={`hud-btn ${armed ? "armed" : ""}`}
              tabIndex={-1}
              aria-label="Restart match"
              onClick={() => {
                if (armed) startMatch();
                else {
                  setArmed(true);
                  window.setTimeout(() => setArmed(false), 2000);
                }
              }}
            >
              {armed ? "Sure?" : "↻"}
            </button>
          </div>

          {peekActive && g.peek?.owner === 0 && (
            <div className="pointer-events-none fixed left-1/2 top-20 z-[70] -translate-x-1/2 rounded-full border border-purple-200/50 bg-[#25123d]/95 px-5 py-2 text-center shadow-[0_0_28px_rgba(177,132,255,0.45)]">
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-200">Incognito peek · {peekRemaining}s</div>
              <div className="text-xs font-bold text-white">Remember what you see</div>
            </div>
          )}
          {/* Table and opponent seats */}
          <div className="table-arena relative flex min-h-0 flex-1 items-center justify-center">
            <OpponentSeat player={2} count={g.hands[2].length} active={g.cur === 2 && g.winner == null} position="top" cardSize={cw} compact={compactSeats} dealer={g.dealer === 2} revealedHand={peekedSeats.has(2) ? g.hands[2] : undefined} />
            <OpponentSeat player={1} count={g.hands[1].length} active={g.cur === 1 && g.winner == null} position="left" cardSize={cw} compact={compactSeats} dealer={g.dealer === 1} revealedHand={peekedSeats.has(1) ? g.hands[1] : undefined} />
            <OpponentSeat player={3} count={g.hands[3].length} active={g.cur === 3 && g.winner == null} position="right" cardSize={cw} compact={compactSeats} dealer={g.dealer === 3} revealedHand={peekedSeats.has(3) ? g.hands[3] : undefined} />
            <div className="table-center flex flex-col items-center justify-center" style={{ transform: `translateY(${tw * 0.55}px)` }}>
              <div
                className="table-core"
                style={{ width: tw * tableCoreWidthScale, height: tw * tableCoreHeightScale, transform: `translateY(${tw * 0.35}px)` }}
              >
                {/* direction ring */}
                <div
                  className="pointer-events-none absolute left-1/2 top-1/2"
                  style={{
                    width: tw * ringWidthScale,
                    height: tw * ringHeightScale,
                    marginLeft: -(tw * ringWidthScale) / 2,
                    marginTop: -(tw * ringHeightScale) / 2,
                    transform: g.dir === 1 ? "none" : "scaleX(-1)",
                  }}
                >
                  <svg viewBox="0 0 100 100" className="ring-spin h-full w-full" fill="none" stroke={accent} strokeWidth="1.6" strokeLinecap="round" opacity="0.55">
                    <path d="M50 6 A44 44 0 0 1 94 50" />
                    <path d="M50 94 A44 44 0 0 1 6 50" />
                    <path d="M88 44 L94 51 L100 44" strokeLinejoin="round" />
                    <path d="M12 56 L6 49 L0 56" strokeLinejoin="round" />
                  </svg>
                </div>

                {/* draw pile */}
                <div
                  className={`pile-wrap draw-pile ${mustDraw || (myTurn && g.drew) ? "needs" : ""}`}
                  style={{
                    width: tw,
                    height: tw * 1.5,
                    left: "50%",
                    top: "50%",
                    translate: `${-tw - pileGap / 2}px ${-tw * 0.75}px`,
                  }}
                  onClick={() => {
                    humanDraw();
                  }}
                  role="button"
                  tabIndex={-1}
                  aria-label="Draw pile"
                >
                  {[2, 1, 0].map((i) => (
                    <div key={i} className="absolute left-0 top-0" style={{ transform: `translate(${-i * 2}px, ${-i * 2}px)` }}>
                      <CardBack size={tw} />
                    </div>
                  ))}
                  <div className="pile-count">{g.draw.length}</div>
                  {myTurn && g.drew && <div className="pass-tag">PASS ⏭</div>}
                  {mustDraw && <div className="pass-tag">DRAW</div>}
                  {fx
                    .filter((f) => f.kind === "ghost")
                    .map((f) => (
                      <div
                        key={f.id}
                        className="ghost"
                        style={{ ["--tx" as any]: `${f.dx}px`, ["--ty" as any]: `${f.dy}px`, animationDelay: `${f.delay}ms` }}
                      >
                        <CardBack size={tw * 0.6} />
                      </div>
                    ))}
                </div>

                {/* discard pile */}
                <div
                  className="pile-wrap discard-pile"
                  style={{ width: tw, height: tw * 1.5, left: "50%", top: "50%", translate: `${pileGap / 2}px ${-tw * 0.75}px` }}
                >
                  <div className="pile-glow" style={{ boxShadow: `0 0 ${tw * 0.5}px ${tw * 0.12}px ${accent}` }} />
                  {discardShown.map((c) => {
                    const isTop = c.id === top.id;
                    const [fx0, fy0] = isTop ? fromVec(g.lastBy) : [0, 0];
                    const ci = g.discard.indexOf(c);
                    const isOpeningCard = isTop && ci === lastIdx && g.lastBy === -1;
                    const r = ((c.id * 37) % 21) - 10;
                    const ox = ((c.id * 53) % 13) - 6;
                    const oy = ((c.id * 29) % 11) - 5;
                    return (
                      <div
                        key={c.id}
                        className={`pcard ${isTop && ci === lastIdx && g.lastBy !== -1 ? "land" : ""} ${isOpeningCard ? "opening-deal" : ""}`}
                        style={{
                          ["--r" as any]: `${r}deg`,
                          ["--ox" as any]: `${ox}px`,
                          ["--oy" as any]: `${oy}px`,
                          ["--fx" as any]: `${fx0}px`,
                          ["--fy" as any]: `${fy0}px`,
                          ["--fr" as any]: `${((c.id * 17) % 61) - 30}deg`,
                          ["--deal-x" as any]: `${-tw - pileGap}px`,
                        }}
                      >
                        {isOpeningCard ? (
                          <div className="opening-card-flip" style={{ fontSize: tw }}>
                            <CardBack size={tw} />
                            <Card card={c} size={tw} />
                          </div>
                        ) : (
                          <Card card={c} size={tw} />
                        )}
                      </div>
                    );
                  })}
                  {fx
                    .filter((f) => f.kind === "burst" || f.kind === "score")
                    .map((f) =>
                      f.kind === "burst" ? (
                        <div key={f.id} className="burst">
                          {f.parts.map((p: any, i: number) => (
                            <i
                              key={i}
                              className="spark"
                              style={{
                                ["--dx" as any]: `${p.dx}px`,
                                ["--dy" as any]: `${p.dy}px`,
                                ["--sr" as any]: `${p.r}deg`,
                                width: p.s,
                                height: p.s,
                                background: p.c,
                              }}
                            />
                          ))}
                        </div>
                      ) : (
                        <div key={f.id} className="floaty">
                          <span>{f.text}</span>
                          {f.sub && <small>{f.sub}</small>}
                        </div>
                      )
                    )}
                </div>
              </div>

              <div
                className={`status ${g.cur === 0 && g.winner == null ? "mine" : ""}`}
                style={{ marginTop: tw * 0.28, transform: `translateY(-${tw * 0.1}px)` }}
              >
                <span className="status-dot" style={{ background: accent }} />
                {status}
              </div>
            </div>
          </div>

          {/* Hand */}
          <div className="player-hand-wrap relative pb-[max(env(safe-area-inset-bottom),6px)]">
            <div
              className={`local-player-seat ${myTurn && g.winner == null ? "active" : ""}`}
              style={{ ["--ac" as any]: AV_COLORS[0], left: "50%", transform: "translateX(-50%)" }}
            >
              <div className="avatar" style={{ background: AV_COLORS[0] }}>
                {AVATARS[0]}
              </div>
              <div className="local-player-meta">
                <div className="seat-name">{name || PLAYER_NAMES[0]}</div>
                <div className="seat-count">
                  <span key={myHand.length} className="count-badge">
                    {myHand.length}
                  </span>
                  {myHand.length === 1 && <span className="uno-tag">UNO</span>}
                </div>
              </div>
              {g.dealer === 0 && <span className="dealer-tag">DEALER</span>}
            </div>
            <div className={`player-hand-cards ${colorChoiceOpen ? "color-choice-open" : ""}`} style={{ width: handWidth, marginInline: "auto", paddingBottom: 48 }}>
              <Hand
                hand={myHand}
                playable={playable}
                myTurn={myTurn}
                choosingColor={colorChoiceOpen}
                sel={selIdx}
                cw={cw}
                width={handWidth}
                dealing={g.tick === 1}
                shake={shake}
                onTap={onTap}
                onMouseMove={() => {
                  if (sel >= 0) {
                    setSel(-1);
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* overlays */}
      {banner && screen === "play" && (
        <div key={banner.id} className="banner" style={{ ["--bc" as any]: banner.color }}>
          <div className="banner-text">{banner.text}</div>
        </div>
      )}
      {fx
        .filter((f) => f.kind === "confetti")
        .map((f) => (
          <div key={f.id} className="confetti">
            {f.pieces.map((p: any, i: number) => (
              <i
                key={i}
                style={{
                  left: `${p.l}%`,
                  background: p.c,
                  width: p.w,
                  height: p.w * 1.6,
                  animationDelay: `${p.d}s`,
                  animationDuration: `${p.t}s`,
                  ["--cx" as any]: `${p.x}px`,
                  ["--cr" as any]: `${p.r}deg`,
                }}
              />
            ))}
          </div>
        ))}

      {powerTargetId != null && (
        <div className="fixed inset-0 z-[96] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/20 bg-[#1a0d2e] p-5 shadow-2xl">
            <h2 className="mb-2 text-center font-display text-2xl text-white">Choose a hand to swap</h2>
            <p className="mb-4 text-center text-sm text-white/65">This uses your turn.</p>
            <div className="grid gap-2">
              {g.hands.map((hand, seat) => seat !== 0 && (
                <button key={seat} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 font-bold hover:bg-white/10" onClick={() => {
                  const next = usePowerCard(gRef.current, 0, powerTargetId, undefined, seat);
                  if (next !== gRef.current) commit(next);
                  setPowerTargetId(null);
                }}>
                  <span>{PLAYER_NAMES[seat]}</span>
                  <span className="text-xs text-white/60">{hand.length} cards</span>
                </button>
              ))}
            </div>
            <button className="btn btn-ghost mt-4 w-full" onClick={() => setPowerTargetId(null)}>Cancel</button>
          </div>
        </div>
      )}

      {colorChoiceOpen && (
        <ColorPicker
          colors={powerColorId == null ? COLORS : getPowerCardColors(g, 0)}
          onPick={(c) => {
            sfx.click();
            if (powerColorId != null) {
              const cur = gRef.current;
              commit(usePowerCard(cur, 0, powerColorId, c));
              setPowerColorId(null);
              setSel(-1);
            } else if (g.pendingColorFor === 0) {
              setSel(-1);
              commit(chooseGameColor(gRef.current, 0, c));
            } else if (picker) doPlay(picker, c, true);
          }}
        />
      )}

      {screen === "play" && !paused && g.winner == null && !picker && powerColorId == null && powerTargetId == null && g.pendingColorFor !== 0 && (
        <PowerCardTray
          cards={g.powerHands[0].map((power) => ({
            id: power.id,
            name: POWER_CARD_INFO[power.kind].name,
            description: POWER_CARD_INFO[power.kind].description,
            disabled: !myTurn || !canUsePowerCard(g, 0, power.id),
            onUse: () => activatePowerCard(power.id),
          }))}
        />
      )}

      {paused && screen === "play" && (
        <PauseScreen
          onResume={resume}
          onRestart={startMatch}
          onQuit={toMenu}
          muted={muted}
          onMute={() => setMutedState((m) => !m)}
        />
      )}

      {screen === "over" && (
        <OverScreen
          game={g}
          name={name || "Player"}
          rank={result.rank}
          scores={scores}
          entryId={result.id}
          onAgain={startMatch}
          onQuit={toMenu}
        />
      )}

      {screen === "menu" && (
        <StartScreen
          name={name}
          setName={setNameState}
          onStart={startMatch}
          onMultiplayer={() => setShowMultiplayer(true)}
          onHowToPlay={() => setShowHowToPlay(true)}
          scores={scores}
        />
      )}
      {screen === "menu" && showHowToPlay && (
        <HowToPlayScreen onBack={() => setShowHowToPlay(false)} />
      )}
      {screen === "menu" && showMultiplayer && (
        <MultiplayerFlow name={name} onBack={() => setShowMultiplayer(false)} />
      )}
      {screen === "menu" && !showHowToPlay && scores.length > 0 && (
        <button
          className="fixed bottom-2 right-3 z-40 text-[11px] text-white/30 underline hover:text-white/70"
          onClick={() => {
            if (window.confirm("Clear all high scores?")) {
              clearScores();
              setScores([]);
            }
          }}
        >
          reset scores
        </button>
      )}
    </div>
  );
}
