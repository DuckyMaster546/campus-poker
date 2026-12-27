import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { OnboardingModal } from "./src/components/OnboardingModal";
import { PlayScreen } from "./src/screens/PlayScreen";
import { ProfileScreen } from "./src/screens/ProfileScreen";
import { SpacesScreen } from "./src/screens/SpacesScreen";
import { AppStateProvider, useAppState } from "./src/state/AppStateContext";
import { COLORS, FONT_FAMILY, SPACING } from "./src/theme";

type TabKey = "play" | "spaces" | "you";

function MainShell() {
  const { state, hydrated, completeOnboarding } = useAppState();
  const [activeTab, setActiveTab] = useState<TabKey>("play");

  const tabs: {
    key: TabKey;
    label: string;
    activeIcon: keyof typeof Ionicons.glyphMap;
    inactiveIcon: keyof typeof Ionicons.glyphMap;
  }[] = [
    {
      key: "play",
      label: "Play",
      activeIcon: "videocam",
      inactiveIcon: "videocam-outline",
    },
    {
      key: "spaces",
      label: "Spaces",
      activeIcon: "people",
      inactiveIcon: "people-outline",
    },
    {
      key: "you",
      label: "You",
      activeIcon: "person-circle",
      inactiveIcon: "person-circle-outline",
    },
  ];

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <StatusBar style="light" />

      <View style={styles.content}>
        {activeTab === "play" ? (
          <PlayScreen />
        ) : activeTab === "spaces" ? (
          <SpacesScreen onJumpToPlay={() => setActiveTab("play")} />
        ) : (
          <ProfileScreen />
        )}
      </View>

      {/* Apple iOS Translucent Tab Bar */}
      <View style={styles.tabBar} accessibilityRole="tablist">
        {tabs.map((t) => {
          const active = activeTab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setActiveTab(t.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [
                styles.tabBtn,
                pressed && { opacity: 0.7 },
              ]}
            >
              <Ionicons
                name={active ? t.activeIcon : t.inactiveIcon}
                size={24}
                color={active ? COLORS.systemBlue : COLORS.labelSecondary}
              />
              <Text
                style={[styles.tabLabel, active && styles.tabLabelActive]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <OnboardingModal
        visible={hydrated && !state.hasCompletedOnboarding}
        initialName={state.profile.name}
        initialCampus={state.profile.campus}
        onComplete={completeOnboarding}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppStateProvider>
        <MainShell />
      </AppStateProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: COLORS.tabBarBg,
    borderTopWidth: SPACING.hairline,
    borderTopColor: COLORS.separator,
    paddingTop: 6,
    paddingBottom: 6,
  },
  tabBtn: {
    flex: 1,
    minHeight: 49,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  tabLabel: {
    fontFamily: FONT_FAMILY,
    color: COLORS.labelSecondary,
    fontSize: 10,
    fontWeight: "500",
    letterSpacing: 0.1,
  },
  tabLabelActive: {
    color: COLORS.systemBlue,
    fontWeight: "600",
  },
});
