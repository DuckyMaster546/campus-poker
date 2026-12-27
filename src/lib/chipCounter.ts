export type ChipColor = "white" | "red" | "blue" | "green" | "black";

export type ChipDenominations = Record<ChipColor, number>;
export type ChipCounts = Record<ChipColor, number>;

export const CHIP_COLORS: ChipColor[] = ["white", "red", "blue", "green", "black"];

export const DEFAULT_CHIP_DENOMINATIONS: ChipDenominations = {
  white: 1,
  red: 5,
  blue: 10,
  green: 25,
  black: 100,
};

export const EMPTY_CHIP_COUNTS: ChipCounts = {
  white: 0,
  red: 0,
  blue: 0,
  green: 0,
  black: 0,
};

export const CHIP_COLOR_META: Record<
  ChipColor,
  { label: string; fill: string; ring: string; text: string }
> = {
  white: { label: "White", fill: "#F8FAFC", ring: "#94A3B8", text: "#0F172A" },
  red: { label: "Red", fill: "#DC2626", ring: "#FCA5A5", text: "#FFFFFF" },
  blue: { label: "Blue", fill: "#2563EB", ring: "#93C5FD", text: "#FFFFFF" },
  green: { label: "Green", fill: "#059669", ring: "#6EE7B7", text: "#FFFFFF" },
  black: { label: "Black", fill: "#1E293B", ring: "#94A3B8", text: "#F8FAFC" },
};

export function calculateChipTotal(
  counts: ChipCounts,
  denominations: ChipDenominations = DEFAULT_CHIP_DENOMINATIONS,
): number {
  return CHIP_COLORS.reduce((sum, color) => {
    const count = Math.max(0, Math.floor(counts[color] || 0));
    const denom = Math.max(0, Math.floor(denominations[color] || 0));
    return sum + count * denom;
  }, 0);
}

export function calculateTotalChipCount(counts: ChipCounts): number {
  return CHIP_COLORS.reduce(
    (sum, color) => sum + Math.max(0, Math.floor(counts[color] || 0)),
    0,
  );
}

export function adjustChipCount(
  counts: ChipCounts,
  color: ChipColor,
  delta: number,
): ChipCounts {
  return {
    ...counts,
    [color]: Math.max(0, Math.floor((counts[color] || 0) + delta)),
  };
}

export function formatChipBreakdown(
  counts: ChipCounts,
  denominations: ChipDenominations = DEFAULT_CHIP_DENOMINATIONS,
): string {
  const parts = CHIP_COLORS.filter((color) => (counts[color] || 0) > 0).map(
    (color) => `${counts[color]}×${CHIP_COLOR_META[color].label} (${denominations[color]})`,
  );
  return parts.length > 0 ? parts.join(" · ") : "No chips counted yet";
}
