import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { CAMPUS_META, FONT_FAMILY, type CampusId } from "../theme";

export function UniversityBadge({
  campus,
  size = "sm",
}: {
  campus: CampusId;
  size?: "xs" | "sm" | "md";
}) {
  const meta = CAMPUS_META[campus] ?? CAMPUS_META.ucla;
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
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  pillXs: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  pillMd: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 7,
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
