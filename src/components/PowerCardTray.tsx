import "./PowerCardTray.css";

export interface PowerCardView {
  id: string;
  name: string;
  description: string;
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
      <div className="power-card-tray-handle" aria-hidden="true">
        <span>POWER CARDS</span>
        <span className="power-card-count">{cards.length}/2</span>
        <span className="power-card-chevron">⌃</span>
      </div>
    </div>
  );
}
