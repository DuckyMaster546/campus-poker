import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { formatCard } from "../lib/pokerEvaluator";
import { CAMPUS_META, COLORS, FONT_FAMILY, SPACING, TYPE } from "../theme";
import type { LoggedHand } from "../types";
import { CardBadge } from "./CardBadge";
import { UniversityBadge } from "./UniversityBadge";

export function BroadcastClipModal({
  visible,
  hand,
  onClose,
}: {
  visible: boolean;
  hand: LoggedHand | null;
  onClose: () => void;
}) {
  const [screenshotMode, setScreenshotMode] = useState(false);

  if (!hand) return null;

  const campus = CAMPUS_META[hand.campus];

  const handleShare = async () => {
    const boardStr = hand.boardCards.map(formatCard).join(" ");
    const playerLines = hand.players
      .map(
        (p) =>
          `${p.isWinner ? "Winner: " : ""}${p.name} (${p.university.toUpperCase()}): ${p.cards.map(formatCard).join(" ")} — ${p.handRank}`,
      )
      .join("\n");
    await Share.share({
      message: `${hand.tableTitle} · Hand #${hand.handNumber}\nBoard: ${boardStr}\n${playerLines}\n\n${hand.aiSummary}\n#CampusPoker #${campus.name}`,
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {!screenshotMode ? (
            <>
              <View style={styles.grabberWrap}>
                <View style={styles.grabber} />
              </View>
              <View style={styles.navBar}>
                <View style={styles.navSide} />
                <Text style={styles.navTitle}>Broadcast Clip</Text>
                <View style={[styles.navSide, { alignItems: "flex-end" }]}>
                  <Pressable onPress={onClose} style={styles.navBtn}>
                    <Text style={styles.navDoneText}>Done</Text>
                  </Pressable>
                </View>
              </View>
            </>
          ) : (
            <View style={styles.exitWrap}>
              <Pressable
                onPress={() => setScreenshotMode(false)}
                style={styles.exitShotPill}
              >
                <Ionicons
                  name="contract-outline"
                  size={15}
                  color={COLORS.label}
                />
                <Text style={styles.exitShotText}>
                  Tap to exit Screenshot Mode
                </Text>
              </Pressable>
            </View>
          )}

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* 9:16 Broadcast Clip Card */}
            <View style={styles.broadcastCard}>
              <View style={styles.broadcastHeader}>
                <View style={styles.liveTag}>
                  <View
                    style={[
                      styles.liveDot,
                      hand.tableMode === "tourney" && {
                        backgroundColor: COLORS.systemIndigo,
                      },
                    ]}
                  />
                  <Text style={styles.liveTagText}>
                    {hand.tableMode === "tourney"
                      ? "CAMPUS TOURNEY"
                      : "TABLE CAM"}
                  </Text>
                </View>
                <UniversityBadge campus={hand.campus} size="sm" />
              </View>

              <View style={styles.tableBanner}>
                <Text style={styles.tableTitle}>{hand.tableTitle}</Text>
                <Text style={styles.tableMeta}>
                  Hand #{hand.handNumber} · {hand.location}
                </Text>
              </View>

              {/* Winner Hero */}
              <View style={styles.winnerBox}>
                <View style={styles.winnerEyebrowRow}>
                  <Ionicons
                    name="trophy"
                    size={13}
                    color={COLORS.systemYellow}
                  />
                  <Text style={styles.winnerEyebrow}>HAND WINNER</Text>
                </View>
                <View style={styles.winnerRow}>
                  <Text style={styles.winnerName}>{hand.winnerName}</Text>
                  <UniversityBadge campus={hand.winnerUniversity} size="sm" />
                </View>
                <Text style={styles.winnerRank}>{hand.winnerHandRank}</Text>
              </View>

              {/* 5-Card Board */}
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionLabel}>BOARD</Text>
                <View style={styles.boardRow}>
                  {hand.boardCards.map((card, i) => (
                    <CardBadge key={i} card={card} size="md" />
                  ))}
                </View>
              </View>

              {/* Revealed Hole Cards */}
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionLabel}>REVEALED HOLE CARDS</Text>
                <View style={styles.playersGroup}>
                  {hand.players.map((p, idx) => (
                    <React.Fragment key={`${p.name}-${idx}`}>
                      {idx > 0 ? <View style={styles.rowDivider} /> : null}
                      <View
                        style={[
                          styles.playerRow,
                          p.isWinner && styles.playerRowWinner,
                        ]}
                      >
                        <View style={{ flex: 1, gap: 2 }}>
                          <View style={styles.playerNameRow}>
                            {p.isWinner ? (
                              <Ionicons
                                name="trophy"
                                size={13}
                                color={COLORS.systemYellow}
                              />
                            ) : null}
                            <Text style={styles.playerName}>{p.name}</Text>
                            <UniversityBadge campus={p.university} size="xs" />
                          </View>
                          <Text
                            style={[
                              styles.playerHandRank,
                              p.isWinner && { color: COLORS.systemGreen },
                            ]}
                          >
                            {p.detail || p.handRank}
                          </Text>
                        </View>
                        <View style={styles.holeCardsRow}>
                          {p.cards.map((c, ci) => (
                            <CardBadge key={ci} card={c} size="sm" />
                          ))}
                        </View>
                      </View>
                    </React.Fragment>
                  ))}
                </View>
              </View>

              {/* AI Commentary */}
              <View style={styles.summaryBox}>
                <Text style={styles.summaryText}>"{hand.aiSummary}"</Text>
              </View>

              <View style={styles.watermarkRow}>
                <Text style={styles.watermark}>CAMPUS POKER · PLAY CHIPS</Text>
                <Text style={styles.watermark}>9:16 REELS READY</Text>
              </View>
            </View>

            {!screenshotMode ? (
              <View style={styles.bottomActions}>
                <Pressable
                  onPress={() => setScreenshotMode(true)}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Ionicons
                    name="expand-outline"
                    size={18}
                    color={COLORS.systemBlue}
                  />
                  <Text style={styles.secondaryText}>Screenshot</Text>
                </Pressable>
                <Pressable
                  onPress={handleShare}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <Ionicons name="share-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryText}>Share Clip</Text>
                </Pressable>
              </View>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  sheet: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  grabberWrap: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 4,
  },
  grabber: {
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.grabber,
  },
  navBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.page,
    minHeight: SPACING.minTouch,
    borderBottomWidth: SPACING.hairline,
    borderBottomColor: COLORS.separator,
  },
  navSide: {
    minWidth: 64,
  },
  navTitle: {
    ...TYPE.headline,
  },
  navBtn: {
    minHeight: SPACING.minTouch,
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  navDoneText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 17,
    fontWeight: "600",
  },
  exitWrap: {
    alignItems: "center",
    paddingTop: 14,
    paddingBottom: 6,
  },
  exitShotPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 14,
    minHeight: 36,
    borderRadius: 999,
  },
  exitShotText: {
    ...TYPE.footnote,
    color: COLORS.label,
    fontWeight: "500",
  },
  scrollContent: {
    padding: SPACING.page,
    paddingBottom: 32,
    gap: 16,
    alignItems: "center",
  },
  broadcastCard: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: SPACING.hairline,
    borderColor: COLORS.separator,
    padding: 18,
    gap: 16,
  },
  broadcastHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  liveTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.systemGreen,
  },
  liveTagText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.label,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  tableBanner: {
    gap: 2,
  },
  tableTitle: {
    ...TYPE.title2,
  },
  tableMeta: {
    ...TYPE.footnote,
  },
  winnerBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: SPACING.cardRadius,
    padding: 14,
    gap: 4,
  },
  winnerEyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  winnerEyebrow: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemYellow,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.6,
  },
  winnerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  winnerName: {
    ...TYPE.title2,
  },
  winnerRank: {
    ...TYPE.headline,
    color: COLORS.systemGreen,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionLabel: {
    ...TYPE.sectionHeader,
    fontSize: 12,
  },
  boardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: SPACING.cardRadius,
    padding: 10,
  },
  playersGroup: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: SPACING.cardRadius,
    overflow: "hidden",
  },
  rowDivider: {
    height: SPACING.hairline,
    backgroundColor: COLORS.separator,
    marginLeft: 12,
  },
  playerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  playerRowWinner: {
    backgroundColor: COLORS.systemGreenTint,
  },
  playerNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  playerName: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: "600",
  },
  playerHandRank: {
    ...TYPE.caption1,
  },
  holeCardsRow: {
    flexDirection: "row",
    gap: 5,
  },
  summaryBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: SPACING.cardRadius,
    padding: 12,
  },
  summaryText: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontStyle: "italic",
  },
  watermarkRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 4,
    borderTopWidth: SPACING.hairline,
    borderTopColor: COLORS.separator,
  },
  watermark: {
    fontFamily: FONT_FAMILY,
    color: COLORS.labelTertiary,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.6,
  },
  bottomActions: {
    width: "100%",
    maxWidth: 400,
    flexDirection: "row",
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    height: SPACING.buttonHeight,
    borderRadius: SPACING.buttonRadius,
    backgroundColor: COLORS.systemBlueTint,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  secondaryText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 16,
    fontWeight: "600",
  },
  primaryBtn: {
    flex: 1,
    height: SPACING.buttonHeight,
    borderRadius: SPACING.buttonRadius,
    backgroundColor: COLORS.systemBlue,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  primaryText: {
    fontFamily: FONT_FAMILY,
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
});
