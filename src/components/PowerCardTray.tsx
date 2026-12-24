import { useState } from "react";
import "./PowerCardTray.css";

export interface PowerCardView {
  id: string;
  name: string;
  description: string;
}

export function PowerCardTray({ cards }: { cards: PowerCardView[] }) {
  const [hovered, setHovered] = useState(false);
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const isOpen = hovered || pinnedOpen;

  return (
    <div
      className={`power-card-tray ${isOpen ? "power-card-tray-open" : ""}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="power-card-tray-body">
        {cards.length === 0 ? (
          <p className="power-card-empty">Power Cards will appear here.</p>
        ) : (
          <div className="power-card-list">
            {cards.map((card) => (
              <div key={card.id} className="power-card-item" tabIndex={0} aria-label={`${card.name}: ${card.description}`}>
                <div className="power-card-preview">
                  <div className="power-card-preview-title">{card.name}</div>
                  <p>{card.description}</p>
                </div>
                <div className="power-card-tile">
                  <span>POWER</span>
                  <strong>{card.name}</strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <button
        type="button"
        className="power-card-tray-handle"
        aria-expanded={isOpen}
        aria-label={`${isOpen ? "Hide" : "Show"} Power Cards, ${cards.length} of 2`}
        onClick={() => setPinnedOpen((open) => !open)}
      >
        <span>POWER CARDS</span>
        <span className="power-card-count">{cards.length}/2</span>
        <span className="power-card-chevron" aria-hidden="true">{isOpen ? "⌄" : "⌃"}</span>
      </button>
    </div>
  );
}
