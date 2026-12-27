import { describe, expect, it } from "vitest";
import {
  adjustChipCount,
  calculateChipTotal,
  calculateTotalChipCount,
  DEFAULT_CHIP_DENOMINATIONS,
  EMPTY_CHIP_COUNTS,
  formatChipBreakdown,
} from "../chipCounter";

describe("chipCounter", () => {
  it("calculates stack totals accurately with default denominations", () => {
    const counts = { white: 10, red: 8, blue: 5, green: 4, black: 3 };
    // 10*1 + 8*5 + 5*10 + 4*25 + 3*100 = 10 + 40 + 50 + 100 + 300 = 500
    expect(calculateChipTotal(counts)).toBe(500);
    expect(calculateTotalChipCount(counts)).toBe(30);
  });

  it("supports custom host denominations", () => {
    const counts = { white: 5, red: 4, blue: 2, green: 0, black: 1 };
    const customDenoms = { ...DEFAULT_CHIP_DENOMINATIONS, white: 5, red: 25, blue: 50, black: 500 };
    // 5*5 + 4*25 + 2*50 + 1*500 = 25 + 100 + 100 + 500 = 725
    expect(calculateChipTotal(counts, customDenoms)).toBe(725);
  });

  it("clamps negative adjustments to zero", () => {
    let counts = { ...EMPTY_CHIP_COUNTS };
    counts = adjustChipCount(counts, "red", 5);
    counts = adjustChipCount(counts, "red", -10);
    expect(counts.red).toBe(0);
  });

  it("formats a readable breakdown string", () => {
    const counts = { ...EMPTY_CHIP_COUNTS, green: 4, black: 2 };
    expect(formatChipBreakdown(counts)).toBe("4×Green (25) · 2×Black (100)");
    expect(formatChipBreakdown(EMPTY_CHIP_COUNTS)).toBe("No chips counted yet");
  });
});
