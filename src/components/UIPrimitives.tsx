import * as Clipboard from "expo-clipboard";
import React from "react";
import { Platform, Share, StyleSheet, Text, View } from "react-native";
import { COLORS } from "../theme";

export async function shareTextNative(title: string, message: string): Promise<"shared" | "copied"> {
  if (Platform.OS === "web") {
    await Clipboard.setStringAsync(message);
    return "copied";
  }
  try {
    await Share.share({ title, message });
    return "shared";
  } catch {
    await Clipboard.setStringAsync(message);
    return "copied";
  }
}

export async function copyText(message: string): Promise<void> {
  await Clipboard.setStringAsync(message);
}

export function StatusBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.toast}>
      <Text style={styles.toastText}>{message}</Text>
    </View>
  );
}

export function SectionTitle({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.sectionRow}>
      <View style={styles.sectionLeft}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSub}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    backgroundColor: COLORS.emeraldDark,
    borderColor: COLORS.emerald,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  toastText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
    gap: 10,
  },
  sectionLeft: {
    flex: 1,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  sectionSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
});
