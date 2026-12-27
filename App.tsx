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
import { COLORS } from "./src/theme";

type TabKey = "play" | "spaces" | "you";

function MainShell() {
  const { state, hydrated, completeOnboarding } = useAppState();
  const [activeTab, setActiveTab] = useState<TabKey>("play");

  const tabs: {
    key: TabKey;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
  }[] = [
    { key: "play", label: "Play", icon: "videocam-outline" },
    { key: "spaces", label: "Spaces", icon: "planet-outline" },
    { key: "you", label: "You", icon: "person-outline" },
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

      {/* Clean 3-Tab Bottom Bar */}
      <View style={styles.tabBar}>
        {tabs.map((t) => {
          const active = activeTab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setActiveTab(t.key)}
              style={styles.tabBtn}
            >
              <Ionicons
                name={t.icon}
                size={22}
                color={active ? COLORS.emerald : COLORS.textMuted}
              />
              <Text
                style={[
                  styles.tabLabel,
                  active && styles.tabLabelActive,
                ]}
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
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    paddingBottom: 8,
  },
  tabBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingVertical: 4,
  },
  tabLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "800",
  },
  tabLabelActive: {
    color: COLORS.emerald,
  },
});
