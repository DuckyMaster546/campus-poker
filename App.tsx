import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { OnboardingModal } from "./src/components/OnboardingModal";
import { CampusScreen } from "./src/screens/CampusScreen";
import { GameScreen } from "./src/screens/GameScreen";
import { HostScreen } from "./src/screens/HostScreen";
import { AppStateProvider, useAppState } from "./src/state/AppStateContext";
import { COLORS } from "./src/theme";

type TabKey = "game" | "host" | "campus";

const TABS: {
  key: TabKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: "game", label: "Game", icon: "layers-outline", activeIcon: "layers" },
  { key: "host", label: "Host", icon: "timer-outline", activeIcon: "timer" },
  { key: "campus", label: "Campus", icon: "school-outline", activeIcon: "school" },
];

function AppShell() {
  const [activeTab, setActiveTab] = useState<TabKey>("game");
  const { syncMode, realtimeConnected, openOnboarding } = useAppState();

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <StatusBar style="light" />

      {/* Compact Brand Header */}
      <View style={styles.brandBar}>
        <View style={styles.brandLeft}>
          <View style={styles.logoTile}>
            <Text style={styles.logoSuit}>♠</Text>
          </View>
          <View>
            <Text style={styles.brandName}>Campus Poker</Text>
            <Text style={styles.brandTag}>Play-Chips Social Ledger</Text>
          </View>
        </View>
        <View style={styles.brandRight}>
        <Pressable
          onPress={openOnboarding}
          hitSlop={8}
          style={styles.guideBtn}
          accessibilityRole="button"
          accessibilityLabel="Replay app guide"
        >
          <Ionicons name="help" size={16} color={COLORS.emerald} />
          <Text style={styles.guideBtnText}>Guide</Text>
        </Pressable>
        <View
          style={[
            styles.betaPill,
            syncMode === "live" && {
              backgroundColor: COLORS.emeraldSoft,
              borderColor: COLORS.emerald,
            },
          ]}
        >
          <Text
            style={[
              styles.betaPillText,
              syncMode === "live" && { color: COLORS.emerald },
            ]}
          >
            {syncMode === "live"
              ? realtimeConnected
                ? "● Live Sync"
                : "Live Sync"
              : "Local Demo"}
          </Text>
        </View>
        </View>
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        {activeTab === "game" ? <GameScreen /> : null}
        {activeTab === "host" ? <HostScreen /> : null}
        {activeTab === "campus" ? <CampusScreen /> : null}
      </View>

      {/* Bottom Tab Bar */}
      <View style={styles.tabBar}>
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={styles.tabBtn}
            >
              <Ionicons
                name={active ? tab.activeIcon : tab.icon}
                size={22}
                color={active ? COLORS.emerald : COLORS.textMuted}
              />
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* First-launch onboarding & replayable tutorial */}
      <OnboardingModal />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppStateProvider>
        <AppShell />
      </AppStateProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  brandBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surfaceSubtle,
  },
  brandLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logoTile: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.felt,
    borderWidth: 1,
    borderColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
  },
  logoSuit: {
    color: COLORS.emerald,
    fontSize: 18,
    fontWeight: "900",
  },
  brandName: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.2,
  },
  brandTag: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "600",
  },
  brandRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  guideBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.4)",
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  guideBtnText: {
    color: COLORS.emerald,
    fontSize: 11,
    fontWeight: "800",
  },
  betaPill: {
    backgroundColor: COLORS.skySoft,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.35)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  betaPillText: {
    color: COLORS.sky,
    fontSize: 11,
    fontWeight: "800",
  },
  content: {
    flex: 1,
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: COLORS.surfaceSubtle,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    paddingBottom: 6,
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
    fontWeight: "700",
  },
  tabLabelActive: {
    color: COLORS.emerald,
  },
});
