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
import { EduAuthModal } from "../components/EduAuthModal";
import { UniversityBadge } from "../components/UniversityBadge";
import { useAppState } from "../state/AppStateContext";
import {
  CAMPUS_IDS,
  CAMPUS_META,
  COLORS,
  FONT_FAMILY,
  SPACING,
  TYPE,
} from "../theme";
import type { LoggedHand } from "../types";

export function ProfileScreen() {
  const {
    state,
    syncMode,
    isAuthenticated,
    updateProfile,
    signOut,
    reopenOnboarding,
    resetDemoData,
  } = useAppState();

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(state.profile.name);
  const [selectedClip, setSelectedClip] = useState<LoggedHand | null>(null);
  const [eduModalOpen, setEduModalOpen] = useState(false);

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

  const syncLabel =
    syncMode === "live"
      ? isAuthenticated
        ? "Live · Verified"
        : "Live · Guest"
      : "Local Demo";

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollPad}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.largeTitle}>You</Text>

        {/* Identity & Stats Card */}
        <View style={styles.groupedCard}>
          <View style={styles.avatarRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarLetter}>
                {(state.profile.name[0] || "D").toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              {editingName ? (
                <View style={styles.editRow}>
                  <TextInput
                    value={nameDraft}
                    onChangeText={setNameDraft}
                    autoFocus
                    onSubmitEditing={commitName}
                    style={styles.nameInput}
                    returnKeyType="done"
                  />
                  <Pressable
                    onPress={commitName}
                    style={({ pressed }) => [
                      styles.saveBtn,
                      pressed && { opacity: 0.75 },
                    ]}
                  >
                    <Text style={styles.saveBtnText}>Save</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() => {
                    setNameDraft(state.profile.name);
                    setEditingName(true);
                  }}
                  style={({ pressed }) => [
                    styles.nameRow,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Text style={styles.nameText}>{state.profile.name}</Text>
                  <Ionicons
                    name="pencil"
                    size={15}
                    color={COLORS.systemBlue}
                  />
                </Pressable>
              )}
              <View style={styles.badgeLine}>
                <UniversityBadge
                  campus={state.profile.campus}
                  size="sm"
                  verified={Boolean(state.profile.eduVerified)}
                />
                {state.profile.eduVerified && state.profile.email ? (
                  <Text style={styles.emailSub} numberOfLines={1}>
                    {state.profile.email}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>

          <View style={styles.fullDivider} />

          {/* 3-Column Tabular Stats */}
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{stats.games}</Text>
              <Text style={styles.statLabel}>Games</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={[styles.statValue, { color: COLORS.systemGreen }]}>
                {stats.wins}
              </Text>
              <Text style={styles.statLabel}>Wins</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{stats.clips}</Text>
              <Text style={styles.statLabel}>Clips</Text>
            </View>
          </View>
        </View>

        {/* Campus .edu Verification — iOS Inset Grouped List */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeader}>CAMPUS ACCOUNT</Text>
          <View style={styles.groupedCard}>
            <Pressable
              onPress={() => setEduModalOpen(true)}
              style={({ pressed }) => [
                styles.listRow,
                pressed && styles.rowPressed,
              ]}
            >
              <View style={styles.rowLeft}>
                <Ionicons
                  name={
                    state.profile.eduVerified
                      ? "checkmark-circle"
                      : "school-outline"
                  }
                  size={21}
                  color={
                    state.profile.eduVerified
                      ? COLORS.systemGreen
                      : COLORS.systemBlue
                  }
                />
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={styles.rowTitle}>
                    {state.profile.eduVerified
                      ? "Campus Email Verified"
                      : "Verify Campus Email"}
                  </Text>
                  <Text style={styles.clipSub} numberOfLines={1}>
                    {state.profile.eduVerified && state.profile.email
                      ? state.profile.email
                      : "Unlock verified checkmark with your .edu address"}
                  </Text>
                </View>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={COLORS.labelTertiary}
              />
            </Pressable>

            {state.profile.eduVerified ? (
              <>
                <View style={styles.insetDivider} />
                <Pressable
                  onPress={() => void signOut()}
                  style={({ pressed }) => [
                    styles.listRow,
                    pressed && styles.rowPressed,
                  ]}
                >
                  <View style={styles.rowLeft}>
                    <Ionicons
                      name="log-out-outline"
                      size={21}
                      color={COLORS.systemRed}
                    />
                    <Text
                      style={[styles.rowTitle, { color: COLORS.systemRed }]}
                    >
                      Sign Out
                    </Text>
                  </View>
                </Pressable>
              </>
            ) : null}
          </View>
        </View>

        {/* University Tag — iOS Inset Grouped Picker */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeader}>UNIVERSITY TAG</Text>
          <View style={styles.groupedCard}>
            {CAMPUS_IDS.map((id, idx) => {
              const meta = CAMPUS_META[id];
              const active = state.profile.campus === id;
              return (
                <React.Fragment key={id}>
                  {idx > 0 ? <View style={styles.insetDivider} /> : null}
                  <Pressable
                    onPress={() => updateProfile(state.profile.name, id)}
                    style={({ pressed }) => [
                      styles.listRow,
                      pressed && styles.rowPressed,
                    ]}
                  >
                    <View style={styles.rowLeft}>
                      <View
                        style={[
                          styles.campusDot,
                          { backgroundColor: meta.accent },
                        ]}
                      />
                      <Text style={styles.rowTitle}>{meta.name}</Text>
                      <Text style={styles.rowDetail}>{meta.mascot}</Text>
                    </View>
                    {active ? (
                      <Ionicons
                        name="checkmark"
                        size={20}
                        color={COLORS.systemBlue}
                      />
                    ) : null}
                  </Pressable>
                </React.Fragment>
              );
            })}
          </View>
        </View>

        {/* Logged Hands — iOS Inset Grouped List */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeader}>YOUR LOGGED HANDS</Text>
          <View style={styles.groupedCard}>
            {myHands.length === 0 ? (
              <View style={styles.emptyRow}>
                <Text style={styles.emptyText}>
                  No hands logged under "{state.profile.name}" yet.
                </Text>
              </View>
            ) : (
              myHands.map((hand, idx) => {
                const won = hand.winnerName.toLowerCase() === myNameLower;
                return (
                  <React.Fragment key={hand.id}>
                    {idx > 0 ? <View style={styles.insetDivider} /> : null}
                    <Pressable
                      onPress={() => setSelectedClip(hand)}
                      style={({ pressed }) => [
                        styles.clipRow,
                        pressed && styles.rowPressed,
                      ]}
                    >
                      <View
                        style={[
                          styles.clipIconBox,
                          {
                            backgroundColor: won
                              ? COLORS.systemYellowTint
                              : COLORS.surfaceElevated,
                          },
                        ]}
                      >
                        <Ionicons
                          name={won ? "trophy" : "videocam-outline"}
                          size={18}
                          color={
                            won ? COLORS.systemYellow : COLORS.labelSecondary
                          }
                        />
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {won ? "Won" : "Played"} · {hand.tableTitle}
                        </Text>
                        <Text style={styles.clipSub} numberOfLines={1}>
                          Hand #{hand.handNumber} · {hand.winnerName} (
                          {hand.winnerHandRank})
                        </Text>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={18}
                        color={COLORS.labelTertiary}
                      />
                    </Pressable>
                  </React.Fragment>
                );
              })
            )}
          </View>
        </View>

        {/* Settings & Data — iOS Inset Grouped List */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeader}>APP & SYNC</Text>
          <View style={styles.groupedCard}>
            <Pressable
              onPress={reopenOnboarding}
              style={({ pressed }) => [
                styles.listRow,
                pressed && styles.rowPressed,
              ]}
            >
              <View style={styles.rowLeft}>
                <Ionicons
                  name="help-circle-outline"
                  size={21}
                  color={COLORS.systemBlue}
                />
                <Text style={styles.rowTitle}>Replay Intro</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={COLORS.labelTertiary}
              />
            </Pressable>

            <View style={styles.insetDivider} />

            <Pressable
              onPress={() => void resetDemoData()}
              style={({ pressed }) => [
                styles.listRow,
                pressed && styles.rowPressed,
              ]}
            >
              <View style={styles.rowLeft}>
                <Ionicons
                  name="refresh-outline"
                  size={21}
                  color={COLORS.systemRed}
                />
                <Text style={[styles.rowTitle, { color: COLORS.systemRed }]}>
                  Reset Demo Data
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={COLORS.labelTertiary}
              />
            </Pressable>

            <View style={styles.insetDivider} />

            <View style={styles.listRow}>
              <View style={styles.rowLeft}>
                <Ionicons
                  name={
                    syncMode === "live"
                      ? "cloud-done-outline"
                      : "phone-portrait-outline"
                  }
                  size={21}
                  color={
                    syncMode === "live"
                      ? COLORS.systemGreen
                      : COLORS.labelSecondary
                  }
                />
                <Text style={styles.rowTitle}>Sync Status</Text>
              </View>
              <View style={styles.syncRight}>
                <View
                  style={[
                    styles.syncDot,
                    {
                      backgroundColor:
                        syncMode === "live"
                          ? COLORS.systemGreen
                          : COLORS.systemYellow,
                    },
                  ]}
                />
                <Text style={styles.rowDetail}>{syncLabel}</Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      <BroadcastClipModal
        visible={Boolean(selectedClip)}
        hand={selectedClip}
        onClose={() => setSelectedClip(null)}
      />

      <EduAuthModal
        visible={eduModalOpen}
        onClose={() => setEduModalOpen(false)}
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
    paddingHorizontal: SPACING.page,
    paddingTop: 12,
    paddingBottom: 36,
    gap: 24,
  },
  largeTitle: {
    ...TYPE.largeTitle,
  },
  sectionBlock: {
    gap: 7,
  },
  sectionHeader: {
    ...TYPE.sectionHeader,
    marginLeft: 16,
  },
  groupedCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SPACING.cardRadius,
    overflow: "hidden",
  },
  avatarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.systemBlueTint,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 26,
    fontWeight: "700",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  nameText: {
    ...TYPE.title2,
  },
  badgeLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  emailSub: {
    ...TYPE.footnote,
    flex: 1,
  },
  editRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  nameInput: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontFamily: FONT_FAMILY,
    color: COLORS.label,
    fontSize: 16,
  },
  saveBtn: {
    backgroundColor: COLORS.systemBlue,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: {
    fontFamily: FONT_FAMILY,
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  fullDivider: {
    height: SPACING.hairline,
    backgroundColor: COLORS.separator,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
  },
  statBox: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  statDivider: {
    width: SPACING.hairline,
    height: 28,
    backgroundColor: COLORS.separator,
  },
  statValue: {
    fontFamily: FONT_FAMILY,
    color: COLORS.label,
    fontSize: 22,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  statLabel: {
    ...TYPE.caption1,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: SPACING.minTouch,
    gap: 10,
  },
  rowPressed: {
    backgroundColor: COLORS.surfaceElevated,
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  rowTitle: {
    ...TYPE.body,
  },
  rowDetail: {
    ...TYPE.subheadline,
  },
  campusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  insetDivider: {
    height: SPACING.hairline,
    backgroundColor: COLORS.separator,
    marginLeft: 16,
  },
  emptyRow: {
    padding: 18,
    alignItems: "center",
  },
  emptyText: {
    ...TYPE.footnote,
  },
  clipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 58,
  },
  clipIconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  clipSub: {
    ...TYPE.footnote,
    fontVariant: ["tabular-nums"],
  },
  syncRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  syncDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
