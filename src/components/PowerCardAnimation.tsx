import { useEffect } from "react";
import { CardBack } from "./Card";
import "./PowerCardAnimation.css";

const routes = [
  { sx: "-39vw", sy: "-26vh", ex: "37vw", ey: "-23vh" },
  { sx: "38vw", sy: "-24vh", ex: "-35vw", ey: "-24vh" },
  { sx: "-35vw", sy: "25vh", ex: "-2vw", ey: "-30vh" },
  { sx: "37vw", sy: "23vh", ex: "-34vw", ey: "23vh" },
  { sx: "-4vw", sy: "-35vh", ex: "35vw", ey: "21vh" },
  { sx: "-38vw", sy: "-18vh", ex: "3vw", ey: "31vh" },
  { sx: "35vw", sy: "-15vh", ex: "-34vw", ey: "-17vh" },
  { sx: "-34vw", sy: "20vh", ex: "34vw", ey: "-18vh" },
  { sx: "34vw", sy: "18vh", ex: "-3vw", ey: "-31vh" },
  { sx: "1vw", sy: "-32vh", ex: "-36vw", ey: "20vh" },
  { sx: "-36vw", sy: "-22vh", ex: "36vw", ey: "18vh" },
  { sx: "36vw", sy: "-20vh", ex: "-34vw", ey: "-20vh" },
  { sx: "-36vw", sy: "22vh", ex: "1vw", ey: "-32vh" },
  { sx: "36vw", sy: "22vh", ex: "-36vw", ey: "19vh" },
  { sx: "0vw", sy: "-34vh", ex: "34vw", ey: "-22vh" },
];

export function PowerCardAnimation({ onComplete }: { onComplete: () => void }) {
  useEffect(() => {
    const timeout = window.setTimeout(onComplete, 2450);
    return () => window.clearTimeout(timeout);
  }, [onComplete]);

  return (
    <div className="power-shuffle-fx" aria-live="polite" aria-label="Opponent hands are being shuffled">
      <div className="power-shuffle-vortex" />
      <div className="power-shuffle-orbit power-shuffle-orbit-one" />
      <div className="power-shuffle-orbit power-shuffle-orbit-two" />
      <div className="power-shuffle-core">
        <span className="power-shuffle-spark">✦</span>
        <strong>HAND<br />SHUFFLE</strong>
        <span className="power-shuffle-caption">REDEALING OPPONENTS</span>
      </div>
      <div className="power-shuffle-cards" aria-hidden="true">
        {routes.map((route, index) => (
          <div
            key={index}
            className="power-shuffle-card"
            style={{
              ["--sx" as string]: route.sx,
              ["--sy" as string]: route.sy,
              ["--ex" as string]: route.ex,
              ["--ey" as string]: route.ey,
              ["--delay" as string]: `${(index % 5) * 65}ms`,
              ["--spin" as string]: `${index % 2 ? 690 : -690}deg`,
            }}
          >
            <CardBack size={38} />
          </div>
        ))}
      </div>
      <span className="power-shuffle-flash" />
    </div>
  );
}
