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
import { CAMPUS_META, COLORS } from "../theme";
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
          `${p.isWinner ? "👑 " : ""}${p.name} (${p.university.toUpperCase()}): ${p.cards.map(formatCard).join(" ")} — ${p.handRank}`,
      )
      .join("\n");
    await Share.share({
      message: `🎬 ${hand.tableTitle} · Hand #${hand.handNumber}\nBoard: ${boardStr}\n${playerLines}\n\n${hand.aiSummary}\n#CampusPoker #${campus.name}`,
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
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {!screenshotMode ? (
            <View style={styles.topControls}>
              <Text style={styles.modalHeading}>Broadcast Clip</Text>
              <Pressable onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={COLORS.text} />
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => setScreenshotMode(false)}
              style={styles.exitShotPill}
            >
              <Text style={styles.exitShotText}>Tap to exit Screenshot Mode</Text>
            </Pressable>
          )}

          {/* 9:16 Hustler Casino Live-style Broadcast Card */}
          <View style={styles.broadcastCard}>
            <View style={styles.broadcastHeader}>
              <View style={styles.liveTag}>
                <View style={styles.liveDot} />
                <Text style={styles.liveTagText}>
                  {hand.tableMode === "tourney" ? "CAMPUS TOURNEY" : "TABLE CAM"}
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
              <Text style={styles.winnerEyebrow}>HAND WINNER</Text>
              <View style={styles.winnerRow}>
                <Text style={styles.winnerName}>👑 {hand.winnerName}</Text>
                <UniversityBadge campus={hand.winnerUniversity} size="sm" />
              </View>
              <Text style={styles.winnerRank}>{hand.winnerHandRank}</Text>
            </View>

            {/* 5-Card Board */}
            <View style={styles.boardSection}>
              <Text style={styles.sectionLabel}>BOARD</Text>
              <View style={styles.boardRow}>
                {hand.boardCards.map((card, i) => (
                  <CardBadge key={i} card={card} size="md" />
                ))}
              </View>
            </View>

            {/* Revealed Hole Cards Overlay */}
            <View style={styles.playersSection}>
              <Text style={styles.sectionLabel}>REVEALED HOLE CARDS</Text>
              {hand.players.map((p, idx) => (
                <View
                  key={`${p.name}-${idx}`}
                  style={[styles.playerRow, p.isWinner && styles.playerRowWinner]}
                >
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={styles.playerNameRow}>
                      <Text style={styles.playerName}>
                        {p.isWinner ? "👑 " : ""}
                        {p.name}
                      </Text>
                      <UniversityBadge campus={p.university} size="xs" />
                    </View>
                    <Text
                      style={[
                        styles.playerHandRank,
                        p.isWinner && { color: COLORS.emerald },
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
              ))}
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
                style={styles.secondaryBtn}
              >
                <Ionicons name="camera-outline" size={18} color={COLORS.text} />
                <Text style={styles.secondaryText}>Screenshot Mode</Text>
              </Pressable>
              <Pressable onPress={handleShare} style={styles.primaryBtn}>
                <Ionicons name="share-social-outline" size={18} color="#042319" />
                <Text style={styles.primaryText}>Share Clip</Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "#05080C",
  },
  scrollContent: {
    padding: 18,
    paddingTop: 48,
    paddingBottom: 36,
    alignItems: "center",
    gap: 14,
  },
  topControls: {
    width: "100%",
    maxWidth: 400,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalHeading: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "900",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  exitShotPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceElevated,
  },
  exitShotText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  broadcastCard: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: "#0B161E",
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: COLORS.borderBright,
    padding: 20,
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
    backgroundColor: COLORS.crimsonSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.crimson,
  },
  liveTagText: {
    color: "#FCA5A5",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  tableBanner: {
    gap: 2,
  },
  tableTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "900",
  },
  tableMeta: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  winnerBox: {
    backgroundColor: COLORS.felt,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.emerald,
    padding: 14,
    gap: 4,
  },
  winnerEyebrow: {
    color: COLORS.emerald,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  winnerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  winnerName: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "900",
  },
  winnerRank: {
    color: "#A7F3D0",
    fontSize: 14,
    fontWeight: "800",
  },
  boardSection: {
    gap: 8,
  },
  sectionLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  boardRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  playersSection: {
    gap: 8,
  },
  playerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 11,
    gap: 8,
  },
  playerRowWinner: {
    borderColor: COLORS.emerald,
    backgroundColor: "rgba(16, 185, 129, 0.1)",
  },
  playerNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  playerName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
  playerHandRank: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  holeCardsRow: {
    flexDirection: "row",
    gap: 5,
  },
  summaryBox: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  summaryText: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 19,
    fontStyle: "italic",
  },
  watermarkRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 4,
  },
  watermark: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  bottomActions: {
    width: "100%",
    maxWidth: 400,
    flexDirection: "row",
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
  },
  secondaryText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
  primaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: COLORS.emerald,
  },
  primaryText: {
    color: "#042319",
    fontSize: 14,
    fontWeight: "900",
  },
});
