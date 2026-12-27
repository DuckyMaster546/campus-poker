import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { CAMPUS_META, COLORS, FONT_FAMILY, type CampusId } from "../theme";

export function UniversityBadge({
  campus,
  size = "sm",
  verified = false,
}: {
  campus: CampusId;
  size?: "xs" | "sm" | "md";
  verified?: boolean;
}) {
  const meta = CAMPUS_META[campus] ?? CAMPUS_META.ucla;
  const iconSize = size === "xs" ? 11 : size === "md" ? 14 : 12;

  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: meta.badgeBg },
        size === "xs" && styles.pillXs,
        size === "md" && styles.pillMd,
      ]}
    >
      <Text
        style={[
          styles.label,
          { color: meta.accent },
          size === "xs" && styles.labelXs,
          size === "md" && styles.labelMd,
        ]}
      >
        {meta.name}
      </Text>
      {verified ? (
        <Ionicons
          name="checkmark-circle"
          size={iconSize}
          color={COLORS.systemGreen}
          accessibilityLabel="Verified .edu campus"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  pillXs: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    gap: 3,
  },
  pillMd: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 7,
    gap: 5,
  },
  label: {
    fontFamily: FONT_FAMILY,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.1,
  },
  labelXs: {
    fontSize: 11,
  },
  labelMd: {
    fontSize: 13,
  },
});
