import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { CAMPUS_META, type CampusId } from "../theme";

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
        { backgroundColor: meta.badgeBg, borderColor: meta.accent },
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
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: "flex-start",
  },
  pillXs: {
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  pillMd: {
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  labelXs: {
    fontSize: 10,
  },
  labelMd: {
    fontSize: 12,
  },
});
