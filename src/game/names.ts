const PLAYER_NAME_MAX_LENGTH = 16;

export function sanitizePlayerName(value: string): string {
  return value.replace(/[^A-Za-z0-9]/g, "").slice(0, PLAYER_NAME_MAX_LENGTH);
}

export function normalizePlayerName(value: unknown): string {
  const cleaned = sanitizePlayerName(typeof value === "string" ? value : "");
  return cleaned || "Player";
}
