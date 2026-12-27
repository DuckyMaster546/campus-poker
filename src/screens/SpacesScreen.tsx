import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BroadcastClipModal } from "../components/BroadcastClipModal";
import { CardBadge } from "../components/CardBadge";
import { UniversityBadge } from "../components/UniversityBadge";
import { formatJoinCode } from "../lib/supabase";
import { useAppState } from "../state/AppStateContext";
import { CAMPUS_IDS, CAMPUS_META, COLORS, type CampusId } from "../theme";
import type { LoggedHand } from "../types";

export function SpacesScreen({
  onJumpToPlay,
}: {
  onJumpToPlay: () => void;
}) {
  const {
    state,
    joinTableByCode,
    toggleHandReaction,
    togglePublicGameRsvp,
  } = useAppState();

  const [tab, setTab] = useState<"university" | "public">("university");
  const [selectedCampus, setSelectedCampus] = useState<CampusId>(
    state.profile.campus,
  );
  const [publicFilter, setPublicFilter] = useState<"all" | "game" | "tourney">(
    "all",
  );
  const [activeClip, setActiveClip] = useState<LoggedHand | null>(null);

  const campusHands = useMemo(
    () => state.hands.filter((h) => h.campus === selectedCampus),
    [state.hands, selectedCampus],
  );

  const filteredPublicGames = useMemo(() => {
    if (publicFilter === "all") return state.publicGames;
    return state.publicGames.filter((g) => g.mode === publicFilter);
  }, [state.publicGames, publicFilter]);

  const handleJoinPublic = (joinCode: string) => {
    const res = joinTableByCode(joinCode);
    if (res.ok) {
      onJumpToPlay();
    }
  };

  return (
    <View style={styles.screen}>
      {/* Clean 2-Pill Segmented Switcher */}
      <View style={styles.topSwitchWrap}>
        <View style={styles.segmentTrack}>
          <Pressable
            onPress={() => setTab("university")}
            style={[
              styles.segmentPill,
              tab === "university" && styles.segmentPillActive,
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                tab === "university" && styles.segmentTextActive,
              ]}
            >
              University
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab("public")}
            style={[
              styles.segmentPill,
              tab === "public" && styles.segmentPillActive,
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                tab === "public" && styles.segmentTextActive,
              ]}
            >
              Public Games
            </Text>
          </Pressable>
        </View>
      </View>

      {tab === "university" ? (
        <ScrollView
          contentContainerStyle={styles.scrollPad}
          showsVerticalScrollIndicator={false}
        >
          {/* Horizontal Campus Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillsRow}
          >
            {CAMPUS_IDS.map((id) => {
              const meta = CAMPUS_META[id];
              const active = selectedCampus === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => setSelectedCampus(id)}
                  style={[
                    styles.campusPill,
                    active && {
                      borderColor: meta.accent,
                      backgroundColor: meta.badgeBg,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.campusPillText,
                      active && { color: meta.accent },
                    ]}
                  >
                    {meta.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {campusHands.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No logged hands yet</Text>
              <Text style={styles.emptySub}>
                Host a Table Cam to log the first{" "}
                {CAMPUS_META[selectedCampus].name} reveal!
              </Text>
            </View>
          ) : (
            campusHands.map((hand) => (
              <View key={hand.id} style={styles.handCard}>
                <View style={styles.handHeader}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.handTableTitle}>{hand.tableTitle}</Text>
                    <Text style={styles.handMeta}>
                      Hand #{hand.handNumber} · {hand.location}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.modeTag,
                      hand.tableMode === "tourney" && styles.modeTagTourney,
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeTagText,
                        hand.tableMode === "tourney" && { color: COLORS.gold },
                      ]}
                    >
                      {hand.tableMode === "tourney" ? "TOURNEY" : "GAME"}
                    </Text>
                  </View>
                </View>

                {/* Winner Strip */}
                <View style={styles.winnerStrip}>
                  <Text style={styles.winnerLine}>
                    👑 {hand.winnerName} won ·{" "}
                    <Text style={{ color: COLORS.emerald }}>
                      {hand.winnerHandRank}
                    </Text>
                  </Text>
                  <UniversityBadge campus={hand.winnerUniversity} size="xs" />
                </View>

                {/* Revealed Hole Cards */}
                <View style={styles.revealedPlayers}>
                  {hand.players.map((p, i) => (
                    <View key={`${p.name}-${i}`} style={styles.revealedRow}>
                      <View style={styles.revealedLeft}>
                        <Text
                          style={[
                            styles.revealedName,
                            p.isWinner && { color: COLORS.emerald },
                          ]}
                        >
                          {p.name}
                        </Text>
                        <UniversityBadge campus={p.university} size="xs" />
                      </View>
                      <View style={styles.revealedCards}>
                        {p.cards.map((c, ci) => (
                          <CardBadge key={ci} card={c} size="sm" />
                        ))}
                      </View>
                    </View>
                  ))}
                </View>

                <Text style={styles.handSummary}>{hand.aiSummary}</Text>

                {/* Reactions + Watch Clip */}
                <View style={styles.handFooter}>
                  <View style={styles.reactRow}>
                    <Pressable
                      onPress={() => toggleHandReaction(hand.id, "fire")}
                      style={[
                        styles.reactBtn,
                        hand.userReactions.fire && styles.reactBtnActive,
                      ]}
                    >
                      <Text style={styles.reactText}>
                        🔥 {hand.reactions.fire}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => toggleHandReaction(hand.id, "skull")}
                      style={[
                        styles.reactBtn,
                        hand.userReactions.skull && styles.reactBtnActive,
                      ]}
                    >
                      <Text style={styles.reactText}>
                        💀 {hand.reactions.skull}
                      </Text>
                    </Pressable>
                  </View>

                  <Pressable
                    onPress={() => setActiveClip(hand)}
                    style={styles.watchBtn}
                  >
                    <Ionicons
                      name="play-outline"
                      size={15}
                      color={COLORS.emerald}
                    />
                    <Text style={styles.watchBtnText}>Watch / Share</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollPad}
          showsVerticalScrollIndicator={false}
        >
          {/* Filter Pills: All / Games / Tourneys */}
          <View style={styles.pillsRow}>
            {(
              [
                { id: "all", label: "All" },
                { id: "game", label: "Games" },
                { id: "tourney", label: "Tourneys" },
              ] as const
            ).map((f) => {
              const active = publicFilter === f.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => setPublicFilter(f.id)}
                  style={[
                    styles.campusPill,
                    active && styles.filterPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.campusPillText,
                      active && { color: COLORS.emerald },
                    ]}
                  >
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {filteredPublicGames.map((game) => {
            const seatsOpen = Math.max(0, game.maxSeats - game.rsvps.length);
            const hasRsvped = game.rsvps.some(
              (r) =>
                r.name.toLowerCase() === state.profile.name.toLowerCase(),
            );
            return (
              <View key={game.id} style={styles.publicCard}>
                <View style={styles.handHeader}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={styles.publicBadgeRow}>
                      <View
                        style={[
                          styles.modeTag,
                          game.mode === "tourney" && styles.modeTagTourney,
                        ]}
                      >
                        <Text
                          style={[
                            styles.modeTagText,
                            game.mode === "tourney" && { color: COLORS.gold },
                          ]}
                        >
                          {game.mode === "tourney" ? "TOURNEY" : "GAME"}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.startsText,
                          game.liveJoinCode && { color: COLORS.emerald },
                        ]}
                      >
                        {game.startsAt}
                      </Text>
                    </View>
                    <Text style={styles.handTableTitle}>{game.title}</Text>
                  </View>
                </View>

                <View style={styles.hostLine}>
                  <Text style={styles.hostMeta}>Hosted by {game.hostName}</Text>
                  <UniversityBadge campus={game.hostUniversity} size="xs" />
                </View>

                <Text style={styles.handMeta}>
                  📍 {game.location} · {seatsOpen} of {game.maxSeats} seats open
                </Text>

                {game.liveJoinCode ? (
                  <Pressable
                    onPress={() => handleJoinPublic(game.liveJoinCode!)}
                    style={styles.joinLiveBtn}
                  >
                    <Ionicons name="qr-code" size={16} color="#042319" />
                    <Text style={styles.joinLiveText}>
                      Join Table ({formatJoinCode(game.liveJoinCode)})
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => togglePublicGameRsvp(game.id)}
                    style={[
                      styles.rsvpBtn,
                      hasRsvped && styles.rsvpBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.rsvpText,
                        hasRsvped && { color: COLORS.emerald },
                      ]}
                    >
                      {hasRsvped ? "✓ RSVP'd" : "RSVP for Seat"}
                    </Text>
                  </Pressable>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}

      <BroadcastClipModal
        visible={Boolean(activeClip)}
        hand={activeClip}
        onClose={() => setActiveClip(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  topSwitchWrap: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 10,
  },
  segmentTrack: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
  },
  segmentPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  segmentPillActive: {
    backgroundColor: COLORS.emerald,
  },
  segmentText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "800",
  },
  segmentTextActive: {
    color: "#042319",
    fontWeight: "900",
  },
  scrollPad: {
    paddingHorizontal: 18,
    paddingBottom: 32,
    gap: 14,
  },
  pillsRow: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 4,
  },
  campusPill: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  filterPillActive: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.emeraldSoft,
  },
  campusPillText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "800",
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 28,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
  },
  emptySub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: "center",
  },
  handCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 12,
  },
  handHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  handTableTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "900",
  },
  handMeta: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  modeTag: {
    backgroundColor: COLORS.emeraldSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  modeTagTourney: {
    backgroundColor: COLORS.goldSoft,
  },
  modeTagText: {
    color: COLORS.emerald,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  winnerStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.felt,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  winnerLine: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
  revealedPlayers: {
    gap: 7,
  },
  revealedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  revealedLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  revealedName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
  },
  revealedCards: {
    flexDirection: "row",
    gap: 5,
  },
  handSummary: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  handFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 2,
  },
  reactRow: {
    flexDirection: "row",
    gap: 8,
  },
  reactBtn: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  reactBtnActive: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.emeraldSoft,
  },
  reactText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  watchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: COLORS.emeraldSoft,
  },
  watchBtnText: {
    color: COLORS.emerald,
    fontSize: 13,
    fontWeight: "800",
  },
  publicCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    gap: 10,
  },
  publicBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  startsText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "800",
  },
  hostLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  hostMeta: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  joinLiveBtn: {
    marginTop: 4,
    backgroundColor: COLORS.emerald,
    borderRadius: 14,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  joinLiveText: {
    color: "#042319",
    fontSize: 14,
    fontWeight: "900",
  },
  rsvpBtn: {
    marginTop: 4,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
  },
  rsvpBtnActive: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.emeraldSoft,
  },
  rsvpText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
});
