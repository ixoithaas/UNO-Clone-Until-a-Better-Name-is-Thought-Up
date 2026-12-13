export interface ScoreEntry {
  id: string;
  name: string;
  score: number;
  win: boolean;
  left: number; // cards left in winner's / player's hand
  turns: number;
  date: number;
}

const KEY = "wildrush.scores.v1";
const NAME = "wildrush.name";
const MUTE = "wildrush.mute";

export function loadScores(): ScoreEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function addScore(e: ScoreEntry): { list: ScoreEntry[]; rank: number } {
  const list = [...loadScores(), e].sort((a, b) => b.score - a.score || a.date - b.date);
  const rank = list.findIndex((x) => x.id === e.id) + 1;
  const top = list.slice(0, 10);
  try {
    localStorage.setItem(KEY, JSON.stringify(top));
  } catch {
    /* ignore */
  }
  return { list: top, rank: rank <= 10 ? rank : 0 };
}

export function clearScores() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function getName(): string {
  try {
    return localStorage.getItem(NAME) || "";
  } catch {
    return "";
  }
}
export function setName(n: string) {
  try {
    localStorage.setItem(NAME, n);
  } catch {
    /* ignore */
  }
}
export function getMuted(): boolean {
  try {
    return localStorage.getItem(MUTE) === "1";
  } catch {
    return false;
  }
}
export function setMutedStore(m: boolean) {
  try {
    localStorage.setItem(MUTE, m ? "1" : "0");
  } catch {
    /* ignore */
  }
}
