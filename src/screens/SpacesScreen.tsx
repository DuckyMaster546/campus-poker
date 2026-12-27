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
import { SegmentedControl } from "../components/SegmentedControl";
import { UniversityBadge } from "../components/UniversityBadge";
import { formatJoinCode } from "../lib/supabase";
import { useAppState } from "../state/AppStateContext";
import {
  CAMPUS_IDS,
  CAMPUS_META,
  COLORS,
  FONT_FAMILY,
  SPACING,
  TYPE,
  type CampusId,
} from "../theme";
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
      {/* iOS Large Title + Segmented Control Header */}
      <View style={styles.headerWrap}>
        <Text style={styles.largeTitle}>Spaces</Text>
        <SegmentedControl
          options={[
            { value: "university", label: "University" },
            { value: "public", label: "Public Games" },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {tab === "university" ? (
        <ScrollView
          contentContainerStyle={styles.scrollPad}
          showsVerticalScrollIndicator={false}
        >
          {/* Horizontal Campus Filter Pills */}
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
                  style={({ pressed }) => [
                    styles.filterPill,
                    active && { backgroundColor: meta.badgeBg },
                    pressed && { opacity: 0.75 },
                  ]}
                >
                  <View
                    style={[
                      styles.campusDot,
                      {
                        backgroundColor: active
                          ? meta.accent
                          : COLORS.labelTertiary,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.filterPillText,
                      active && { color: meta.accent, fontWeight: "600" },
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
              <Ionicons
                name="videocam-outline"
                size={28}
                color={COLORS.labelSecondary}
              />
              <Text style={styles.emptyTitle}>No logged hands yet</Text>
              <Text style={styles.emptySub}>
                Host a Table Cam to log the first{" "}
                {CAMPUS_META[selectedCampus].name} reveal.
              </Text>
            </View>
          ) : (
            campusHands.map((hand) => (
              <View key={hand.id} style={styles.handCard}>
                {/* Card Header */}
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
                        hand.tableMode === "tourney" && {
                          color: COLORS.systemIndigo,
                        },
                      ]}
                    >
                      {hand.tableMode === "tourney" ? "TOURNEY" : "GAME"}
                    </Text>
                  </View>
                </View>

                {/* Winner Strip */}
                <View style={styles.winnerStrip}>
                  <View style={styles.winnerLeft}>
                    <Ionicons
                      name="trophy"
                      size={15}
                      color={COLORS.systemYellow}
                    />
                    <Text style={styles.winnerLine} numberOfLines={1}>
                      {hand.winnerName} ·{" "}
                      <Text style={{ color: COLORS.systemGreen }}>
                        {hand.winnerHandRank}
                      </Text>
                    </Text>
                  </View>
                  <UniversityBadge campus={hand.winnerUniversity} size="xs" />
                </View>

                {/* Revealed Hole Cards — Inset List */}
                <View style={styles.revealedGroup}>
                  {hand.players.map((p, i) => (
                    <React.Fragment key={`${p.name}-${i}`}>
                      {i > 0 ? <View style={styles.insetDivider} /> : null}
                      <View style={styles.revealedRow}>
                        <View style={styles.revealedLeft}>
                          <Text
                            style={[
                              styles.revealedName,
                              p.isWinner && { color: COLORS.systemGreen },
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
                    </React.Fragment>
                  ))}
                </View>

                <Text style={styles.handSummary}>{hand.aiSummary}</Text>

                {hand.actionLog && hand.actionLog.length > 0 ? (
                  <View style={styles.actionLogBox}>
                    <View style={styles.actionLogHeader}>
                      <Ionicons name="eye" size={12} color={COLORS.systemBlue} />
                      <Text style={styles.actionLogHeaderText}>
                        AI VISION · PLAY-BY-PLAY{hand.potEstimate ? ` · POT ${hand.potEstimate.toUpperCase()}` : ""}
                      </Text>
                    </View>
                    {hand.actionLog.map((line, i) => (
                      <View key={`${hand.id}-action-${i}`} style={styles.actionLogRow}>
                        <View style={styles.actionLogDot} />
                        <Text style={styles.actionLogText}>{line}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {/* Footer: Vector Reactions + Watch / Share */}
                <View style={styles.handFooter}>
                  <View style={styles.reactRow}>
                    <Pressable
                      onPress={() => toggleHandReaction(hand.id, "fire")}
                      accessibilityLabel="Fire reaction"
                      style={({ pressed }) => [
                        styles.reactBtn,
                        hand.userReactions.fire && styles.reactBtnFireActive,
                        pressed && { opacity: 0.7 },
                      ]}
                    >
                      <Ionicons
                        name={hand.userReactions.fire ? "flame" : "flame-outline"}
                        size={16}
                        color={
                          hand.userReactions.fire
                            ? COLORS.systemOrange
                            : COLORS.labelSecondary
                        }
                      />
                      <Text
                        style={[
                          styles.reactCount,
                          hand.userReactions.fire && {
                            color: COLORS.systemOrange,
                          },
                        ]}
                      >
                        {hand.reactions.fire}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => toggleHandReaction(hand.id, "skull")}
                      accessibilityLabel="Wild beat reaction"
                      style={({ pressed }) => [
                        styles.reactBtn,
                        hand.userReactions.skull && styles.reactBtnSkullActive,
                        pressed && { opacity: 0.7 },
                      ]}
                    >
                      <Ionicons
                        name={
                          hand.userReactions.skull ? "skull" : "skull-outline"
                        }
                        size={16}
                        color={
                          hand.userReactions.skull
                            ? COLORS.systemRed
                            : COLORS.labelSecondary
                        }
                      />
                      <Text
                        style={[
                          styles.reactCount,
                          hand.userReactions.skull && {
                            color: COLORS.systemRed,
                          },
                        ]}
                      >
                        {hand.reactions.skull}
                      </Text>
                    </Pressable>
                  </View>

                  <Pressable
                    onPress={() => setActiveClip(hand)}
                    style={({ pressed }) => [
                      styles.watchBtn,
                      pressed && { opacity: 0.75 },
                    ]}
                  >
                    <Ionicons
                      name="play"
                      size={14}
                      color={COLORS.systemBlue}
                    />
                    <Text style={styles.watchBtnText}>Watch Clip</Text>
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
          {/* Filter Segmented Control: All / Games / Tourneys */}
          <SegmentedControl
            options={[
              { value: "all", label: "All" },
              { value: "game", label: "Games" },
              { value: "tourney", label: "Tourneys" },
            ]}
            value={publicFilter}
            onChange={setPublicFilter}
          />

          {filteredPublicGames.map((game) => {
            const seatsOpen = Math.max(0, game.maxSeats - game.rsvps.length);
            const hasRsvped = game.rsvps.some(
              (r) =>
                r.name.toLowerCase() === state.profile.name.toLowerCase(),
            );
            return (
              <View key={game.id} style={styles.publicCard}>
                <View style={styles.publicTopRow}>
                  <View
                    style={[
                      styles.modeTag,
                      game.mode === "tourney" && styles.modeTagTourney,
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeTagText,
                        game.mode === "tourney" && {
                          color: COLORS.systemIndigo,
                        },
                      ]}
                    >
                      {game.mode === "tourney" ? "TOURNEY" : "GAME"}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.startsText,
                      game.liveJoinCode && { color: COLORS.systemGreen },
                    ]}
                  >
                    {game.startsAt}
                  </Text>
                </View>

                <Text style={styles.handTableTitle}>{game.title}</Text>

                <View style={styles.hostLine}>
                  <Text style={styles.hostMeta}>Hosted by {game.hostName}</Text>
                  <UniversityBadge campus={game.hostUniversity} size="xs" />
                </View>

                <View style={styles.metaLine}>
                  <Ionicons
                    name="location-outline"
                    size={15}
                    color={COLORS.labelSecondary}
                  />
                  <Text style={styles.handMeta}>
                    {game.location} · {seatsOpen} of {game.maxSeats} seats open
                  </Text>
                </View>

                {game.liveJoinCode ? (
                  <Pressable
                    onPress={() => handleJoinPublic(game.liveJoinCode!)}
                    style={({ pressed }) => [
                      styles.joinLiveBtn,
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <Ionicons
                      name="qr-code-outline"
                      size={17}
                      color="#FFFFFF"
                    />
                    <Text style={styles.joinLiveText}>
                      Join Table ({formatJoinCode(game.liveJoinCode)})
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => togglePublicGameRsvp(game.id)}
                    style={({ pressed }) => [
                      styles.rsvpBtn,
                      hasRsvped && styles.rsvpBtnActive,
                      pressed && { opacity: 0.75 },
                    ]}
                  >
                    <Ionicons
                      name={
                        hasRsvped
                          ? "checkmark-circle"
                          : "add-circle-outline"
                      }
                      size={18}
                      color={
                        hasRsvped ? COLORS.systemGreen : COLORS.systemBlue
                      }
                    />
                    <Text
                      style={[
                        styles.rsvpText,
                        hasRsvped && { color: COLORS.systemGreen },
                      ]}
                    >
                      {hasRsvped ? "RSVP'd" : "RSVP for Seat"}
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
  headerWrap: {
    paddingHorizontal: SPACING.page,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 12,
    borderBottomWidth: SPACING.hairline,
    borderBottomColor: COLORS.separator,
  },
  largeTitle: {
    ...TYPE.largeTitle,
  },
  scrollPad: {
    padding: SPACING.page,
    paddingBottom: 32,
    gap: 14,
  },
  pillsRow: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    minHeight: SPACING.minTouch,
    borderRadius: 999,
  },
  campusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  filterPillText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.labelSecondary,
    fontSize: 15,
    fontWeight: "500",
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SPACING.cardRadius,
    padding: 28,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    ...TYPE.headline,
  },
  emptySub: {
    ...TYPE.footnote,
    textAlign: "center",
  },
  handCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SPACING.cardRadius,
    padding: 16,
    gap: 12,
  },
  handHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  handTableTitle: {
    ...TYPE.headline,
  },
  handMeta: {
    ...TYPE.footnote,
    fontVariant: ["tabular-nums"],
  },
  modeTag: {
    backgroundColor: COLORS.systemBlueTint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  modeTagTourney: {
    backgroundColor: COLORS.systemIndigoTint,
  },
  modeTagText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.4,
  },
  winnerStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 8,
  },
  winnerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flex: 1,
  },
  winnerLine: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: "600",
    flex: 1,
  },
  revealedGroup: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 10,
    overflow: "hidden",
  },
  insetDivider: {
    height: SPACING.hairline,
    backgroundColor: COLORS.separator,
    marginLeft: 12,
  },
  revealedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  revealedLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flex: 1,
  },
  revealedName: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: "500",
  },
  revealedCards: {
    flexDirection: "row",
    gap: 4,
  },
  handSummary: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
  },
  actionLogBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 10,
    padding: 10,
    gap: 5,
  },
  actionLogHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 2,
  },
  actionLogHeaderText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  actionLogRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  actionLogDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 6,
    backgroundColor: COLORS.systemBlue,
  },
  actionLogText: {
    ...TYPE.footnote,
    color: COLORS.label,
    flex: 1,
  },
  handFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 6,
    borderTopWidth: SPACING.hairline,
    borderTopColor: COLORS.separator,
  },
  reactRow: {
    flexDirection: "row",
    gap: 8,
  },
  reactBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 12,
    minHeight: SPACING.minTouch,
    borderRadius: 10,
  },
  reactBtnFireActive: {
    backgroundColor: COLORS.systemOrangeTint,
  },
  reactBtnSkullActive: {
    backgroundColor: COLORS.systemRedTint,
  },
  reactCount: {
    fontFamily: FONT_FAMILY,
    color: COLORS.labelSecondary,
    fontSize: 14,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  watchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.systemBlueTint,
    paddingHorizontal: 14,
    minHeight: SPACING.minTouch,
    borderRadius: 10,
  },
  watchBtnText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 14,
    fontWeight: "600",
  },

  // Public Games
  publicCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SPACING.cardRadius,
    padding: 16,
    gap: 10,
  },
  publicTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  startsText: {
    ...TYPE.footnote,
    fontWeight: "600",
  },
  hostLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  hostMeta: {
    ...TYPE.footnote,
    color: COLORS.label,
  },
  metaLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  joinLiveBtn: {
    marginTop: 4,
    height: SPACING.buttonHeight,
    borderRadius: SPACING.buttonRadius,
    backgroundColor: COLORS.systemBlue,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  joinLiveText: {
    fontFamily: FONT_FAMILY,
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  rsvpBtn: {
    marginTop: 4,
    height: SPACING.buttonHeight,
    borderRadius: SPACING.buttonRadius,
    backgroundColor: COLORS.systemBlueTint,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  rsvpBtnActive: {
    backgroundColor: COLORS.systemGreenTint,
  },
  rsvpText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 16,
    fontWeight: "600",
  },
});
