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
import { CAMPUS_META, COLORS } from "../theme";
import type { Highlight, HighlightType } from "../types";
import { CardBadge } from "./CardBadge";

interface ReelsHudModalProps {
  visible: boolean;
  highlight: Highlight | null;
  onClose: () => void;
}

const TYPE_META: Record<HighlightType, { label: string; emoji: string; accent: string }> = {
  crazy_hand: { label: "CRAZY HAND", emoji: "🔥", accent: COLORS.emerald },
  bad_beat: { label: "BAD BEAT", emoji: "💀", accent: COLORS.crimson },
  insane_bluff: { label: "INSANE BLUFF", emoji: "🤡", accent: COLORS.violet },
  table_quote: { label: "TABLE QUOTE", emoji: "🎙️", accent: COLORS.sky },
};

export function ReelsHudModal({ visible, highlight, onClose }: ReelsHudModalProps) {
  const [screenshotMode, setScreenshotMode] = useState(false);

  if (!highlight) return null;

  const campus = CAMPUS_META[highlight.campus];
  const meta = TYPE_META[highlight.type];

  const handleShare = async () => {
    const cardsText =
      highlight.cards.length > 0
        ? ` [${highlight.cards.map((c) => `${c.rank}${c.suit[0].toUpperCase()}`).join(" ")}]`
        : "";
    const potText = highlight.potSize ? ` · ${highlight.potSize} chip pot` : "";
    await Share.share({
      message: `${meta.emoji} ${campus.name} POKER · ${meta.label}\n${highlight.playerName}${cardsText}${potText}\n"${highlight.caption}"\n#CampusPoker #${campus.name}Poker`,
    }).catch(() => {});
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {!screenshotMode ? (
          <View style={styles.topControls}>
            <Pressable
              onPress={() => setScreenshotMode(true)}
              style={styles.controlPill}
            >
              <Ionicons name="camera-outline" size={16} color={COLORS.text} />
              <Text style={styles.controlText}>Screenshot Mode</Text>
            </Pressable>
            <View style={styles.topRight}>
              <Pressable onPress={handleShare} style={styles.sharePill}>
                <Ionicons name="share-outline" size={16} color="#052E16" />
                <Text style={styles.shareText}>Share</Text>
              </Pressable>
              <Pressable onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={COLORS.text} />
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable
            onPress={() => setScreenshotMode(false)}
            style={styles.exitScreenshotHint}
          >
            <Text style={styles.exitScreenshotText}>Tap anywhere to exit Screenshot Mode</Text>
          </Pressable>
        )}

        <ScrollView
          contentContainerStyle={styles.scrollCenter}
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            onPress={() => {
              if (screenshotMode) setScreenshotMode(false);
            }}
            style={styles.canvas916}
          >
            {/* Broadcast Top Watermark */}
            <View style={styles.hudTopRow}>
              <View style={[styles.campusBug, { borderColor: campus.accent }]}>
                <View style={[styles.liveDot, { backgroundColor: COLORS.crimson }]} />
                <Text style={[styles.campusBugText, { color: campus.accent }]}>
                  {campus.name.toUpperCase()} POKER
                </Text>
              </View>
              <View style={styles.playChipsTag}>
                <Text style={styles.playChipsTagText}>PLAY CHIPS HUD</Text>
              </View>
            </View>

            {/* Center Transparent-Feel Video Framing Guide */}
            <View style={styles.videoSafeZone}>
              <View style={[styles.typeBanner, { borderColor: meta.accent }]}>
                <Text style={styles.typeBannerEmoji}>{meta.emoji}</Text>
                <Text style={[styles.typeBannerText, { color: meta.accent }]}>
                  {meta.label}
                </Text>
              </View>
              <Text style={styles.frameHint}>
                IG Reels · TikTok · Snap Story 9:16 Overlay
              </Text>
            </View>

            {/* Lower-Third Poker Broadcast Graphic */}
            <View style={styles.broadcastLowerThird}>
              <View style={styles.playerBar}>
                <View style={styles.playerIdentity}>
                  <Text style={styles.playerLabel}>FEATURED PLAYER</Text>
                  <Text style={styles.playerName}>{highlight.playerName}</Text>
                </View>

                {highlight.cards.length > 0 ? (
                  <View style={styles.cardsRow}>
                    {highlight.cards.map((card, idx) => (
                      <CardBadge
                        key={`${card.rank}-${card.suit}-${idx}`}
                        card={card}
                        size="lg"
                      />
                    ))}
                  </View>
                ) : null}
              </View>

              <View style={styles.captionBox}>
                <Text style={styles.captionText}>“{highlight.caption}”</Text>
              </View>

              <View style={styles.footerStrip}>
                {highlight.potSize ? (
                  <View style={styles.potPill}>
                    <Ionicons name="disc" size={14} color={COLORS.gold} />
                    <Text style={styles.potPillText}>
                      POT · {highlight.potSize.toLocaleString()} CHIPS
                    </Text>
                  </View>
                ) : (
                  <View style={styles.potPill}>
                    <Text style={styles.potPillText}>DORM TABLE HIGHLIGHT</Text>
                  </View>
                )}

                <Text style={styles.watermark}>♠ CAMPUS POKER</Text>
              </View>
            </View>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "#04070B",
    paddingTop: 46,
    paddingHorizontal: 14,
    paddingBottom: 20,
  },
  topControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  topRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  controlPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
  },
  controlText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  sharePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.emerald,
  },
  shareText: {
    color: "#052E16",
    fontSize: 12,
    fontWeight: "800",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  exitScreenshotHint: {
    alignSelf: "center",
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  exitScreenshotText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "600",
  },
  scrollCenter: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  canvas916: {
    width: "100%",
    maxWidth: 360,
    aspectRatio: 9 / 16,
    borderRadius: 24,
    backgroundColor: "#0B1914",
    borderWidth: 1.5,
    borderColor: COLORS.emerald,
    padding: 18,
    justifyContent: "space-between",
    overflow: "hidden",
  },
  hudTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  campusBug: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(10, 15, 20, 0.85)",
    borderWidth: 1,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  campusBugText: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.9,
  },
  playChipsTag: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "rgba(15, 23, 42, 0.78)",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  playChipsTagText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  videoSafeZone: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(148, 163, 184, 0.25)",
    backgroundColor: "rgba(10, 15, 20, 0.25)",
  },
  typeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(10, 15, 20, 0.9)",
    borderWidth: 1.5,
  },
  typeBannerEmoji: {
    fontSize: 16,
  },
  typeBannerText: {
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  frameHint: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "600",
  },
  broadcastLowerThird: {
    backgroundColor: "rgba(10, 15, 20, 0.94)",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    padding: 14,
    gap: 12,
  },
  playerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  playerIdentity: {
    flex: 1,
  },
  playerLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  playerName: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "900",
    marginTop: 2,
  },
  cardsRow: {
    flexDirection: "row",
    gap: 6,
  },
  captionBox: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
  },
  captionText: {
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
  },
  footerStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  potPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.45)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  potPillText: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  watermark: {
    color: COLORS.emerald,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.9,
  },
});
