import { describe, expect, it } from "vitest";
import { DEFAULT_BLIND_LEVELS, formatClock } from "../tournament";

describe("Tourney Blind Clock", () => {
  it("provides ascending dorm tournament blind levels", () => {
    expect(DEFAULT_BLIND_LEVELS.length).toBeGreaterThanOrEqual(6);
    for (let i = 1; i < DEFAULT_BLIND_LEVELS.length; i += 1) {
      expect(DEFAULT_BLIND_LEVELS[i].bigBlind).toBeGreaterThan(
        DEFAULT_BLIND_LEVELS[i - 1].bigBlind,
      );
    }
  });

  it("formats countdown seconds as MM:SS cleanly", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(65)).toBe("01:05");
    expect(formatClock(720)).toBe("12:00");
    expect(formatClock(-5)).toBe("00:00");
  });
});
