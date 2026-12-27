import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppState } from "../state/AppStateContext";
import { COLORS } from "../theme";
import type { TipTab } from "../types";

const TIP_COPY: Record<TipTab, { icon: keyof typeof Ionicons.glyphMap; text: string }> = {
  game: {
    icon: "qr-code-outline",
    text: "Tap the table code pill to share a QR code, or tap Scan next to any stack to count chips.",
  },
  host: {
    icon: "timer-outline",
    text: "Create a game invite to collect RSVPs, or switch to Tourney to run the blind timer.",
  },
  campus: {
    icon: "trophy-outline",
    text: "Switch campuses up top, then tap reactions on the highlight feed to hype your school's clips.",
  },
};

export function QuickTipBanner({ tab }: { tab: TipTab }) {
  const { data, dismissTip, openOnboarding } = useAppState();
  if (data.dismissedTips?.[tab]) return null;
  const tip = TIP_COPY[tab];

  return (
    <View style={styles.banner}>
      <Ionicons name={tip.icon} size={16} color={COLORS.gold} />
      <Text style={styles.text}>
        <Text style={styles.lead}>Tip · </Text>
        {tip.text}
      </Text>
      <Pressable onPress={openOnboarding} hitSlop={6} accessibilityRole="button">
        <Text style={styles.link}>Guide</Text>
      </Pressable>
      <Pressable
        onPress={() => dismissTip(tab)}
        hitSlop={8}
        style={styles.close}
        accessibilityRole="button"
        accessibilityLabel="Dismiss tip"
      >
        <Ionicons name="close" size={16} color={COLORS.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.35)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  text: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
  },
  lead: {
    color: COLORS.gold,
    fontWeight: "900",
  },
  link: {
    color: COLORS.gold,
    fontWeight: "800",
    textDecorationLine: "underline",
  },
  close: {
    paddingTop: 1,
  },
});
