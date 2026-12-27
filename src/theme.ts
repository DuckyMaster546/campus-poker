import { Platform, StyleSheet } from "react-native";

// Apple Human Interface Guidelines (iOS Dark Mode System Palette)
export const COLORS = {
  // System Backgrounds
  bg: "#000000", // systemBackground
  surface: "#1C1C1E", // secondarySystemBackground
  surfaceElevated: "#2C2C2E", // tertiarySystemBackground
  surfaceQuaternary: "#3A3A3C", // active segment / elevated control
  surfaceSubtle: "#141416",
  tabBarBg: "rgba(22, 22, 24, 0.92)",
  sheetBackdrop: "rgba(0, 0, 0, 0.62)",

  // Separators & Fills
  separator: "rgba(84, 84, 88, 0.6)",
  separatorOpaque: "#38383A",
  fillTertiary: "rgba(118, 118, 128, 0.24)",
  grabber: "rgba(235, 235, 245, 0.3)",

  // Labels
  label: "#FFFFFF",
  labelSecondary: "rgba(235, 235, 245, 0.6)",
  labelTertiary: "rgba(235, 235, 245, 0.3)",

  // Apple System Semantic & Accent Colors (Dark Mode)
  systemBlue: "#0A84FF",
  systemBlueTint: "rgba(10, 132, 255, 0.16)",
  systemGreen: "#30D158",
  systemGreenTint: "rgba(48, 209, 88, 0.16)",
  systemRed: "#FF453A",
  systemRedTint: "rgba(255, 69, 58, 0.16)",
  systemYellow: "#FFD60A",
  systemYellowTint: "rgba(255, 214, 10, 0.16)",
  systemIndigo: "#5E5CE6",
  systemIndigoTint: "rgba(94, 92, 230, 0.18)",
  systemOrange: "#FF9F0A",
  systemOrangeTint: "rgba(255, 159, 10, 0.16)",

  // Playing Card Surface
  cardWhite: "#FFFFFF",
  suitRed: "#FF3B30",
  suitBlack: "#000000",

  // Compatibility aliases (mapped to HIG tokens)
  text: "#FFFFFF",
  textSecondary: "rgba(235, 235, 245, 0.6)",
  textMuted: "rgba(235, 235, 245, 0.3)",
  border: "rgba(84, 84, 88, 0.6)",
  borderBright: "#38383A",
  emerald: "#30D158",
  emeraldSoft: "rgba(48, 209, 88, 0.16)",
  gold: "#FFD60A",
  goldSoft: "rgba(255, 214, 10, 0.16)",
  crimson: "#FF453A",
  crimsonSoft: "rgba(255, 69, 58, 0.16)",
  sky: "#0A84FF",
  skySoft: "rgba(10, 132, 255, 0.16)",
} as const;

export const FONT_FAMILY = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", system-ui, sans-serif',
  default: undefined,
});

// Apple iOS Dynamic Type Scale
export const TYPE = {
  largeTitle: {
    fontFamily: FONT_FAMILY,
    fontSize: 34,
    fontWeight: "700" as const,
    lineHeight: 41,
    letterSpacing: -0.4,
    color: COLORS.label,
  },
  title2: {
    fontFamily: FONT_FAMILY,
    fontSize: 22,
    fontWeight: "700" as const,
    lineHeight: 28,
    letterSpacing: -0.2,
    color: COLORS.label,
  },
  title3: {
    fontFamily: FONT_FAMILY,
    fontSize: 20,
    fontWeight: "600" as const,
    lineHeight: 25,
    letterSpacing: -0.1,
    color: COLORS.label,
  },
  headline: {
    fontFamily: FONT_FAMILY,
    fontSize: 17,
    fontWeight: "600" as const,
    lineHeight: 22,
    letterSpacing: -0.2,
    color: COLORS.label,
  },
  body: {
    fontFamily: FONT_FAMILY,
    fontSize: 17,
    fontWeight: "400" as const,
    lineHeight: 22,
    color: COLORS.label,
  },
  callout: {
    fontFamily: FONT_FAMILY,
    fontSize: 16,
    fontWeight: "400" as const,
    lineHeight: 21,
    color: COLORS.label,
  },
  subheadline: {
    fontFamily: FONT_FAMILY,
    fontSize: 15,
    fontWeight: "400" as const,
    lineHeight: 20,
    color: COLORS.labelSecondary,
  },
  footnote: {
    fontFamily: FONT_FAMILY,
    fontSize: 13,
    fontWeight: "400" as const,
    lineHeight: 18,
    color: COLORS.labelSecondary,
  },
  caption1: {
    fontFamily: FONT_FAMILY,
    fontSize: 12,
    fontWeight: "400" as const,
    lineHeight: 16,
    color: COLORS.labelSecondary,
  },
  caption2: {
    fontFamily: FONT_FAMILY,
    fontSize: 11,
    fontWeight: "500" as const,
    lineHeight: 13,
    color: COLORS.labelSecondary,
  },
  sectionHeader: {
    fontFamily: FONT_FAMILY,
    fontSize: 13,
    fontWeight: "400" as const,
    lineHeight: 18,
    letterSpacing: 0.3,
    textTransform: "uppercase" as const,
    color: COLORS.labelSecondary,
  },
  tabular: {
    fontVariant: ["tabular-nums"] as ("tabular-nums")[],
  },
};

export const SPACING = {
  page: 16,
  sheet: 20,
  section: 24,
  cell: 12,
  cardRadius: 12,
  sheetRadius: 20,
  buttonHeight: 50,
  buttonRadius: 12,
  minTouch: 44,
  hairline: StyleSheet.hairlineWidth,
} as const;

export const CAMPUS_META = {
  ucla: {
    id: "ucla",
    name: "UCLA",
    fullName: "UC Los Angeles",
    mascot: "Bruins",
    accent: "#0A84FF",
    secondary: "#FFD60A",
    badgeBg: "rgba(10, 132, 255, 0.16)",
  },
  usc: {
    id: "usc",
    name: "USC",
    fullName: "Univ. of Southern California",
    mascot: "Trojans",
    accent: "#FF453A",
    secondary: "#FFD60A",
    badgeBg: "rgba(255, 69, 58, 0.16)",
  },
  berkeley: {
    id: "berkeley",
    name: "UC Berkeley",
    fullName: "UC Berkeley",
    mascot: "Golden Bears",
    accent: "#FFD60A",
    secondary: "#0A84FF",
    badgeBg: "rgba(255, 214, 10, 0.16)",
  },
  stanford: {
    id: "stanford",
    name: "Stanford",
    fullName: "Stanford University",
    mascot: "Cardinal",
    accent: "#FF6961",
    secondary: "#FFFFFF",
    badgeBg: "rgba(255, 69, 58, 0.16)",
  },
} as const;

export type CampusId = keyof typeof CAMPUS_META;
export const CAMPUS_IDS: CampusId[] = ["ucla", "usc", "berkeley", "stanford"];
