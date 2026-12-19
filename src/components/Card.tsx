import { memo } from "react";
import wildCardWheel from "../assets/wild-card-wheel.png?inline";
import type { Card as CardT } from "../game/logic";

function MiniColorWheel() {
  return <img src={wildCardWheel} className="wild-wheel-icon" alt="" aria-hidden="true" />;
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
