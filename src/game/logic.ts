export type Color = "red" | "yellow" | "green" | "blue" | "purple" | "teal" | "pink" | "navy" | "orange" | "brown";
export const COLORS: Color[] = ["red", "yellow", "green", "blue", "purple", "teal", "pink", "navy", "orange", "brown"];
export type Kind = "num" | "skip" | "rev" | "d2" | "wild" | "w4";

export interface Card {
  id: number;
  color: Color | "wild";
  kind: Kind;
  n: number;
}

export type PowerCardKind =
  | "replace-draw-fours"
  | "draw-two-replacement"
  | "clear-color"
  | "shuffle-opponent-hands"
  | "convert-to-skip"
  | "convert-to-reverse"
  | "convert-to-draw-two"
  | "convert-to-wild"
  | "convert-to-wild-draw-four"
  | "peek-lowest-hand"
  | "peek-all-hands"
  | "swap-hand"
  | "last-card-swap"
  | "draw-four-arsenal";

export interface PowerCard {
  id: number;
  kind: PowerCardKind;
}

export interface PeekState {
  owner: number;
  targets: number[];
  until: number;
}

export const POWER_CARD_INFO: Record<PowerCardKind, { name: string; description: string; automatic: boolean; selection: "none" | "color" | "player"; endsTurn: boolean }> = {
  "replace-draw-fours": {
    name: "Draw Four Swap",
    description: "Randomly choose an opponent holding at least one Wild Draw Four and replace each of their Draw Fours with a random number card from the regular draw pile. This does not use your regular play; you can still play a regular card this turn.",
    automatic: false,
    selection: "none",
    endsTurn: false,
  },
  "draw-two-replacement": {
    name: "Draw Two Surge",
    description: "Automatically activates when another player plays Draw Two. The affected player draws four cards total instead of two.",
    automatic: true,
    selection: "none",
    endsTurn: false,
  },
  "clear-color": {
    name: "Color Clear",
    description: "Choose a colour in your hand. Remove every card of that colour from the game; this ends your turn.",
    automatic: false,
    selection: "color",
    endsTurn: true,
  },
  "shuffle-opponent-hands": {
    name: "Hand Shuffle",
    description: "Shuffle all opponents’ regular-card hands together and redeal them as evenly as possible. Extra cards are distributed one at a time in turn order. You can still play a regular card this turn.",
    automatic: false,
    selection: "none",
    endsTurn: false,
  },
  "convert-to-skip": {
    name: "Skip Convertor",
    description: "The game randomly changes 1–4 number cards from your hand into Skip cards of the same colors. You can still play a regular card this turn.",
    automatic: false,
    selection: "none",
    endsTurn: false,
  },
  "convert-to-reverse": {
    name: "Reverse Convertor",
    description: "The game randomly changes 1–4 number cards from your hand into Reverse cards of the same colors. You can still play a regular card this turn.",
    automatic: false,
    selection: "none",
    endsTurn: false,
  },
  "convert-to-draw-two": {
    name: "Draw Two Convertor",
    description: "The game randomly changes 1–4 number cards from your hand into Draw Two cards of the same colors. You can still play a regular card this turn.",
    automatic: false,
    selection: "none",
    endsTurn: false,
  },
  "convert-to-wild": {
    name: "Wild Convertor",
    description: "The game randomly changes 1–4 number cards from your hand into Wild cards. You can still play a regular card this turn.",
    automatic: false,
    selection: "none",
    endsTurn: false,
  },
  "convert-to-wild-draw-four": {
    name: "Wild Draw Four Convertor",
    description: "The game randomly changes 1–4 number cards from your hand into Wild Draw Four cards. This ends your turn.",
    automatic: false,
    selection: "none",
    endsTurn: true,
  },
  "peek-lowest-hand": {
    name: "Low Hand Spy",
    description: "Secretly peek at one opponent’s hand with the fewest cards for 3 seconds, then take your normal turn. Ties are chosen randomly.",
    automatic: false,
    selection: "none",
    endsTurn: false,
  },
  "peek-all-hands": {
    name: "Table Spy",
    description: "Secretly peek at every opponent’s hand for 4 seconds, then take your normal turn.",
    automatic: false,
    selection: "none",
    endsTurn: false,
  },
  "swap-hand": {
    name: "Hand Exchange",
    description: "Choose an opponent and swap hands with them. This uses your turn.",
    automatic: false,
    selection: "player",
    endsTurn: true,
  },
  "last-card-swap": {
    name: "Final Card Ambush",
    description: "Automatically swaps your hand with the next opponent who reaches one card. Their turn continues normally with their new hand.",
    automatic: true,
    selection: "none",
    endsTurn: false,
  },
  "draw-four-arsenal": {
    name: "Draw Four Arsenal",
    description: "Automatically replaces the next Wild Draw Four played against you with four Wild Draw Four cards. You still miss that turn.",
    automatic: true,
    selection: "none",
    endsTurn: false,
  },
};

export type GEvent =
  | { t: "play"; by: number; card: Card; pts: number; combo: number; quick: boolean }
  | { t: "draw"; who: number; count: number; forced: boolean }
  | { t: "skip"; who: number }
  | { t: "reverse" }
  | { t: "color"; color: Color }
  | { t: "uno"; by: number }
  | { t: "pass"; by: number }
  | { t: "reshuffle" }
  | { t: "win"; by: number; bonus: number }
  | { t: "hands-swapped"; from: number; to: number; automatic: boolean };

export interface Game {
  hands: Card[][];
  powerHands: PowerCard[][];
  powerDraw: PowerCard[];
  powerObsolete: PowerCard[];
  regularCardsPlayed: number;
  dealer: number;
  scoringPlayer: number | null;
  pendingColorFor: number | null;
  peek: PeekState | null;
  draw: Card[];
  discard: Card[];
  cur: number;
  dir: 1 | -1;
  color: Color;
  drew: boolean;
  drewId: number | null;
  score: number;
  combo: number;
  bestCombo: number;
  played: number;
  turns: number;
  turnStart: number;
  lastBy: number;
  winner: number | null;
  bonus: number;
  tick: number;
  events: GEvent[];
}

export const PLAYER_NAMES = ["You", "Mia", "Rex", "Zoe"];

let uid = 1;

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildDeck(): Card[] {
  const d: Card[] = [];
  const add = (color: Color | "wild", kind: Kind, n = 0) => d.push({ id: uid++, color, kind, n });
  for (const c of COLORS) {
    add(c, "num", 0);
    add(c, "num", 0);
    for (let n = 1; n <= 9; n++) {
      add(c, "num", n);
      add(c, "num", n);
    }
    for (const k of ["skip", "rev", "d2"] as Kind[]) {
      for (let copy = 0; copy < 4; copy++) add(c, k);
    }
  }
  for (let copy = 0; copy < 32; copy++) add("wild", "wild");
  for (let copy = 0; copy < 28; copy++) add("wild", "w4");
  return shuffle(d);
}

function buildPowerDeck(): PowerCard[] {
  return shuffle([
    { id: uid++, kind: "replace-draw-fours" as const },
    { id: uid++, kind: "draw-two-replacement" as const },
    { id: uid++, kind: "clear-color" as const },
    { id: uid++, kind: "shuffle-opponent-hands" as const },
    { id: uid++, kind: "convert-to-skip" as const },
    { id: uid++, kind: "convert-to-reverse" as const },
    { id: uid++, kind: "convert-to-draw-two" as const },
    { id: uid++, kind: "convert-to-wild" as const },
    { id: uid++, kind: "convert-to-wild-draw-four" as const },
    { id: uid++, kind: "peek-lowest-hand" as const },
    { id: uid++, kind: "peek-all-hands" as const },
    { id: uid++, kind: "swap-hand" as const },
    { id: uid++, kind: "last-card-swap" as const },
    { id: uid++, kind: "draw-four-arsenal" as const },
  ]);
}

export function canPlay(card: Card, top: Card, color: Color, hand: Card[]): boolean {
  if (card.kind === "w4" && hand.some((held) => held.id !== card.id && held.color === color)) return false;
  if (card.color === "wild") return true;
  if (card.color === color) return true;
  if (card.kind === top.kind && (card.kind !== "num" || card.n === top.n)) return true;
  return false;
}

export function cardPoints(c: Card): number {
  if (c.kind === "num") return c.n;
  if (c.kind === "wild" || c.kind === "w4") return 50;
  return 20;
}

const colorOrder: Record<Color | "wild", number> = {
  red: 0,
  yellow: 1,
  green: 2,
  blue: 3,
  purple: 4,
  teal: 5,
  pink: 6,
  navy: 7,
  orange: 8,
  brown: 9,
  wild: 10,
};
const kindOrder: Record<Kind, number> = { num: 0, skip: 1, rev: 2, d2: 3, wild: 4, w4: 5 };
export function sortHand(h: Card[]): Card[] {
  return h
    .slice()
    .sort(
      (a, b) =>
        colorOrder[a.color] - colorOrder[b.color] || kindOrder[a.kind] - kindOrder[b.kind] || a.n - b.n || a.id - b.id
    );
}

export function topCard(g: Game): Card {
  return g.discard[g.discard.length - 1];
}

export function playableIds(g: Game, who = 0): Set<number> {
  const top = topCard(g);
  const hand = g.hands[who];
  return new Set(hand.filter((c) => canPlay(c, top, g.color, hand)).map((c) => c.id));
}

export function newGame(playerCount = 4, scoringPlayer: number | null = 0): Game {
  if (!Number.isInteger(playerCount) || playerCount < 2 || playerCount > 4) {
    throw new RangeError("A game needs between two and four players.");
  }
  if (scoringPlayer !== null && (!Number.isInteger(scoringPlayer) || scoringPlayer < 0 || scoringPlayer >= playerCount)) {
    throw new RangeError("The scoring player must be a seat in this game, or null to disable scoring.");
  }

  const deck = buildDeck();
  const powerDraw = buildPowerDeck();
  const hands: Card[][] = Array.from({ length: playerCount }, () => []);
  const powerHands: PowerCard[][] = Array.from({ length: playerCount }, () => []);
  for (let i = 0; i < 7; i++) for (let p = 0; p < playerCount; p++) hands[p].push(deck.pop()!);

  const dealer = Math.floor(Math.random() * playerCount);
  const firstPlayer = (dealer + 1) % playerCount;
  const openingCard = deck.pop()!;
  const game: Game = {
    hands,
    powerHands,
    powerDraw,
    powerObsolete: [],
    regularCardsPlayed: 0,
    dealer,
    scoringPlayer,
    pendingColorFor: null,
    peek: null,
    draw: deck,
    discard: [openingCard],
    cur: firstPlayer,
    dir: 1,
    color: openingCard.color === "wild" ? COLORS[0] : openingCard.color,
    drew: false,
    drewId: null,
    score: 0,
    combo: 0,
    bestCombo: 0,
    played: 0,
    turns: 0,
    turnStart: Date.now(),
    lastBy: -1,
    winner: null,
    bonus: 0,
    tick: 1,
    events: [],
  };

  switch (openingCard.kind) {
    case "rev":
      game.dir = -1;
      game.cur = dealer;
      game.events.push({ t: "reverse" });
      break;
    case "skip":
      game.cur = nextIdx(game, firstPlayer);
      game.events.push({ t: "skip", who: firstPlayer });
      break;
    case "d2":
      drawCards(game, firstPlayer, 2, true);
      game.cur = nextIdx(game, firstPlayer);
      game.events.push({ t: "skip", who: firstPlayer });
      break;
    case "w4":
      drawCards(game, firstPlayer, 4, true);
      game.cur = nextIdx(game, firstPlayer);
      game.pendingColorFor = game.cur;
      game.events.push({ t: "skip", who: firstPlayer });
      break;
    case "wild":
      game.pendingColorFor = firstPlayer;
      break;
  }

  return game;
}

function clone(g: Game): Game {
  return {
    ...g,
    peek: g.peek && g.peek.until > Date.now() ? { ...g.peek, targets: g.peek.targets.slice() } : null,
    hands: g.hands.map((h) => h.slice()),
    powerHands: g.powerHands.map((h) => h.slice()),
    powerDraw: g.powerDraw.slice(),
    powerObsolete: g.powerObsolete.slice(),
    draw: g.draw.slice(),
    discard: g.discard.slice(),
    events: [],
    tick: g.tick + 1,
  };
}

export function getPowerCardColors(g: Game, who: number): Color[] {
  const hand = g.hands[who] ?? [];
  return COLORS.filter((color) => hand.some((card) => card.color === color));
}

const CONVERSION_KIND: Partial<Record<PowerCardKind, Kind>> = {
  "convert-to-skip": "skip",
  "convert-to-reverse": "rev",
  "convert-to-draw-two": "d2",
  "convert-to-wild": "wild",
  "convert-to-wild-draw-four": "w4",
};

export function canUsePowerCard(g: Game, who: number, powerCardId: number): boolean {
  if (g.cur !== who || g.winner != null || g.pendingColorFor != null || (g.peek != null && g.peek.until > Date.now())) return false;
  const power = g.powerHands[who]?.find((card) => card.id === powerCardId);
  if (!power || POWER_CARD_INFO[power.kind].automatic) return false;
  if (power.kind === "replace-draw-fours") {
    return g.hands.some((hand, index) => index !== who && hand.some((card) => card.kind === "w4"));
  }
  if (power.kind === "shuffle-opponent-hands") return g.hands.length > 2;
  if (power.kind === "swap-hand") return g.hands.some((_, index) => index !== who);
  if (power.kind === "peek-lowest-hand" || power.kind === "peek-all-hands") return g.hands.length > 1;
  if (power.kind === "clear-color") return getPowerCardColors(g, who).length > 0;
  if (CONVERSION_KIND[power.kind]) return g.hands[who]?.some((card) => card.kind === "num") ?? false;
  return false;
}

function consumePowerCard(g: Game, who: number, powerIndex: number): PowerCard {
  const [card] = g.powerHands[who].splice(powerIndex, 1);
  g.powerObsolete.push(card);
  return card;
}

function triggerLastCardSwap(g: Game, target: number): void {
  if (g.hands[target]?.length !== 1) return;
  const owner = g.powerHands.findIndex((cards, index) => index !== target && cards.some((card) => card.kind === "last-card-swap"));
  if (owner < 0) return;
  const powerIndex = g.powerHands[owner].findIndex((card) => card.kind === "last-card-swap");
  consumePowerCard(g, owner, powerIndex);
  [g.hands[target], g.hands[owner]] = [g.hands[owner], g.hands[target]];
  g.events.push({ t: "hands-swapped", from: target, to: owner, automatic: true });
}

function drawRandomNumberCard(g: Game): Card | null {
  for (let pass = 0; pass < 2; pass++) {
    const numberIndices = g.draw.flatMap((card, index) => card.kind === "num" ? [index] : []);
    if (numberIndices.length) {
      const index = numberIndices[Math.floor(Math.random() * numberIndices.length)];
      return g.draw.splice(index, 1)[0];
    }
    if (g.discard.length <= 1) return null;
    const top = g.discard.pop()!;
    g.draw = shuffle(g.discard);
    g.discard = [top];
    g.events.push({ t: "reshuffle" });
  }
  return null;
}

function drawPowerCard(g: Game): PowerCard | null {
  if (!g.powerDraw.length && g.powerObsolete.length) {
    g.powerDraw = shuffle(g.powerObsolete);
    g.powerObsolete = [];
  }
  return g.powerDraw.pop() ?? null;
}

function awardPowerCardsAtMilestone(g: Game, startingSeat: number, direction = g.dir): void {
  if (g.regularCardsPlayed === 0 || g.regularCardsPlayed % 20 !== 0) return;
  for (let offset = 0; offset < g.hands.length; offset++) {
    const seat = (((startingSeat + direction * offset) % g.hands.length) + g.hands.length) % g.hands.length;
    if (g.powerHands[seat].length >= 2) continue;
    const card = drawPowerCard(g);
    if (!card) break;
    g.powerHands[seat].push(card);
  }
}

function endPowerCardTurn(g: Game, who: number): void {
  g.drew = false;
  g.drewId = null;
  g.turns++;
  g.lastBy = who;
  if (who === g.scoringPlayer) g.combo = 0;
  g.cur = nextIdx(g, who);
  g.turnStart = Date.now();
}

export function usePowerCard(
  g0: Game,
  who: number,
  powerCardId: number,
  color?: Color,
  targetWho?: number,
): Game {
  if (!canUsePowerCard(g0, who, powerCardId)) return g0;
  const powerIndex = g0.powerHands[who].findIndex((card) => card.id === powerCardId);
  const power = g0.powerHands[who][powerIndex];
  if (power.kind === "clear-color" && (!color || !getPowerCardColors(g0, who).includes(color))) return g0;
  if (power.kind === "swap-hand" && (targetWho == null || !Number.isInteger(targetWho) || targetWho === who || targetWho < 0 || targetWho >= g0.hands.length)) return g0;

  const transformKind = CONVERSION_KIND[power.kind];
  const transformedIds = new Set<number>();
  if (transformKind) {
    const numberCards = shuffle(g0.hands[who].filter((card) => card.kind === "num"));
    const maxConversions = Math.min(4, numberCards.length);
    const conversionCount = maxConversions;
    numberCards.slice(0, conversionCount).forEach((card) => transformedIds.add(card.id));
  }

  const g = clone(g0);
  const used = consumePowerCard(g, who, powerIndex);
  if (used.kind === "replace-draw-fours") {
    const targets = g.hands
      .map((hand, index) => ({ hand, index }))
      .filter(({ hand, index }) => index !== who && hand.some((card) => card.kind === "w4"));
    if (!targets.length) return g0;
    const target = targets[Math.floor(Math.random() * targets.length)].hand;
    for (let index = 0; index < target.length; index++) {
      if (target[index].kind !== "w4") continue;
      const replacement = drawRandomNumberCard(g);
      if (replacement) target[index] = replacement;
    }
    return g;
  }

  if (used.kind === "shuffle-opponent-hands") {
    const seats = Array.from({ length: g.hands.length - 1 }, (_, offset) => nextIdx(g, who, offset + 1));
    const pooledCards = shuffle(seats.flatMap((seat) => g.hands[seat]));
    for (const seat of seats) g.hands[seat] = [];
    pooledCards.forEach((card, index) => g.hands[seats[index % seats.length]].push(card));
    for (const seat of seats) triggerLastCardSwap(g, seat);
    return g;
  }

  if (used.kind === "peek-lowest-hand" || used.kind === "peek-all-hands") {
    const opponents = g.hands.map((_, seat) => seat).filter((seat) => seat !== who);
    const targets = used.kind === "peek-all-hands"
      ? opponents
      : (() => {
          const lowest = Math.min(...opponents.map((seat) => g.hands[seat].length));
          const tied = opponents.filter((seat) => g.hands[seat].length === lowest);
          return [tied[Math.floor(Math.random() * tied.length)]];
        })();
    const duration = used.kind === "peek-lowest-hand" ? 3000 : 4000;
    const until = Date.now() + duration;
    g.peek = { owner: who, targets, until };
    g.turnStart = until;
    return g;
  }

  if (used.kind === "swap-hand" && targetWho != null) {
    [g.hands[who], g.hands[targetWho]] = [g.hands[targetWho], g.hands[who]];
    g.events.push({ t: "hands-swapped", from: who, to: targetWho, automatic: false });
    triggerLastCardSwap(g, who);
    triggerLastCardSwap(g, targetWho);
    endPowerCardTurn(g, who);
    return g;
  }

  const convertedKind = CONVERSION_KIND[used.kind];
  if (convertedKind) {
    g.hands[who] = g.hands[who].map((card) => {
      if (!transformedIds.has(card.id)) return card;
      const wildcard = convertedKind === "wild" || convertedKind === "w4";
      return { ...card, kind: convertedKind, color: wildcard ? "wild" : card.color, n: 0 };
    });
    if (used.kind === "convert-to-wild-draw-four") endPowerCardTurn(g, who);
    return g;
  }

  if (used.kind === "clear-color" && color) {
    g.hands[who] = g.hands[who].filter((card) => card.color !== color);
    if (!g.hands[who].length) {
      endPowerCardTurn(g, who);
      g.winner = who;
      const bonus = who === g.scoringPlayer
        ? 100 + g.hands.reduce((sum, hand) => sum + hand.reduce((points, card) => points + cardPoints(card), 0), 0)
        : 0;
      g.bonus = bonus;
      if (bonus) g.score += bonus;
      g.events.push({ t: "win", by: who, bonus });
      return g;
    }
    triggerLastCardSwap(g, who);
    endPowerCardTurn(g, who);
  }
  return g;
}

export function chooseGameColor(g0: Game, who: number, color: Color): Game {
  if (g0.pendingColorFor !== who) return g0;
  const g = clone(g0);
  g.color = color;
  g.pendingColorFor = null;
  g.events.push({ t: "color", color });
  g.turnStart = Date.now();
  return g;
}

function nextIdx(g: Game, from: number, steps = 1): number {
  const playerCount = g.hands.length;
  return (((from + g.dir * steps) % playerCount) + playerCount) % playerCount;
}

function drawCards(g: Game, who: number, n: number, forced: boolean): Card | null {
  let last: Card | null = null;
  let count = 0;
  for (let i = 0; i < n; i++) {
    if (g.draw.length === 0) {
      if (g.discard.length <= 1) break;
      const top = g.discard.pop()!;
      g.draw = shuffle(g.discard);
      g.discard = [top];
      g.events.push({ t: "reshuffle" });
    }
    const c = g.draw.pop()!;
    g.hands[who].push(c);
    last = c;
    count++;
  }
  if (count) g.events.push({ t: "draw", who, count, forced });
  return last;
}

function drawSpecificKind(g: Game, who: number, kind: Kind, count: number): void {
  for (let i = 0; i < count; i++) {
    let index = g.draw.findIndex((card) => card.kind === kind);
    if (index < 0 && g.discard.length > 1) {
      const top = g.discard.pop()!;
      g.draw = shuffle(g.discard);
      g.discard = [top];
      g.events.push({ t: "reshuffle" });
      index = g.draw.findIndex((card) => card.kind === kind);
    }
    let card: Card;
    if (index >= 0) {
      card = g.draw.splice(index, 1)[0];
    } else if (g.draw.length) {
      const source = g.draw.pop()!;
      card = { ...source, color: "wild", kind, n: 0 };
    } else {
      const existingIds = [
        ...g.hands.flatMap((hand) => hand.map((held) => held.id)),
        ...g.discard.map((held) => held.id),
        ...g.powerHands.flatMap((hand) => hand.map((held) => held.id)),
        ...g.powerDraw.map((held) => held.id),
        ...g.powerObsolete.map((held) => held.id),
      ];
      card = { id: Math.max(0, ...existingIds) + 1, color: "wild", kind, n: 0 };
    }
    g.hands[who].push(card);
  }
  if (count) g.events.push({ t: "draw", who, count, forced: true });
}

export function drawTurn(g0: Game, who: number): Game {
  if (g0.peek && g0.peek.until > Date.now()) return g0;
  const g = clone(g0);
  const c = drawCards(g, who, 1, false);
  g.drew = true;
  g.drewId = c ? c.id : null;
  if (who === g.scoringPlayer) g.combo = 0;
  return g;
}

export function passTurn(g0: Game, who: number): Game {
  if (g0.peek && g0.peek.until > Date.now()) return g0;
  const g = clone(g0);
  g.events.push({ t: "pass", by: who });
  g.drew = false;
  g.drewId = null;
  g.cur = nextIdx(g, who);
  g.turns++;
  g.turnStart = Date.now();
  return g;
}

export function playCard(g0: Game, who: number, cardId: number, chosen?: Color): Game {
  if (g0.peek && g0.peek.until > Date.now()) return g0;
  const g = clone(g0);
  let hand = g.hands[who];
  const i = hand.findIndex((c) => c.id === cardId);
  if (i < 0) return g0;
  const card = hand.splice(i, 1)[0];
  g.discard.push(card);
  g.lastBy = who;
  g.drew = false;
  g.drewId = null;
  g.turns++;

  if (card.color === "wild") {
    g.color = chosen ?? chooseColor(hand);
    g.events.push({ t: "color", color: g.color });
  } else {
    g.color = card.color;
  }

  let pts = 0;
  let quick = false;
  if (who === g.scoringPlayer) {
    g.combo++;
    g.bestCombo = Math.max(g.bestCombo, g.combo);
    g.played++;
    const base = 10 + cardPoints(card);
    const mult = 1 + 0.25 * Math.min(g.combo - 1, 8);
    quick = Date.now() - g.turnStart < 2500;
    pts = Math.round(base * mult) + (quick ? 15 : 0);
    g.score += pts;
  }
  g.events.push({ t: "play", by: who, card, pts, combo: g.combo, quick });
  const boosterOwnerAtPlay = card.kind === "d2"
    ? g.powerHands.findIndex((cards, seat) => seat !== who && cards.some((power) => power.kind === "draw-two-replacement"))
    : -1;
  g.regularCardsPlayed++;
  const milestoneDirection = card.kind === "rev" ? -g.dir : g.dir;
  const milestoneStart = (((who + milestoneDirection) % g.hands.length) + g.hands.length) % g.hands.length;
  awardPowerCardsAtMilestone(g, milestoneStart, milestoneDirection as 1 | -1);

  const n = nextIdx(g, who);
  if (card.kind === "d2") {
    const boosterOwner = boosterOwnerAtPlay;
    const drawCount = boosterOwner >= 0 ? 4 : 2;
    if (boosterOwner >= 0) {
      const boosterIndex = g.powerHands[boosterOwner].findIndex((power) => power.kind === "draw-two-replacement");
      if (boosterIndex >= 0) consumePowerCard(g, boosterOwner, boosterIndex);
    }
    drawCards(g, n, drawCount, true);
    g.events.push({ t: "skip", who: n });
    g.cur = nextIdx(g, who, 2);
  }

  if (hand.length === 0) {
    g.winner = who;
    let bonus = 0;
    if (who === g.scoringPlayer) {
      bonus = 100 + g.hands.reduce((s, h) => s + h.reduce((a, c) => a + cardPoints(c), 0), 0);
      g.score += bonus;
    }
    g.bonus = bonus;
    g.events.push({ t: "win", by: who, bonus });
    return g;
  }
  if (hand.length === 1) {
    g.events.push({ t: "uno", by: who });
    triggerLastCardSwap(g, who);
    hand = g.hands[who];
  }

  switch (card.kind) {
    case "skip":
      g.events.push({ t: "skip", who: n });
      g.cur = nextIdx(g, who, 2);
      break;
    case "rev":
      g.dir = (g.dir * -1) as 1 | -1;
      g.events.push({ t: "reverse" });
      g.cur = nextIdx(g, who);
      break;
    case "d2":
      break;
    case "w4": {
      const arsenalIndex = g.powerHands[n].findIndex((power) => power.kind === "draw-four-arsenal");
      if (arsenalIndex >= 0) {
        consumePowerCard(g, n, arsenalIndex);
        drawSpecificKind(g, n, "w4", 4);
      } else {
        drawCards(g, n, 4, true);
      }
      g.events.push({ t: "skip", who: n });
      g.cur = nextIdx(g, who, 2);
      break;
    }
    default:
      g.cur = n;
  }
  g.turnStart = Date.now();
  return g;
}

export function chooseColor(hand: Card[]): Color {
  const counts = Object.fromEntries(COLORS.map((color) => [color, 0])) as Record<Color, number>;
  for (const c of hand) if (c.color !== "wild") counts[c.color]++;
  let best: Color[] = [];
  let max = -1;
  for (const c of COLORS) {
    if (counts[c] > max) {
      max = counts[c];
      best = [c];
    } else if (counts[c] === max) best.push(c);
  }
  return best[Math.floor(Math.random() * best.length)];
}

export function aiStep(g: Game): Game {
  if (g.peek && g.peek.until > Date.now()) return g;
  const who = g.cur;
  const hand = g.hands[who];
  if (g.pendingColorFor === who) return chooseGameColor(g, who, chooseColor(hand));
  const swap = g.powerHands[who]?.find((power) => power.kind === "replace-draw-fours");
  if (swap && canUsePowerCard(g, who, swap.id)) return usePowerCard(g, who, swap.id);
  const handShuffle = g.powerHands[who]?.find((power) => power.kind === "shuffle-opponent-hands");
  if (handShuffle && canUsePowerCard(g, who, handShuffle.id)) return usePowerCard(g, who, handShuffle.id);
  const lowestPeek = g.powerHands[who]?.find((power) => power.kind === "peek-lowest-hand");
  if (lowestPeek && canUsePowerCard(g, who, lowestPeek.id)) return usePowerCard(g, who, lowestPeek.id);
  const tablePeek = g.powerHands[who]?.find((power) => power.kind === "peek-all-hands");
  if (tablePeek && canUsePowerCard(g, who, tablePeek.id)) return usePowerCard(g, who, tablePeek.id);
  const handSwap = g.powerHands[who]?.find((power) => power.kind === "swap-hand");
  if (handSwap && canUsePowerCard(g, who, handSwap.id)) {
    const target = g.hands.map((cards, seat) => ({ seat, count: cards.length }))
      .filter(({ seat }) => seat !== who)
      .sort((a, b) => b.count - a.count)[0];
    if (target) return usePowerCard(g, who, handSwap.id, undefined, target.seat);
  }
  const clear = g.powerHands[who]?.find((power) => power.kind === "clear-color");
  if (clear && canUsePowerCard(g, who, clear.id)) {
    const color = chooseColor(hand);
    return usePowerCard(g, who, clear.id, color);
  }
  const conversion = g.powerHands[who]?.find((power) => CONVERSION_KIND[power.kind]);
  if (conversion && canUsePowerCard(g, who, conversion.id)) return usePowerCard(g, who, conversion.id);
  const top = topCard(g);
  const playable = hand.filter((c) => canPlay(c, top, g.color, hand));
  if (playable.length === 0) {
    return g.drew ? passTurn(g, who) : drawTurn(g, who);
  }
  const nxt = nextIdx(g, who);
  const threat = g.hands[nxt].length <= 2 ? 1 : 0;
  const colorCount: Record<string, number> = {};
  for (const c of hand) colorCount[c.color] = (colorCount[c.color] || 0) + 1;
  let best = playable[0];
  let bestScore = -1e9;
  for (const c of playable) {
    let s = Math.random() * 6;
    if (c.kind === "wild" || c.kind === "w4") s += hand.length <= 3 || playable.length === 1 ? 5 : -18;
    else s += (colorCount[c.color] || 0) * 1.5;
    if (c.kind === "num") s += c.n * 0.6;
    else if (c.kind !== "wild") s += 6;
    if (threat && (c.kind === "d2" || c.kind === "skip" || c.kind === "w4")) s += 40;
    if (c.kind === "w4" && !threat) s -= 6;
    if (s > bestScore) {
      bestScore = s;
      best = c;
    }
  }
  const rest = hand.filter((c) => c.id !== best.id);
  return playCard(g, who, best.id, best.color === "wild" ? chooseColor(rest) : undefined);
}

export const COLOR_HEX: Record<Color, string> = {
  red: "#e5312b",
  yellow: "#f6c910",
  green: "#2fa62b",
  blue: "#1664d6",
  purple: "#644392",
  teal: "#118C89",
  pink: "#DD3C64",
  navy: "#013E71",
  orange: "#F17703",
  brown: "#5F3A1B",
};
