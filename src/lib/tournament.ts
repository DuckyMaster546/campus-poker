import type { BlindLevel } from "../types";

export const DEFAULT_BLIND_LEVELS: BlindLevel[] = [
  { level: 1, smallBlind: 5, bigBlind: 10, ante: 0, durationMinutes: 12 },
  { level: 2, smallBlind: 10, bigBlind: 20, ante: 0, durationMinutes: 12 },
  { level: 3, smallBlind: 15, bigBlind: 30, ante: 5, durationMinutes: 12 },
  { level: 4, smallBlind: 25, bigBlind: 50, ante: 5, durationMinutes: 12 },
  { level: 5, smallBlind: 50, bigBlind: 100, ante: 10, durationMinutes: 10 },
  { level: 6, smallBlind: 100, bigBlind: 200, ante: 25, durationMinutes: 10 },
];

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
