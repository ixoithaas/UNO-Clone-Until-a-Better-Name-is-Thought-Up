import type { Card as CardData } from "../game/logic";
import { Card } from "./Card";

export function PowerCardSelectionDialog({
  title,
  cards,
  selectedIds,
  onToggle,
  onConfirm,
  onCancel,
}: {
  title: string;
  cards: CardData[];
  selectedIds: number[];
  onToggle: (id: number) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const canAdd = selectedIds.length < 4;
  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-3xl rounded-2xl border border-white/20 bg-[#1a0d2e] p-5 shadow-2xl">
        <h2 className="text-center font-display text-2xl text-white">{title}</h2>
        <p className="mb-4 mt-2 text-center text-sm text-white/70">
          Choose 1–4 number cards ({selectedIds.length}/4 selected).
        </p>
        <div className="flex max-h-[48vh] flex-wrap justify-center gap-2 overflow-y-auto p-2">
          {cards.filter((card) => card.kind === "num").map((card) => {
            const selected = selectedIds.includes(card.id);
            return (
              <button
                key={card.id}
                type="button"
                aria-pressed={selected}
                aria-label={`${selected ? "Deselect" : "Select"} ${card.color} ${card.n}`}
                disabled={!selected && !canAdd}
                className={`rounded-xl p-1 transition ${selected ? "-translate-y-2 ring-4 ring-yellow-300" : "hover:-translate-y-1 disabled:opacity-40"}`}
                onClick={() => onToggle(card.id)}
              >
                <Card card={card} size={68} />
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex justify-center gap-3">
          <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button className="btn btn-primary" disabled={selectedIds.length === 0} onClick={onConfirm}>Use Power Card</button>
        </div>
      </div>
    </div>
  );
}
