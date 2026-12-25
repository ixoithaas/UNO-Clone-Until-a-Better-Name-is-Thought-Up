import "./PowerCardTray.css";

export interface PowerCardView {
  id: string | number;
  name: string;
  description: string;
  disabled?: boolean;
  onUse?: () => void;
}

function PowerCardFace({ card, enlarged = false }: { card: PowerCardView; enlarged?: boolean }) {
  return (
    <div className={`power-card-face${enlarged ? " power-card-face-large" : ""}`}>
      <span className="power-card-corner power-card-corner-top">POWER</span>
      <div className="power-card-face-copy">
        <strong>{card.name}</strong>
        <span>{card.description}</span>
      </div>
      <span className="power-card-corner power-card-corner-bottom" aria-hidden="true">✦</span>
      <span className="power-card-gloss" aria-hidden="true" />
    </div>
  );
}

export function PowerCardTray({ cards }: { cards: PowerCardView[] }) {
  return (
    <div className="power-card-tray">
      <div className="power-card-tray-body">
        {cards.length === 0 ? (
          <p className="power-card-empty">Power Cards will appear here.</p>
        ) : (
          <div className="power-card-list">
            {cards.map((card) => (
              <div
                key={card.id}
                className={`power-card-item${card.disabled ? " power-card-disabled" : ""}`}
                tabIndex={0}
                aria-label={`${card.name}${card.disabled ? " unavailable" : ""}: ${card.description}`}
              >
                <div className="power-card-preview" aria-hidden="true">
                  <PowerCardFace card={card} enlarged />
                </div>
                <button
                  type="button"
                  className="power-card-tile"
                  tabIndex={0}
                  aria-label={`${card.name}: ${card.description}${card.disabled ? " (unavailable)" : ""}`}
                  disabled={card.disabled || !card.onUse}
                  onClick={card.onUse}
                >
                  <PowerCardFace card={card} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="power-card-tray-handle" aria-hidden="true">
        <span>POWER CARDS</span>
        <span className="power-card-count">{cards.length}/2</span>
        <span className="power-card-chevron">⌃</span>
      </div>
    </div>
  );
}
