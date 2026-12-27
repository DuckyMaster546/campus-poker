import { describe, expect, it } from "vitest";
import {
  computeAverageStack,
  createDefaultBlindLevels,
  formatClock,
  skipBlindLevel,
  tickTournamentSecond,
} from "../tournament";
import type { TournamentState } from "../../types";

describe("tournament timer helpers", () => {
  it("formats seconds as MM:SS", () => {
    expect(formatClock(725)).toBe("12:05");
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(-5)).toBe("00:00");
  });

  it("computes average stack cleanly", () => {
    expect(computeAverageStack(5000, 12, 6)).toBe(10000);
    expect(computeAverageStack(5000, 8, 0)).toBe(0);
  });

  it("advances to the next blind level when timer hits zero", () => {
    const levels = createDefaultBlindLevels();
    const state: TournamentState = {
      name: "Dorm Turbo",
      startingStack: 5000,
      totalEntrants: 8,
      playersRemaining: 6,
      currentLevelIndex: 0,
      secondsRemaining: 1,
      isRunning: true,
      levels,
    };

    const next = tickTournamentSecond(state);
    expect(next.currentLevelIndex).toBe(1);
    expect(next.secondsRemaining).toBe(levels[1].durationMinutes * 60);
    expect(next.isRunning).toBe(true);
  });

  it("clamps skipBlindLevel within bounds", () => {
    const levels = createDefaultBlindLevels();
    const state: TournamentState = {
      name: "Dorm Turbo",
      startingStack: 5000,
      totalEntrants: 8,
      playersRemaining: 8,
      currentLevelIndex: 0,
      secondsRemaining: 300,
      isRunning: false,
      levels,
    };

    expect(skipBlindLevel(state, -1).currentLevelIndex).toBe(0);
    expect(skipBlindLevel(state, 1).currentLevelIndex).toBe(1);
  });
});
