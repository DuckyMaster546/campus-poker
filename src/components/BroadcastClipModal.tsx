import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useVideoPlayer, VideoView } from "expo-video";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { formatCard } from "../lib/pokerEvaluator";
import { inferClipMediaType, isPlayableClipUri } from "../lib/videoStorage";
import { useAppState } from "../state/AppStateContext";
import { CAMPUS_META, COLORS, FONT_FAMILY, SPACING, TYPE } from "../theme";
import type { LoggedHand } from "../types";
import { CardBadge } from "./CardBadge";
import { UniversityBadge } from "./UniversityBadge";

function ClipVideoBackdrop({
  uri,
  muted,
  paused,
  onTogglePlay,
}: {
  uri: string;
  muted: boolean;
  paused: boolean;
  onTogglePlay: () => void;
}) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = muted;
    p.play();
  });

  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);

  useEffect(() => {
    if (paused) {
      player.pause();
    } else {
      player.play();
    }
  }, [player, paused]);

  return (
    <Pressable onPress={onTogglePlay} style={StyleSheet.absoluteFill}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
      />
      <View style={styles.videoScrim} pointerEvents="none" />
    </Pressable>
  );
}

export function BroadcastClipModal({
  visible,
  hand,
  onClose,
}: {
  visible: boolean;
  hand: LoggedHand | null;
  onClose: () => void;
}) {
  const { state, attachHandClip, uploadingClip } = useAppState();
  const [screenshotMode, setScreenshotMode] = useState(false);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);

  // Pull latest hand from state so attaching a video updates immediately
  const liveHand = hand
    ? state.hands.find((h) => h.id === hand.id) ?? hand
    : null;

  useEffect(() => {
    if (visible) {
      setScreenshotMode(false);
      setPaused(false);
    }
  }, [visible, liveHand?.id]);

  if (!liveHand) return null;

  const campus = CAMPUS_META[liveHand.campus];
  const hasRealMedia = isPlayableClipUri(liveHand.clipUri);
  const mediaType = liveHand.clipMediaType ?? inferClipMediaType(liveHand.clipUri);
  const isVideo = hasRealMedia && mediaType === "video";
  const isImage = hasRealMedia && mediaType === "image";

  const handleAttachVideo = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["videos", "images"],
        quality: 0.7,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        const asset = result.assets[0];
        await attachHandClip(liveHand.id, asset.uri, asset.mimeType ?? undefined);
      }
    } catch {
      // picker canceled or unavailable
    }
  };

  const handleShare = async () => {
    const boardStr = liveHand.boardCards.map(formatCard).join(" ");
    const playerLines = liveHand.players
      .map(
        (p) =>
          `${p.isWinner ? "Winner: " : ""}${p.name} (${p.university.toUpperCase()}): ${p.cards.map(formatCard).join(" ")} — ${p.handRank}`,
      )
      .join("\n");
    const clipLine =
      liveHand.clipUri && liveHand.clipUri.startsWith("http")
        ? `\nClip: ${liveHand.clipUri}`
        : "";
    await Share.share({
      message: `${liveHand.tableTitle} · Hand #${liveHand.handNumber}\nBoard: ${boardStr}\n${playerLines}\n\n${liveHand.aiSummary}${clipLine}\n#CampusPoker #${campus.name}`,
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
                  Tap to exit Clean HUD Mode
                </Text>
              </Pressable>
            </View>
          )}

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* 9:16 Broadcast Clip Frame (Video/Image + Live Poker HUD Overlay) */}
            <View
              style={[
                styles.broadcastCard,
                hasRealMedia && styles.broadcastCardMedia,
              ]}
            >
              {isVideo && liveHand.clipUri ? (
                <ClipVideoBackdrop
                  uri={liveHand.clipUri}
                  muted={muted}
                  paused={paused}
                  onTogglePlay={() => setPaused((p) => !p)}
                />
              ) : isImage && liveHand.clipUri ? (
                <>
                  <Image
                    source={{ uri: liveHand.clipUri }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                  />
                  <View style={styles.videoScrim} pointerEvents="none" />
                </>
              ) : null}

              {/* Top Broadcast HUD */}
              <View style={styles.hudTop}>
                <View style={styles.broadcastHeader}>
                  <View style={styles.liveTag}>
                    <View
                      style={[
                        styles.liveDot,
                        liveHand.tableMode === "tourney" && {
                          backgroundColor: COLORS.systemIndigo,
                        },
                      ]}
                    />
                    <Text style={styles.liveTagText}>
                      {liveHand.tableMode === "tourney"
                        ? "CAMPUS TOURNEY"
                        : "TABLE CAM"}
                    </Text>
                  </View>

                  <View style={styles.topRightRow}>
                    {isVideo && !screenshotMode ? (
                      <Pressable
                        onPress={() => setMuted((m) => !m)}
                        style={styles.videoControlPill}
                        accessibilityLabel={muted ? "Unmute video" : "Mute video"}
                      >
                        <Ionicons
                          name={muted ? "volume-mute" : "volume-high"}
                          size={14}
                          color="#FFFFFF"
                        />
                      </Pressable>
                    ) : null}
                    {isVideo && !screenshotMode ? (
                      <Pressable
                        onPress={() => setPaused((p) => !p)}
                        style={styles.videoControlPill}
                        accessibilityLabel={paused ? "Play video" : "Pause video"}
                      >
                        <Ionicons
                          name={paused ? "play" : "pause"}
                          size={14}
                          color="#FFFFFF"
                        />
                      </Pressable>
                    ) : null}
                    <UniversityBadge
                      campus={liveHand.campus}
                      size="sm"
                      verified={
                        state.profile.eduVerified &&
                        state.profile.campus === liveHand.campus
                      }
                    />
                  </View>
                </View>

                <View style={styles.tableBanner}>
                  <Text style={styles.tableTitle}>{liveHand.tableTitle}</Text>
                  <Text style={styles.tableMeta}>
                    Hand #{liveHand.handNumber} · {liveHand.location}
                  </Text>
                </View>
              </View>

              {/* Middle Spacer when playing real video so the table action shows */}
              {hasRealMedia ? <View style={styles.videoStageSpacer} /> : null}

              {/* Bottom Poker Broadcast HUD */}
              <View style={styles.hudBottom}>
                {/* Winner Hero */}
                <View
                  style={[
                    styles.winnerBox,
                    hasRealMedia && styles.hudGlassBox,
                  ]}
                >
                  <View style={styles.winnerLabelRow}>
                    <Ionicons
                      name="trophy"
                      size={13}
                      color={COLORS.systemYellow}
                    />
                    <Text style={styles.winnerLabel}>WINNER</Text>
                  </View>
                  <View style={styles.winnerRow}>
                    <Text style={styles.winnerName}>{liveHand.winnerName}</Text>
                    <UniversityBadge
                      campus={liveHand.winnerUniversity}
                      size="xs"
                      verified={
                        state.profile.eduVerified &&
                        liveHand.winnerName.toLowerCase() ===
                          state.profile.name.trim().toLowerCase()
                      }
                    />
                  </View>
                  <Text style={styles.winnerRank}>
                    {liveHand.winnerHandRank}
                  </Text>
                </View>

                {/* Board Cards */}
                <View style={styles.sectionBlock}>
                  <Text style={styles.sectionLabel}>BOARD</Text>
                  <View style={styles.boardRow}>
                    {liveHand.boardCards.map((c, idx) => (
                      <CardBadge
                        key={`${c.rank}-${c.suit}-${idx}`}
                        card={c}
                        size="md"
                      />
                    ))}
                  </View>
                </View>

                {/* Revealed Hole Cards HUD */}
                <View style={styles.sectionBlock}>
                  <Text style={styles.sectionLabel}>REVEALED HOLE CARDS</Text>
                  <View style={styles.playersList}>
                    {liveHand.players.map((p) => (
                      <View
                        key={p.name}
                        style={[
                          styles.playerHudRow,
                          hasRealMedia && styles.hudGlassRow,
                          p.isWinner && styles.playerHudRowWinner,
                        ]}
                      >
                        <View style={styles.playerLeft}>
                          <View style={styles.playerNameLine}>
                            <Text style={styles.playerName}>{p.name}</Text>
                            <UniversityBadge
                              campus={p.university}
                              size="xs"
                              verified={
                                state.profile.eduVerified &&
                                p.name.toLowerCase() ===
                                  state.profile.name.trim().toLowerCase()
                              }
                            />
                          </View>
                          <Text
                            style={[
                              styles.playerRank,
                              p.isWinner && { color: COLORS.systemGreen },
                            ]}
                          >
                            {p.handRank}
                          </Text>
                        </View>
                        <View style={styles.holePair}>
                          {p.cards.map((c, idx) => (
                            <CardBadge
                              key={`${p.name}-${idx}`}
                              card={c}
                              size="sm"
                            />
                          ))}
                        </View>
                      </View>
                    ))}
                  </View>
                </View>

                {/* AI Commentary */}
                <View
                  style={[
                    styles.summaryBox,
                    hasRealMedia && styles.hudGlassBox,
                  ]}
                >
                  <Text style={styles.summaryText}>{liveHand.aiSummary}</Text>
                  {liveHand.actionLog && liveHand.actionLog.length > 0 ? (
                    <View style={styles.clipActionLog}>
                      {liveHand.actionLog.slice(0, 3).map((line, i) => (
                        <View key={`${liveHand.id}-clip-action-${i}`} style={styles.clipActionRow}>
                          <View style={styles.clipActionDot} />
                          <Text style={styles.clipActionText} numberOfLines={1}>
                            {line}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>

                <Text style={styles.watermark}>
                  CAMPUS POKER · {campus.name} · TABLE CAM HUD
                </Text>
              </View>
            </View>

            {!screenshotMode ? (
              <View style={styles.actionsStack}>
                <Pressable
                  onPress={handleAttachVideo}
                  disabled={uploadingClip}
                  style={({ pressed }) => [
                    styles.attachBtn,
                    pressed && { opacity: 0.78 },
                  ]}
                >
                  {uploadingClip ? (
                    <ActivityIndicator size="small" color={COLORS.systemBlue} />
                  ) : (
                    <Ionicons
                      name={hasRealMedia ? "film-outline" : "videocam-outline"}
                      size={18}
                      color={COLORS.systemBlue}
                    />
                  )}
                  <Text style={styles.attachBtnText}>
                    {uploadingClip
                      ? "Uploading Table Video..."
                      : hasRealMedia
                        ? "Replace Table Video"
                        : "Attach Table Video"}
                  </Text>
                </Pressable>

                <View style={styles.actionsRow}>
                  <Pressable
                    onPress={() => setScreenshotMode(true)}
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      pressed && { opacity: 0.75 },
                    ]}
                  >
                    <Ionicons
                      name="expand-outline"
                      size={17}
                      color={COLORS.label}
                    />
                    <Text style={styles.secondaryBtnText}>Clean HUD</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleShare}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <Ionicons
                      name="share-outline"
                      size={17}
                      color="#FFFFFF"
                    />
                    <Text style={styles.primaryBtnText}>Share Clip</Text>
                  </Pressable>
                </View>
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
    backgroundColor: COLORS.sheetBackdrop,
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: SPACING.sheetRadius,
    borderTopRightRadius: SPACING.sheetRadius,
    maxHeight: "94%",
    overflow: "hidden",
  },
  grabberWrap: {
    alignItems: "center",
    paddingTop: 8,
    paddingBottom: 4,
  },
  grabber: {
    width: 36,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: COLORS.grabber,
  },
  navBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    minHeight: SPACING.minTouch,
    borderBottomWidth: SPACING.hairline,
    borderBottomColor: COLORS.separator,
  },
  navSide: {
    width: 70,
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
    paddingBottom: 4,
  },
  exitShotPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  exitShotText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.label,
    fontSize: 13,
    fontWeight: "500",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 14,
  },
  broadcastCard: {
    backgroundColor: COLORS.bg,
    borderRadius: 20,
    borderWidth: SPACING.hairline,
    borderColor: COLORS.separatorOpaque,
    padding: 16,
    gap: 14,
    overflow: "hidden",
  },
  broadcastCardMedia: {
    minHeight: 560,
    justifyContent: "space-between",
  },
  videoScrim: {
    position: "absolute", top: 0, right: 0, bottom: 0, left: 0,
    backgroundColor: "rgba(0, 0, 0, 0.42)",
  },
  hudTop: {
    gap: 8,
    zIndex: 2,
  },
  videoStageSpacer: {
    minHeight: 110,
  },
  hudBottom: {
    gap: 12,
    zIndex: 2,
  },
  broadcastHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topRightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  videoControlPill: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(28, 28, 30, 0.78)",
    alignItems: "center",
    justifyContent: "center",
  },
  liveTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(28, 28, 30, 0.85)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.systemRed,
  },
  liveTagText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.label,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  tableBanner: {
    gap: 2,
  },
  tableTitle: {
    ...TYPE.title3,
  },
  tableMeta: {
    ...TYPE.footnote,
  },
  winnerBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 13,
    gap: 5,
    borderWidth: SPACING.hairline,
    borderColor: "rgba(48, 209, 88, 0.35)",
  },
  hudGlassBox: {
    backgroundColor: "rgba(28, 28, 30, 0.84)",
  },
  hudGlassRow: {
    backgroundColor: "rgba(28, 28, 30, 0.84)",
  },
  winnerLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  winnerLabel: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemYellow,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.7,
  },
  winnerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  winnerName: {
    fontFamily: FONT_FAMILY,
    color: COLORS.label,
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  winnerRank: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemGreen,
    fontSize: 15,
    fontWeight: "600",
  },
  sectionBlock: {
    gap: 7,
  },
  sectionLabel: {
    ...TYPE.sectionHeader,
    marginLeft: 2,
  },
  boardRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
  },
  playersList: {
    gap: 7,
  },
  playerHudRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  playerHudRowWinner: {
    backgroundColor: "rgba(48, 209, 88, 0.2)",
  },
  playerLeft: {
    gap: 3,
    flex: 1,
  },
  playerNameLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  playerName: {
    ...TYPE.headline,
    fontSize: 15,
  },
  playerRank: {
    ...TYPE.caption1,
  },
  holePair: {
    flexDirection: "row",
    gap: 5,
  },
  summaryBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 12,
  },
  summaryText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.label,
    fontSize: 14,
    lineHeight: 20,
  },
  clipActionLog: {
    marginTop: 8,
    gap: 3,
  },
  clipActionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  clipActionDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.systemBlue,
  },
  clipActionText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.labelSecondary,
    fontSize: 12,
    flex: 1,
  },
  watermark: {
    fontFamily: FONT_FAMILY,
    color: COLORS.labelSecondary,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 1.1,
    textAlign: "center",
  },
  actionsStack: {
    gap: 10,
  },
  attachBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.systemBlueTint,
    borderRadius: SPACING.buttonRadius,
    minHeight: 46,
    paddingHorizontal: 14,
  },
  attachBtnText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 15,
    fontWeight: "600",
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: SPACING.buttonRadius,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  secondaryBtnText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.label,
    fontSize: 15,
    fontWeight: "600",
  },
  primaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.systemBlue,
    borderRadius: SPACING.buttonRadius,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  primaryBtnText: {
    fontFamily: FONT_FAMILY,
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
});
