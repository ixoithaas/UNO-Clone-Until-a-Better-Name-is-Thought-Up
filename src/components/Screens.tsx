import { useState } from "react";
import { COLORS, COLOR_HEX, type Card as CardData, type Color, type Game } from "../game/logic";
import { sanitizePlayerName } from "../game/names";
import type { ScoreEntry } from "../game/storage";
import { Card } from "./Card";

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <div className={`logo ${small ? "logo-sm" : ""}`}>
      <div className="logo-text" role="img" aria-label="Crazy Power Rush">Crazy Power Rush</div>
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
  onMultiplayer,
  onHowToPlay,
  scores,
}: {
  name: string;
  setName: (n: string) => void;
  onStart: () => void;
  onMultiplayer: () => void;
  onHowToPlay: () => void;
  scores: ScoreEntry[];
}) {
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
            maxLength={16}
            onChange={(e) => setName(sanitizePlayerName(e.target.value))}
            placeholder="Player"
            className="w-full rounded-xl border-2 border-white/20 bg-black/40 px-4 py-3 text-lg font-bold text-white outline-none transition focus:border-yellow-300"
          />
        </div>

        <button className="btn btn-primary w-full text-2xl" autoFocus onClick={onStart}>
          ▶ PLAY
        </button>
        <button className="btn btn-ghost w-full text-lg" onClick={onMultiplayer}>
          MULTIPLAYER
        </button>

        <button className="btn btn-ghost w-full" onClick={onHowToPlay}>
          HOW TO PLAY
        </button>

        <div className="w-full rounded-2xl border border-white/15 bg-black/50 p-4 backdrop-blur">
          <h2 className="mb-2 text-center font-display text-xl tracking-wide text-yellow-300">HIGH SCORES</h2>
          <ScoreTable scores={scores} limit={5} />
        </div>
      </div>
    </div>
  );
}

interface GuideEntry {
  card: CardData;
  title: string;
  description: string;
  quantity: string;
}

const guideCategories: { title: string; entries: GuideEntry[] }[] = [
  {
    title: "Number Cards",
    entries: [
      {
        card: { id: -101, color: "blue", kind: "num", n: 7 },
        title: "Numbers 0–9",
        description: "Play when the number or colour matches the top card.",
        quantity: "Two of each number in every colour",
      },
    ],
  },
  {
    title: "Action Cards",
    entries: [
      {
        card: { id: -102, color: "red", kind: "skip", n: 0 },
        title: "Skip",
        description: "The next player loses their turn.",
        quantity: "Four per colour",
      },
      {
        card: { id: -103, color: "green", kind: "rev", n: 0 },
        title: "Reverse",
        description: "Changes the direction of play.",
        quantity: "Four per colour",
      },
      {
        card: { id: -104, color: "yellow", kind: "d2", n: 0 },
        title: "Draw Two (+2)",
        description: "The next player draws two cards and loses their turn.",
        quantity: "Four per colour",
      },
    ],
  },
  {
    title: "Wild Cards",
    entries: [
      {
        card: { id: -105, color: "wild", kind: "wild", n: 0 },
        title: "Wild",
        description: "Play on any card, then choose the colour play continues with.",
        quantity: "32 in the deck",
      },
      {
        card: { id: -106, color: "wild", kind: "w4", n: 0 },
        title: "Wild Draw Four (+4)",
        description: "Choose a colour; the next player draws four cards and loses their turn.",
        quantity: "28 in the deck",
      },
    ],
  },
];

export function HowToPlayScreen({ onBack }: { onBack: () => void }) {
  return (
    <div className="absolute inset-0 z-40 overflow-y-auto bg-[#0d0618]">
      <div className="start-bg" />
      <div className="relative z-10 mx-auto w-full max-w-3xl px-4 py-5 sm:px-6 sm:py-8">
        <header className="mb-6 flex items-center justify-between gap-3">
          <button className="btn btn-ghost" onClick={onBack}>← Main menu</button>
          <h1 className="text-right font-display text-3xl tracking-wide text-yellow-300 sm:text-4xl">HOW TO PLAY</h1>
        </header>

        <section className="mb-6 rounded-2xl border border-white/15 bg-black/45 p-4 text-sm leading-relaxed text-white/80 backdrop-blur sm:p-5">
          <h2 className="mb-2 font-display text-xl text-white">The goal and your turn</h2>
          <p>Be the first to play every card in your hand. Match the top card by colour, number, or symbol. If you cannot play, draw one card; if it is playable, you may play it, otherwise pass.</p>
        </section>

        <div className="space-y-6">
          {guideCategories.map((category) => (
            <section key={category.title}>
              <h2 className="mb-3 border-b border-white/15 pb-2 font-display text-2xl tracking-wide text-yellow-200">{category.title}</h2>
              <div className="grid gap-3 md:grid-cols-2">
                {category.entries.map((entry) => (
                  <article key={entry.title} className="flex min-h-28 items-center gap-4 rounded-2xl border border-white/10 bg-black/40 p-3 sm:p-4">
                    <div className="flex h-24 w-16 shrink-0 items-center justify-center rounded-xl bg-white/5">
                      <Card card={entry.card} size={56} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-lg text-white">{entry.title}</h3>
                      <p className="text-sm leading-snug text-white/70">{entry.description}</p>
                      <p className="mt-1 text-[11px] font-bold uppercase tracking-wide text-white/40">{entry.quantity}</p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>

        <section className="mt-6 rounded-2xl border border-yellow-300/20 bg-yellow-300/5 p-4 sm:p-5">
          <h2 className="mb-2 font-display text-xl text-yellow-200">Opening card</h2>
          <ul className="space-y-1 text-sm leading-relaxed text-white/75">
            <li><b className="text-white">Number:</b> the seat to the dealer’s left takes the first turn.</li>
            <li><b className="text-white">Wild:</b> that starting player chooses the colour.</li>
            <li><b className="text-white">Skip / +2:</b> the starting player loses their turn; +2 also makes them draw two.</li>
            <li><b className="text-white">+4:</b> the starting player draws four and loses their turn; the next player chooses the colour.</li>
            <li><b className="text-white">Reverse:</b> play changes direction and the dealer starts.</li>
          </ul>
        </section>

        <div className="mt-6 flex justify-center pb-4">
          <button className="btn btn-primary grid h-20 w-20 place-items-center rounded-2xl p-0" onClick={onBack} aria-label="Back to menu">
            <svg viewBox="0 0 72 56" className="h-14 w-[72px]" aria-hidden="true">
              <path d="M3 28 29 7v10h40v22H29v10z" fill="#fff" stroke="#000" strokeWidth="3" strokeLinejoin="miter" />
            </svg>
          </button>
        </div>
      </div>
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
            Menu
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

export function ColorPicker({ onPick, colors = COLORS }: { onPick: (c: Color) => void; colors?: Color[] }) {
  const [idx, setIdx] = useState(0);
  return (
    <div className="color-picker-overlay absolute inset-0 z-30 flex items-center justify-center overflow-y-auto p-3 sm:p-4">
      <div className="pop-in my-auto w-full max-w-[420px] text-center">
        <div className="mb-1 font-display text-2xl tracking-wide text-white drop-shadow sm:text-3xl">CHOOSE A COLOUR</div>
        <div className="picker-wheel-stage">
          <svg className="picker-wheel-disc" viewBox="0 0 280 280" role="group" aria-label="Choose a colour">
            {colors.map((c, i) => {
              return (
                <path
                  key={c}
                  className={`picker-wheel-slice ${i === idx ? "active" : ""}`}
                  d={colorWheelSlicePath(COLORS.indexOf(c))}
                  fill={COLOR_HEX[c]}
                  stroke={i === idx ? "#fff" : "rgba(255,255,255,.78)"}
                  strokeWidth={i === idx ? 5 : 2}
                  strokeLinejoin="round"
                  role="button"
                  tabIndex={0}
                  aria-label={`Choose ${c} colour`}
                  aria-pressed={i === idx}
                  onMouseEnter={() => setIdx(i)}
                  onFocus={() => setIdx(i)}
                  onClick={() => onPick(c)}
                />
              );
            })}
            <circle className="picker-wheel-rim" cx="140" cy="140" r="137" />
          </svg>
        </div>
      </div>
    </div>
  );
}
