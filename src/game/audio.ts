let ctx: AudioContext | null = null;
let muted = false;

function ac(): AudioContext | null {
  try {
    if (!ctx) {
      const C = window.AudioContext || (window as any).webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function setMuted(m: boolean) {
  muted = m;
}

export function unlock() {
  ac();
}

interface ToneOpts {
  type?: OscillatorType;
  vol?: number;
  delay?: number;
  slide?: number;
}

function tone(freq: number, dur: number, o: ToneOpts = {}) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const { type = "sine", vol = 0.12, delay = 0, slide = 0 } = o;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.03);
}

const N = (semi: number) => 261.63 * Math.pow(2, semi / 12);

export const sfx = {
  play(combo = 1) {
    const s = Math.min(combo - 1, 8) * 2;
    tone(N(s) * 1.5, 0.09, { type: "triangle", vol: 0.16, slide: 200 });
    tone(N(s + 7) * 1.5, 0.12, { type: "sine", vol: 0.1, delay: 0.05 });
  },
  oppPlay() {
    tone(330, 0.08, { type: "triangle", vol: 0.1, slide: -80 });
  },
  draw() {
    tone(220, 0.09, { type: "square", vol: 0.05, slide: 120 });
    tone(300, 0.07, { type: "square", vol: 0.04, delay: 0.06, slide: 100 });
  },
  bad() {
    tone(130, 0.16, { type: "sawtooth", vol: 0.08, slide: -40 });
  },
  skip() {
    tone(500, 0.18, { type: "square", vol: 0.07, slide: -350 });
  },
  reverse() {
    tone(300, 0.28, { type: "triangle", vol: 0.12, slide: 700 });
    tone(900, 0.2, { type: "triangle", vol: 0.08, delay: 0.14, slide: -500 });
  },
  wild() {
    [0, 4, 7, 12, 16].forEach((s, i) => tone(N(s) * 2, 0.12, { type: "triangle", vol: 0.1, delay: i * 0.05 }));
  },
  heavy() {
    tone(90, 0.35, { type: "sawtooth", vol: 0.14, slide: -40 });
    tone(180, 0.25, { type: "square", vol: 0.06, slide: -80 });
  },
  uno() {
    [0, 5, 9, 12].forEach((s, i) => tone(N(s) * 2, 0.16, { type: "square", vol: 0.08, delay: i * 0.07 }));
  },
  turn() {
    tone(660, 0.07, { type: "sine", vol: 0.07 });
  },
  win() {
    [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) =>
      tone(N(s) * 2, 0.2, { type: "triangle", vol: 0.13, delay: i * 0.09 })
    );
  },
  lose() {
    [7, 5, 2, 0].forEach((s, i) => tone(N(s), 0.28, { type: "triangle", vol: 0.12, delay: i * 0.16 }));
  },
  click() {
    tone(520, 0.05, { type: "triangle", vol: 0.08 });
  },
};

export function buzz(ms: number | number[]) {
  try {
    if (!muted && navigator.vibrate) navigator.vibrate(ms);
  } catch {
    /* ignore */
  }
}
