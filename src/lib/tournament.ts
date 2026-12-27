import { CAMPUS_META } from "../theme";
import type { BlindLevel, GameInvite, TournamentState } from "../types";

export function createDefaultBlindLevels(): BlindLevel[] {
  return [
    { id: "lvl-1", level: 1, smallBlind: 25, bigBlind: 50, ante: 0, durationMinutes: 12 },
    { id: "lvl-2", level: 2, smallBlind: 50, bigBlind: 100, ante: 0, durationMinutes: 12 },
    { id: "lvl-3", level: 3, smallBlind: 75, bigBlind: 150, ante: 25, durationMinutes: 12 },
    { id: "lvl-4", level: 4, smallBlind: 100, bigBlind: 200, ante: 25, durationMinutes: 15 },
    { id: "lvl-5", level: 5, smallBlind: 150, bigBlind: 300, ante: 50, durationMinutes: 15 },
    { id: "lvl-6", level: 6, smallBlind: 200, bigBlind: 400, ante: 50, durationMinutes: 15 },
    { id: "lvl-7", level: 7, smallBlind: 300, bigBlind: 600, ante: 100, durationMinutes: 15 },
    { id: "lvl-8", level: 8, smallBlind: 500, bigBlind: 1000, ante: 100, durationMinutes: 20 },
  ];
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function computeAverageStack(
  startingStack: number,
  totalEntrants: number,
  playersRemaining: number,
): number {
  if (totalEntrants <= 0 || playersRemaining <= 0) return 0;
  return Math.round((startingStack * totalEntrants) / playersRemaining);
}

export function tickTournamentSecond(state: TournamentState): TournamentState {
  if (!state.isRunning || state.levels.length === 0) return state;

  if (state.secondsRemaining > 1) {
    return {
      ...state,
      secondsRemaining: state.secondsRemaining - 1,
    };
  }

  // Advance to next level if available, otherwise stop at 00:00
  const nextIndex = state.currentLevelIndex + 1;
  if (nextIndex < state.levels.length) {
    return {
      ...state,
      currentLevelIndex: nextIndex,
      secondsRemaining: state.levels[nextIndex].durationMinutes * 60,
    };
  }

  return {
    ...state,
    secondsRemaining: 0,
    isRunning: false,
  };
}

export function skipBlindLevel(
  state: TournamentState,
  delta: 1 | -1,
): TournamentState {
  if (state.levels.length === 0) return state;
  const nextIndex = Math.max(
    0,
    Math.min(state.levels.length - 1, state.currentLevelIndex + delta),
  );
  return {
    ...state,
    currentLevelIndex: nextIndex,
    secondsRemaining: state.levels[nextIndex].durationMinutes * 60,
  };
}

export function formatInviteText(invite: GameInvite): string {
  const campus = CAMPUS_META[invite.campus].name;
  const modeLabel =
    invite.mode === "friendly_ledger" ? "Friendly Ledger (Points)" : "Play Chips";
  const seatsLeft = Math.max(0, invite.maxSeats - invite.rsvps.length);
  const seatStatus =
    seatsLeft > 0
      ? `${invite.rsvps.length}/${invite.maxSeats} seats filled (${seatsLeft} open)`
      : `Table full (${invite.maxSeats}/${invite.maxSeats}) · ${invite.waitlist.length} on waitlist`;

  return [
    `🃏 ${invite.title} (${campus})`,
    `🗓️ ${invite.dateTimeLabel}`,
    `📍 ${invite.location}`,
    `🎯 Mode: ${modeLabel} · Starting stack: ${invite.startingChips.toLocaleString("en-US")}`,
    `🪑 ${seatStatus}`,
    invite.notes ? `💬 ${invite.notes}` : "",
    "",
    "RSVP on Campus Poker — strictly play-chips & dorm banter!",
  ]
    .filter(Boolean)
    .join("\n");
}
