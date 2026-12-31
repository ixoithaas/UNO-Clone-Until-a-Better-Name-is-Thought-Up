import { useRef } from "react";
import type { Card as CardT } from "../game/logic";
import { Card } from "./Card";

interface Props {
  hand: CardT[];
  playable: Set<number>;
  myTurn: boolean;
  choosingColor: boolean;
  sel: number;
  cw: number;
  width: number;
  dealing: boolean;
  dealingIds?: Set<number>;
  shake: { id: number; n: number } | null;
  onTap: (idx: number, pointer: string) => void;
  onMouseMove: () => void;
}

export function Hand({ hand, playable, myTurn, choosingColor, sel, cw, width, dealing, dealingIds, shake, onTap, onMouseMove }: Props) {
  const n = hand.length;
  const ptype = useRef("mouse");
  const maxStep = cw * 0.78;
  const wantExtra = sel >= 0 ? cw * 0.8 : 0;
  const avail = Math.max(0, width - cw - 24 - wantExtra);
  const step = n > 1 ? Math.min(maxStep, avail / (n - 1)) : 0;
  const extra = sel >= 0 ? Math.max(0, Math.min(wantExtra, cw * 0.85 - step)) : 0;
  const span = (n - 1) * step + extra;
  const mid = (n - 1) / 2;
  const rotStep = Math.min(3.2, 34 / Math.max(n, 1));

  return (
    <div
      className="relative w-full select-none"
      style={{ height: cw * 1.5 + 58 }}
      onPointerMove={(e) => {
        if (e.pointerType === "mouse") onMouseMove();
      }}
    >
      {hand.map((c, i) => {
        let x = width / 2 - span / 2 - cw / 2 + i * step;
        if (sel >= 0 && extra > 0) {
          if (i > sel) x += extra;
        }
        const off = i - mid;
        const rot = off * rotStep;
        const y = 36 + Math.pow(Math.abs(off) / Math.max(mid, 1), 2) * Math.min(14, cw * 0.18);
        const isSel = sel === i;
        const ok = playable.has(c.id);
        const dim = !choosingColor && (!myTurn || !ok);
        return (
          <div
            key={c.id}
            className={`hslot ${dealing || dealingIds?.has(c.id) ? "dealing" : ""}`}
            style={{
              width: cw,
              height: cw * 1.5,
              transform: `translate3d(${x}px, ${y}px, 0) rotate(${rot}deg)`,
              zIndex: isSel ? 100 : i,
              animationDelay: dealing ? `${i * 70}ms` : dealingIds?.has(c.id) ? `${i * 35}ms` : undefined,
            }}
            onPointerDown={(e) => {
              ptype.current = e.pointerType;
            }}
            onClick={() => onTap(i, ptype.current)}
          >
            <div key={shake && shake.id === c.id ? shake.n : 0} className={shake && shake.id === c.id ? "shake-x" : ""}>
              <div className={`hlift ${isSel ? "sel" : ""} ${dim ? "dim" : ""} ${myTurn && ok && !choosingColor ? "ok" : ""}`}>
                <Card card={c} size={cw} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
