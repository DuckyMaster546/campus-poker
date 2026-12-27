import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { BroadcastClipModal } from "../components/BroadcastClipModal";
import { UniversityBadge } from "../components/UniversityBadge";
import { useAppState } from "../state/AppStateContext";
import { CAMPUS_IDS, CAMPUS_META, COLORS } from "../theme";
import type { LoggedHand } from "../types";

export function ProfileScreen() {
  const {
    state,
    syncMode,
    updateProfile,
    reopenOnboarding,
    resetDemoData,
  } = useAppState();

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(state.profile.name);
  const [selectedClip, setSelectedClip] = useState<LoggedHand | null>(null);

  const myNameLower = state.profile.name.trim().toLowerCase();

  const myHands = useMemo(
    () =>
      state.hands.filter((h) =>
        h.players.some((p) => p.name.toLowerCase() === myNameLower),
      ),
    [state.hands, myNameLower],
  );

  const stats = useMemo(() => {
    const games = new Set(myHands.map((h) => h.tableId)).size;
    const wins = myHands.filter(
      (h) => h.winnerName.toLowerCase() === myNameLower,
    ).length;
    return { games, wins, clips: myHands.length };
  }, [myHands, myNameLower]);

  const commitName = () => {
    updateProfile(nameDraft, state.profile.campus);
    setEditingName(false);
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollPad}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarLetter}>
                {(state.profile.name[0] || "D").toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1, gap: 5 }}>
              {editingName ? (
                <View style={styles.editRow}>
                  <TextInput
                    value={nameDraft}
                    onChangeText={setNameDraft}
                    autoFocus
                    onSubmitEditing={commitName}
                    style={styles.nameInput}
                  />
                  <Pressable onPress={commitName} style={styles.saveBtn}>
                    <Text style={styles.saveBtnText}>Save</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() => {
                    setNameDraft(state.profile.name);
                    setEditingName(true);
                  }}
                  style={styles.nameRow}
                >
                  <Text style={styles.nameText}>{state.profile.name}</Text>
                  <Ionicons
                    name="pencil-outline"
                    size={15}
                    color={COLORS.textMuted}
                  />
                </Pressable>
              )}
              <UniversityBadge campus={state.profile.campus} size="md" />
            </View>
          </View>

          {/* Editable University Tag */}
          <Text style={styles.sectionLabel}>YOUR UNIVERSITY TAG</Text>
          <View style={styles.campusRow}>
            {CAMPUS_IDS.map((id) => {
              const meta = CAMPUS_META[id];
              const active = state.profile.campus === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => updateProfile(state.profile.name, id)}
                  style={[
                    styles.campusChip,
                    active && {
                      borderColor: meta.accent,
                      backgroundColor: meta.badgeBg,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.campusChipText,
                      active && { color: meta.accent },
                    ]}
                  >
                    {meta.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* 3 Simple Stats */}
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{stats.games}</Text>
              <Text style={styles.statLabel}>Games</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statValue, { color: COLORS.emerald }]}>
                {stats.wins}
              </Text>
              <Text style={styles.statLabel}>Wins</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{stats.clips}</Text>
              <Text style={styles.statLabel}>Clips</Text>
            </View>
          </View>
        </View>

        {/* Recent Logged Clips */}
        <Text style={styles.sectionLabel}>YOUR LOGGED HANDS</Text>
        {myHands.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              No hands logged under "{state.profile.name}" yet.
            </Text>
          </View>
        ) : (
          myHands.map((hand) => {
            const won = hand.winnerName.toLowerCase() === myNameLower;
            return (
              <Pressable
                key={hand.id}
                onPress={() => setSelectedClip(hand)}
                style={styles.clipRow}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.clipTitle}>
                    {won ? "👑 Won" : "Played"} · {hand.tableTitle}
                  </Text>
                  <Text style={styles.clipSub}>
                    Hand #{hand.handNumber} · {hand.winnerName} (
                    {hand.winnerHandRank})
                  </Text>
                </View>
                <Ionicons
                  name="play-circle-outline"
                  size={24}
                  color={COLORS.emerald}
                />
              </Pressable>
            );
          })
        )}

        {/* Utility Buttons + Sync Status */}
        <View style={styles.utilitySection}>
          <View style={styles.utilityRow}>
            <Pressable onPress={reopenOnboarding} style={styles.utilityBtn}>
              <Ionicons
                name="help-circle-outline"
                size={17}
                color={COLORS.text}
              />
              <Text style={styles.utilityText}>Replay Intro</Text>
            </Pressable>
            <Pressable
              onPress={() => void resetDemoData()}
              style={styles.utilityBtn}
            >
              <Ionicons name="refresh-outline" size={17} color={COLORS.text} />
              <Text style={styles.utilityText}>Reset Demo Data</Text>
            </Pressable>
          </View>

          <View style={styles.syncPill}>
            <View
              style={[
                styles.syncDot,
                {
                  backgroundColor:
                    syncMode === "live" ? COLORS.emerald : COLORS.sky,
                },
              ]}
            />
            <Text style={styles.syncText}>
              {syncMode === "live" ? "Live Sync" : "Local Demo"}
            </Text>
          </View>
        </View>
      </ScrollView>

      <BroadcastClipModal
        visible={Boolean(selectedClip)}
        hand={selectedClip}
        onClose={() => setSelectedClip(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scrollPad: {
    padding: 18,
    paddingBottom: 36,
    gap: 14,
  },
  profileCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 16,
  },
  avatarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1.5,
    borderColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: {
    color: COLORS.emerald,
    fontSize: 26,
    fontWeight: "900",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  nameText: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "900",
  },
  editRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  nameInput: {
    flex: 1,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.emerald,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
  },
  saveBtn: {
    backgroundColor: COLORS.emerald,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  saveBtnText: {
    color: "#042319",
    fontSize: 13,
    fontWeight: "900",
  },
  sectionLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.1,
    marginTop: 4,
  },
  campusRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  campusChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSubtle,
  },
  campusChipText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "800",
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 14,
    alignItems: "center",
    gap: 2,
  },
  statValue: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "900",
  },
  statLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    alignItems: "center",
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  clipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
  },
  clipTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },
  clipSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  utilitySection: {
    marginTop: 10,
    gap: 12,
    alignItems: "center",
  },
  utilityRow: {
    width: "100%",
    flexDirection: "row",
    gap: 10,
  },
  utilityBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 13,
  },
  utilityText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
  },
  syncPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  syncDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  syncText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
});
