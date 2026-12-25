import "./PowerCardTray.css";

export interface PowerCardView {
  id: string | number;
  name: string;
  description: string;
  disabled?: boolean;
  onUse?: () => void;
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
                <div className="power-card-preview">
                  <div className="power-card-preview-title">{card.name}</div>
                  <p>{card.description}</p>
                </div>
                <button
                  type="button"
                  className="power-card-tile"
                  tabIndex={0}
                  aria-label={`${card.name}: ${card.description}${card.disabled ? " (unavailable)" : ""}`}
                  disabled={card.disabled || !card.onUse}
                  onClick={card.onUse}
                >
                  <span>POWER</span>
                  <strong>{card.name}</strong>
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
