import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  computeSessionAwards,
  formatRecapText,
  HIGHLIGHT_TYPE_LABEL,
} from "../lib/awards";
import { computeGreedySettlement, formatUnits } from "../lib/settlement";
import { CAMPUS_META, COLORS } from "../theme";
import type { Highlight, PokerSession } from "../types";
import { CardBadge } from "./CardBadge";
import { copyText, shareTextNative } from "./UIPrimitives";

export function RecapCardModal({
  visible,
  session,
  highlights,
  onClose,
}: {
  visible: boolean;
  session: PokerSession;
  highlights: Highlight[];
  onClose: () => void;
}) {
  const [screenshotMode, setScreenshotMode] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const summary = useMemo(
    () => computeGreedySettlement(session.players),
    [session.players],
  );
  const awards = useMemo(
    () => computeSessionAwards(session, highlights),
    [session, highlights],
  );
  const campus = CAMPUS_META[session.campus];
  const dateLabel = useMemo(() => {
    try {
      return new Date(session.createdAt).toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      });
    } catch {
      return "Tonight";
    }
  }, [session.createdAt]);

  const recapText = useMemo(
    () => formatRecapText(session, highlights),
    [session, highlights],
  );

  const handleShare = async () => {
    const res = await shareTextNative(`${session.title} Recap`, recapText);
    setFeedback(
      res === "shared"
        ? "Opened share sheet!"
        : "Recap copied — ready to paste into Snap / IG / iMessage!",
    );
    setTimeout(() => setFeedback(null), 2600);
  };

  const handleCopy = async () => {
    await copyText(recapText);
    setFeedback("Recap text copied to clipboard!");
    setTimeout(() => setFeedback(null), 2200);
  };

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        {!screenshotMode ? (
          <View style={styles.topBar}>
            <Pressable onPress={onClose} style={styles.topBtn}>
              <Ionicons name="close" size={20} color={COLORS.text} />
              <Text style={styles.topBtnText}>Close</Text>
            </Pressable>
            <Pressable
              onPress={() => setScreenshotMode(true)}
              style={[styles.topBtn, styles.storyBtn]}
            >
              <Ionicons name="camera-outline" size={18} color={COLORS.gold} />
              <Text style={[styles.topBtnText, { color: COLORS.gold }]}>
                Screenshot Mode
              </Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={() => setScreenshotMode(false)}
            style={styles.exitScreenshotHint}
          >
            <Text style={styles.exitScreenshotText}>
              Tap anywhere here to exit 9:16 Story Mode
            </Text>
          </Pressable>
        )}

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* 9:16 Story Recap Card */}
          <Pressable
            onPress={() => screenshotMode && setScreenshotMode(false)}
            style={styles.storyCard}
          >
            <View style={styles.storyTopRow}>
              <View style={[styles.campusPill, { backgroundColor: campus.badgeBg, borderColor: campus.accent }]}>
                <Text style={[styles.campusPillText, { color: campus.accent }]}>
                  ♠ {campus.name}
                </Text>
              </View>
              <Text style={styles.storyDate}>{dateLabel}</Text>
            </View>

            <View style={styles.heroBlock}>
              <Text style={styles.kicker}>POKER NIGHT WRAPPED</Text>
              <Text style={styles.storyTitle}>{session.title}</Text>
              <Text style={styles.storyMeta}>
                {session.location} · {session.players.length} players ·{" "}
                {formatUnits(summary.totalBuyIns, session.mode)} in play
              </Text>
            </View>

            {/* Auto-computed awards */}
            <View style={styles.awardsRow}>
              <View style={[styles.awardBox, styles.heaterBox]}>
                <Text style={styles.awardEmoji}>🔥</Text>
                <Text style={styles.awardLabel}>BIGGEST HEATER</Text>
                <Text style={styles.awardName} numberOfLines={1}>
                  {awards.biggestHeater?.playerName ?? "Dead Even"}
                </Text>
                <Text style={[styles.awardStat, { color: COLORS.emerald }]}>
                  {awards.biggestHeater?.label ?? "0"}
                </Text>
              </View>

              <View style={[styles.awardBox, styles.atmBox]}>
                <Text style={styles.awardEmoji}>🏧</Text>
                <Text style={styles.awardLabel}>ATM AWARD</Text>
                <Text style={styles.awardName} numberOfLines={1}>
                  {awards.atmAward?.playerName ?? "—"}
                </Text>
                <Text style={[styles.awardStat, { color: COLORS.gold }]}>
                  {awards.atmAward?.label ?? "1 buy-in"}
                </Text>
              </View>
            </View>

            {/* Top Highlight */}
            {awards.topHighlight ? (
              <View style={styles.highlightBox}>
                <View style={styles.highlightHeader}>
                  <Text style={styles.highlightKicker}>
                    🎬 TOP MOMENT ·{" "}
                    {HIGHLIGHT_TYPE_LABEL[awards.topHighlight.type].toUpperCase()}
                  </Text>
                  {awards.topHighlight.cards.length > 0 ? (
                    <View style={styles.cardsRow}>
                      {awards.topHighlight.cards.map((c, idx) => (
                        <CardBadge key={idx} card={c} size="sm" />
                      ))}
                    </View>
                  ) : null}
                </View>
                <Text style={styles.highlightCaption}>
                  {awards.topHighlight.playerName}: {awards.topHighlight.caption}
                </Text>
              </View>
            ) : null}

            {/* Top Standings */}
            <View style={styles.standingsBox}>
              <Text style={styles.standingsKicker}>TABLE STANDINGS</Text>
              {summary.playerResults.slice(0, 5).map((p, idx) => (
                <View key={p.playerId} style={styles.standingRow}>
                  <Text style={styles.standingRank}>#{idx + 1}</Text>
                  <Text style={styles.standingName} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text
                    style={[
                      styles.standingNet,
                      {
                        color:
                          p.net > 0
                            ? COLORS.emerald
                            : p.net < 0
                              ? COLORS.crimson
                              : COLORS.textSecondary,
                      },
                    ]}
                  >
                    {formatUnits(p.net, session.mode, true)}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.storyFooter}>
              <Text style={styles.brandMark}>♠ CAMPUS POKER</Text>
              <Text style={styles.playChipsTag}>PLAY CHIPS · FOR FUN</Text>
            </View>
          </Pressable>
        </ScrollView>

        {!screenshotMode ? (
          <View style={styles.bottomActions}>
            {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}
            <View style={styles.actionRow}>
              <Pressable onPress={handleCopy} style={styles.secondaryBtn}>
                <Ionicons name="copy-outline" size={18} color={COLORS.text} />
                <Text style={styles.secondaryBtnText}>Copy Text</Text>
              </Pressable>
              <Pressable onPress={handleShare} style={styles.primaryBtn}>
                <Ionicons name="share-outline" size={18} color="#052E16" />
                <Text style={styles.primaryBtnText}>Share to Snap / IG</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#05080C",
    paddingTop: 48,
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  topBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  storyBtn: {
    borderColor: COLORS.gold,
    backgroundColor: COLORS.goldSoft,
  },
  topBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  exitScreenshotHint: {
    alignItems: "center",
    paddingVertical: 6,
    marginBottom: 8,
  },
  exitScreenshotText: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  scrollContent: {
    alignItems: "center",
    paddingBottom: 20,
  },
  storyCard: {
    width: "100%",
    maxWidth: 370,
    aspectRatio: 9 / 16,
    minHeight: 590,
    borderRadius: 26,
    backgroundColor: "#0C1E19",
    borderWidth: 1.5,
    borderColor: "#1D4D3F",
    padding: 20,
    justifyContent: "space-between",
  },
  storyTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  campusPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  campusPillText: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  storyDate: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  heroBlock: {
    marginTop: 8,
  },
  kicker: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  storyTitle: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: "900",
    marginTop: 4,
  },
  storyMeta: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },
  awardsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  awardBox: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
  },
  heaterBox: {
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderColor: "rgba(16, 185, 129, 0.35)",
  },
  atmBox: {
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderColor: "rgba(245, 158, 11, 0.35)",
  },
  awardEmoji: {
    fontSize: 18,
  },
  awardLabel: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginTop: 4,
  },
  awardName: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    marginTop: 2,
  },
  awardStat: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 2,
  },
  highlightBox: {
    marginTop: 10,
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    padding: 12,
    gap: 6,
  },
  highlightHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  highlightKicker: {
    color: COLORS.sky,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
    flex: 1,
  },
  cardsRow: {
    flexDirection: "row",
    gap: 4,
  },
  highlightCaption: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 17,
  },
  standingsBox: {
    marginTop: 10,
    backgroundColor: "rgba(10, 15, 20, 0.65)",
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  standingsKicker: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 2,
  },
  standingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  standingRank: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "700",
    width: 22,
  },
  standingName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
  },
  standingNet: {
    fontSize: 13,
    fontWeight: "800",
  },
  storyFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
  },
  brandMark: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  playChipsTag: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  bottomActions: {
    gap: 8,
    paddingTop: 8,
  },
  feedbackText: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
  },
  primaryBtn: {
    flex: 1.4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.emerald,
  },
  primaryBtnText: {
    color: "#052E16",
    fontSize: 14,
    fontWeight: "800",
  },
});
