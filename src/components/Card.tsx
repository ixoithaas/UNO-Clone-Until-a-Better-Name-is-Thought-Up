import { memo } from "react";
import { COLORS, COLOR_HEX, type Card as CardT } from "../game/logic";

const WHEEL_CENTER = 140;
const WHEEL_RADIUS = 134;
const WHEEL_STEP = 360 / COLORS.length;

function wheelPoint(angle: number, radius: number) {
  const radians = (angle * Math.PI) / 180;
  return {
    x: WHEEL_CENTER + Math.cos(radians) * radius,
    y: WHEEL_CENTER + Math.sin(radians) * radius,
  };
}

function wheelSlicePath(index: number) {
  const start = -90 - WHEEL_STEP / 2 + index * WHEEL_STEP;
  const end = start + WHEEL_STEP;
  const first = wheelPoint(start, WHEEL_RADIUS);
  const last = wheelPoint(end, WHEEL_RADIUS);
  return `M ${WHEEL_CENTER} ${WHEEL_CENTER} L ${first.x.toFixed(2)} ${first.y.toFixed(2)} A ${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 0 1 ${last.x.toFixed(2)} ${last.y.toFixed(2)} Z`;
}

function MiniColorWheel() {
  return (
    <svg viewBox="0 0 280 280" width="1em" height="1em" aria-hidden="true">
      {COLORS.map((color, index) => (
        <path
          key={color}
          d={wheelSlicePath(index)}
          fill={COLOR_HEX[color]}
          stroke="#fff"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      ))}
      <circle cx={WHEEL_CENTER} cy={WHEEL_CENTER} r="38" fill="#151515" stroke="#fff" strokeWidth="4" />
      <circle cx={WHEEL_CENTER} cy={WHEEL_CENTER} r="137" fill="none" stroke="#fff" strokeWidth="4" />
    </svg>
  );
}

function Glyph({ card }: { card: CardT }) {
  switch (card.kind) {
    case "num":
      return <span className={card.n === 6 || card.n === 9 ? "ul" : ""}>{card.n}</span>;
    case "skip":
      return (
        <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round">
          <circle cx="12" cy="12" r="8.5" />
          <path d="M6 18L18 6" />
        </svg>
      );
    case "rev":
      return (
        <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 8h15M14 3.5L18.5 8 14 12.5" />
          <path d="M21 16H6M10 11.5L5.5 16 10 20.5" />
        </svg>
      );
    case "d2":
      return <span>+2</span>;
    case "w4":
      return <span>+4</span>;
    default:
      return <MiniColorWheel />;
  }
}

function CardImpl({ card, size, className = "" }: { card: CardT; size: number; className?: string }) {
  const wild = card.color === "wild";
  return (
    <div className={`card c-${card.color} ${wild ? "is-wild" : ""} ${className}`} style={{ fontSize: size }}>
      <div className="card-face">
        <div className="oval" />
        {!wild && (
          <span className={card.kind === "d2" ? "sym d2sym" : "sym"}>
            <Glyph card={card} />
          </span>
        )}
        {wild && (
          <span className="sym wsym">
            {card.kind === "w4" ? <span>+4</span> : null}
          </span>
        )}
        <span className="corner tl">
          <Glyph card={card} />
        </span>
        <span className="corner br">
          <Glyph card={card} />
        </span>
        <div className="gloss" />
      </div>
    </div>
  );
}
export const Card = memo(CardImpl);

export function CardBack({ size, className = "" }: { size: number; className?: string }) {
  return (
    <div className={`card back ${className}`} style={{ fontSize: size }}>
      <div className="card-face">
        <div className="oval" />
        <span className="sym">
          WILD
          <br />
          RUSH
        </span>
        <div className="gloss" />
      </div>
    </div>
  );
}
