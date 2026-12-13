import { useEffect, useRef, useState } from "react";
import { COLORS, COLOR_HEX, type Color, type Game } from "../game/logic";
import type { ScoreEntry } from "../game/storage";
import { Card } from "./Card";

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <div className={`logo ${small ? "logo-sm" : ""}`}>
      <div className="logo-oval" />
      <div className="logo-text">
        WILD
        <br />
        RUSH
      </div>
    </div>
  );
}

export function ScoreTable({
  scores,
  highlight,
  limit = 10,
}: {
  scores: ScoreEntry[];
  highlight?: string;
  limit?: number;
}) {
  const rows = scores.slice(0, limit);
  if (!rows.length)
    return <div className="py-6 text-center text-sm text-white/60">No scores yet — be the first to rush!</div>;
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-[11px] uppercase tracking-widest text-white/50">
          <th className="w-8 pb-1">#</th>
          <th className="pb-1">Player</th>
          <th className="pb-1 text-right">Score</th>
          <th className="hidden pb-1 pl-3 text-right sm:table-cell">Result</th>
          <th className="hidden pb-1 pl-3 text-right sm:table-cell">Date</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s, i) => (
          <tr
            key={s.id}
            className={`border-t border-white/10 ${s.id === highlight ? "row-new font-bold text-yellow-300" : "text-white/90"}`}
          >
            <td className="py-1.5 font-black">{i === 0 ? "👑" : i + 1}</td>
            <td className="max-w-[110px] truncate py-1.5">{s.name}</td>
            <td className="py-1.5 text-right font-black tabular-nums">{s.score.toLocaleString()}</td>
            <td className="hidden py-1.5 pl-3 text-right sm:table-cell">
              {s.win ? <span className="text-green-400">WIN</span> : <span className="text-red-300">{s.left} left</span>}
            </td>
            <td className="hidden py-1.5 pl-3 text-right text-white/50 sm:table-cell">
              {new Date(s.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const bgCards = [
  { c: "red", k: "num", n: 7, l: "6%", d: "0s", s: 72 },
  { c: "yellow", k: "skip", n: 0, l: "18%", d: "-4s", s: 56 },
  { c: "blue", k: "d2", n: 0, l: "80%", d: "-2s", s: 80 },
  { c: "green", k: "rev", n: 0, l: "90%", d: "-7s", s: 52 },
  { c: "wild", k: "w4", n: 0, l: "70%", d: "-5s", s: 64 },
  { c: "purple", k: "num", n: 9, l: "34%", d: "-9s", s: 48 },
  { c: "teal", k: "skip", n: 0, l: "52%", d: "-11s", s: 58 },
  { c: "pink", k: "num", n: 5, l: "62%", d: "-1s", s: 44 },
  { c: "navy", k: "rev", n: 0, l: "26%", d: "-12s", s: 64 },
  { c: "orange", k: "d2", n: 0, l: "42%", d: "-6s", s: 60 },
  { c: "brown", k: "num", n: 2, l: "95%", d: "-8s", s: 50 },
] as const;

export function StartScreen({
  name,
  setName,
  onStart,
  scores,
}: {
  name: string;
  setName: (n: string) => void;
  onStart: () => void;
  scores: ScoreEntry[];
}) {
  const [showHelp, setShowHelp] = useState(false);
  return (
    <div className="absolute inset-0 z-30 overflow-y-auto overflow-x-hidden bg-[#0d0618]">
      <div className="start-bg" />
      {bgCards.map((b, i) => (
        <div key={i} className="drift" style={{ left: b.l, animationDelay: b.d }}>
          <Card card={{ id: -i - 1, color: b.c as any, kind: b.k as any, n: b.n }} size={b.s} />
        </div>
      ))}
      <div className="relative z-10 mx-auto flex min-h-full w-full max-w-md flex-col items-center justify-center gap-5 px-5 py-8">
        <Logo />
        <p className="-mt-2 text-center text-base font-semibold text-white/80">
          Match the colour or number. Dump your hand first.
        </p>

        <div className="w-full">
          <label className="mb-1 block text-[11px] font-bold uppercase tracking-widest text-white/50">Your name</label>
          <input
            value={name}
            maxLength={12}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onStart();
            }}
            placeholder="Player"
            className="w-full rounded-xl border-2 border-white/20 bg-black/40 px-4 py-3 text-lg font-bold text-white outline-none transition focus:border-yellow-300"
          />
        </div>

        <button className="btn btn-primary w-full text-2xl" autoFocus onClick={onStart}>
          ▶ PLAY
        </button>

        <div className="flex w-full gap-2">
          <button className="btn btn-ghost flex-1" onClick={() => setShowHelp((v) => !v)}>
            {showHelp ? "Hide" : "How to play"}
          </button>
        </div>

        {showHelp && (
          <div className="pop-in w-full rounded-2xl border border-white/15 bg-black/50 p-4 text-sm leading-relaxed text-white/85 backdrop-blur">
            <p className="mb-2">
              Play a card matching the <b>colour</b>, <b>number</b> or <b>symbol</b> of the top card. No match? Draw.
              Chain plays fast to build a <b className="text-yellow-300">combo</b> multiplier.
            </p>
            <ul className="mb-3 space-y-1 text-white/75">
              <li>⊘ Skip · ⇄ Reverse · +2 Draw two · ★ Wild · +4 Wild draw four</li>
            </ul>
            <Controls />
          </div>
        )}

        <div className="w-full rounded-2xl border border-white/15 bg-black/50 p-4 backdrop-blur">
          <h2 className="mb-2 text-center font-display text-xl tracking-wide text-yellow-300">🏆 HIGH SCORES</h2>
          <ScoreTable scores={scores} limit={5} />
        </div>
      </div>
    </div>
  );
}

export function Controls() {
  const k = "rounded bg-white/15 px-1.5 py-0.5 text-xs font-bold text-white";
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-white/80">
      <span>
        <span className={k}>←</span> <span className={k}>→</span>
      </span>
      <span>Select a card</span>
      <span>
        <span className={k}>Enter</span> <span className={k}>Space</span>
      </span>
      <span>Play selected card</span>
      <span>
        <span className={k}>D</span> <span className={k}>↓</span>
      </span>
      <span>Draw / pass</span>
      <span>
        <span className={k}>1–9</span> <span className={k}>0</span>
      </span>
      <span>Pick a wild colour (0 = tenth)</span>
      <span>
        <span className={k}>Esc</span> <span className={k}>P</span>
      </span>
      <span>Pause</span>
      <span>
        <span className={k}>M</span>
      </span>
      <span>Mute</span>
      <span className="text-yellow-200">Touch</span>
      <span>Tap a card to play it · tap the deck to draw</span>
    </div>
  );
}

export function PauseScreen({
  onResume,
  onRestart,
  onQuit,
  muted,
  onMute,
}: {
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
  muted: boolean;
  onMute: () => void;
}) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm">
      <div className="pop-in w-full max-w-sm rounded-3xl border-2 border-white/20 bg-[#1a0d2e] p-6 shadow-2xl">
        <h2 className="mb-4 text-center font-display text-4xl tracking-wide text-yellow-300">PAUSED</h2>
        <div className="flex flex-col gap-3">
          <button className="btn btn-primary" autoFocus onClick={onResume}>
            ▶ Resume
          </button>
          <button className="btn btn-red" onClick={onRestart}>
            ↻ Restart match
          </button>
          <button className="btn btn-ghost" onClick={onMute}>
            {muted ? "🔇 Sound off" : "🔊 Sound on"}
          </button>
          <button className="btn btn-ghost" onClick={onQuit}>
            ⌂ Quit to menu
          </button>
        </div>
        <div className="mt-5 border-t border-white/10 pt-4 text-sm">
          <Controls />
        </div>
      </div>
    </div>
  );
}

export function OverScreen({
  game,
  name,
  rank,
  scores,
  entryId,
  onAgain,
  onQuit,
}: {
  game: Game;
  name: string;
  rank: number;
  scores: ScoreEntry[];
  entryId: string;
  onAgain: () => void;
  onQuit: () => void;
}) {
  const won = game.winner === 0;
  const best = scores.length > 0 && scores[0].id === entryId;
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
      <div className="pop-in my-auto w-full max-w-md rounded-3xl border-2 border-white/20 bg-[#1a0d2e] p-5 shadow-2xl">
        <h2
          className={`text-center font-display text-4xl tracking-wide sm:text-5xl ${won ? "text-yellow-300" : "text-red-300"}`}
        >
          {won ? "YOU WIN!" : `${["", "Mia", "Rex", "Zoe"][game.winner ?? 1]} WINS`}
        </h2>
        <p className="mb-3 text-center text-sm text-white/60">{name}'s match</p>
        <div className="mb-3 rounded-2xl bg-black/40 p-4 text-center">
          <div className="text-[11px] font-bold uppercase tracking-widest text-white/50">Final score</div>
          <div className="font-display text-6xl text-white tabular-nums">{game.score.toLocaleString()}</div>
          {best ? (
            <div className="mt-1 animate-pulse font-bold text-yellow-300">🏆 NEW HIGH SCORE!</div>
          ) : rank > 0 ? (
            <div className="mt-1 font-bold text-green-300">Ranked #{rank} on the leaderboard</div>
          ) : (
            <div className="mt-1 text-white/50">Not on the board this time</div>
          )}
          <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-white/70">
            <div className="rounded-lg bg-white/10 p-2">
              <div className="text-lg font-black text-white">{game.played}</div>cards played
            </div>
            <div className="rounded-lg bg-white/10 p-2">
              <div className="text-lg font-black text-white">×{game.bestCombo}</div>best combo
            </div>
            <div className="rounded-lg bg-white/10 p-2">
              <div className="text-lg font-black text-white">{won ? `+${game.bonus}` : game.hands[0].length}</div>
              {won ? "win bonus" : "cards left"}
            </div>
          </div>
        </div>
        <div className="mb-4 max-h-44 overflow-y-auto rounded-2xl bg-black/30 p-3">
          <ScoreTable scores={scores} highlight={entryId} limit={5} />
        </div>
        <div className="flex gap-3">
          <button className="btn btn-primary flex-1" autoFocus onClick={onAgain}>
            ↻ Play again
          </button>
          <button className="btn btn-ghost flex-1" onClick={onQuit}>
            ⌂ Menu
          </button>
        </div>
      </div>
    </div>
  );
}

const COLOR_WHEEL_CENTER = 140;
const COLOR_WHEEL_RADIUS = 134;
const COLOR_WHEEL_STEP = 360 / COLORS.length;

function colorWheelPoint(angle: number, radius: number) {
  const radians = (angle * Math.PI) / 180;
  return {
    x: COLOR_WHEEL_CENTER + Math.cos(radians) * radius,
    y: COLOR_WHEEL_CENTER + Math.sin(radians) * radius,
  };
}

function colorWheelSlicePath(index: number) {
  const start = -90 - COLOR_WHEEL_STEP / 2 + index * COLOR_WHEEL_STEP;
  const end = start + COLOR_WHEEL_STEP;
  const first = colorWheelPoint(start, COLOR_WHEEL_RADIUS);
  const last = colorWheelPoint(end, COLOR_WHEEL_RADIUS);
  return `M ${COLOR_WHEEL_CENTER} ${COLOR_WHEEL_CENTER} L ${first.x.toFixed(2)} ${first.y.toFixed(2)} A ${COLOR_WHEEL_RADIUS} ${COLOR_WHEEL_RADIUS} 0 0 1 ${last.x.toFixed(2)} ${last.y.toFixed(2)} Z`;
}

export function ColorPicker({ onPick, onCancel }: { onPick: (c: Color) => void; onCancel: () => void }) {
  const [idx, setIdx] = useState(0);
  const idxRef = useRef(0);
  idxRef.current = idx;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      let handled = true;
      if (k === "arrowleft" || k === "arrowup") setIdx((i) => (i + COLORS.length - 1) % COLORS.length);
      else if (k === "arrowright" || k === "arrowdown") setIdx((i) => (i + 1) % COLORS.length);
      else if (k === "enter" || k === " ") onPick(COLORS[idxRef.current]);
      else if (k === "escape") onCancel();
      else if (k >= "1" && k <= "9") onPick(COLORS[Number(k) - 1]);
      else if (k === "0") onPick(COLORS[COLORS.length - 1]);
      else if (k === "r") onPick("red");
      else if (k === "y") onPick("yellow");
      else if (k === "g") onPick("green");
      else if (k === "b") onPick("blue");
      else handled = false;
      if (handled) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  }, [onPick, onCancel]);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/60 p-3 sm:p-4" onClick={onCancel}>
      <div className="pop-in my-auto w-full max-w-[420px] text-center" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 font-display text-2xl tracking-wide text-white drop-shadow sm:text-3xl">CHOOSE A COLOUR</div>
        <div className="picker-wheel-stage">
          <svg className="picker-wheel-disc" viewBox="0 0 280 280" role="group" aria-label="Choose a colour">
            {COLORS.map((c, i) => {
              const label = colorWheelPoint(-90 + i * COLOR_WHEEL_STEP, 91);
              const light = c === "yellow" || c === "orange";
              const key = i === COLORS.length - 1 ? "0" : String(i + 1);
              return (
                <g key={c}>
                  <path
                    className={`picker-wheel-slice ${i === idx ? "active" : ""}`}
                    d={colorWheelSlicePath(i)}
                    fill={COLOR_HEX[c]}
                    stroke={i === idx ? "#fff" : "rgba(255,255,255,.78)"}
                    strokeWidth={i === idx ? 5 : 2}
                    strokeLinejoin="round"
                    role="button"
                    tabIndex={0}
                    aria-label={`Choose ${c} colour, key ${key}`}
                    aria-pressed={i === idx}
                    onMouseEnter={() => setIdx(i)}
                    onFocus={() => setIdx(i)}
                    onClick={() => onPick(c)}
                  />
                  <text
                    className="picker-wheel-label"
                    x={label.x}
                    y={label.y}
                    fill={light ? "#1b1025" : "#fff"}
                    stroke={light ? "rgba(255,255,255,.5)" : "rgba(0,0,0,.45)"}
                  >
                    {c.toUpperCase()}
                  </text>
                </g>
              );
            })}
            <circle className="picker-wheel-rim" cx="140" cy="140" r="137" />
          </svg>
          <div className="picker-wheel-hub" aria-live="polite">
            <span>{COLORS[idx]}</span>
            <small>KEY {idx === COLORS.length - 1 ? "0" : idx + 1}</small>
          </div>
        </div>
        <div className="picker-wheel-hint">Hover or tap a slice · Arrow keys browse · Enter chooses</div>
        <button className="mt-2 text-sm font-semibold text-white/60 underline" onClick={onCancel}>
          Cancel (Esc)
        </button>
      </div>
    </div>
  );
}
