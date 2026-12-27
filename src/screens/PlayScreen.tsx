import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { BroadcastClipModal } from "../components/BroadcastClipModal";
import { CardPicker, HiddenCardBack } from "../components/CardBadge";
import { QrCodeModal } from "../components/QrCodeModal";
import { SegmentedControl } from "../components/SegmentedControl";
import { UniversityBadge } from "../components/UniversityBadge";
import { formatCard } from "../lib/pokerEvaluator";
import {
  formatJoinCode,
  invokeAnalyzeHandEdge,
  isSupabaseConfigured,
} from "../lib/supabase";
import { extractVideoFrames } from "../lib/videoFrames";
import { isPlayableClipUri, uploadTableClip } from "../lib/videoStorage";
import {
  normalizeVisionResponse,
  visionBadgeLabel,
  type VisionAnalysis,
} from "../lib/visionParser";
import { DEFAULT_BLIND_LEVELS, formatClock } from "../lib/tournament";
import { useAppState } from "../state/AppStateContext";
import { COLORS, FONT_FAMILY, SPACING, TYPE } from "../theme";
import type {
  LoggedHand,
  PlayingCard,
  TableMode,
  TableVisibility,
} from "../types";

function VisionSummaryCard({
  vision,
  liveConfigured,
}: {
  vision: VisionAnalysis;
  liveConfigured: boolean;
}) {
  const label = visionBadgeLabel(vision, liveConfigured);
  const tone = vision.visionUsed
    ? vision.confidence === "high"
      ? COLORS.systemGreen
      : vision.confidence === "medium"
        ? COLORS.systemBlue
        : COLORS.systemOrange
    : COLORS.labelSecondary;
  const tint = vision.visionUsed
    ? vision.confidence === "high"
      ? COLORS.systemGreenTint
      : vision.confidence === "medium"
        ? COLORS.systemBlueTint
        : COLORS.systemOrangeTint
    : COLORS.fillTertiary;
  return (
    <View style={styles.visionCard}>
      <View style={[styles.visionPill, { backgroundColor: tint }]}>
        <Ionicons
          name={vision.visionUsed ? "eye" : "eye-off-outline"}
          size={13}
          color={tone}
        />
        <Text style={[styles.visionPillText, { color: tone }]}>{label}</Text>
      </View>
      {vision.visionUsed ? (
        <Text style={styles.visionDetailText}>
          {vision.boardCards.length > 0
            ? `Detected board: ${vision.boardCards.map(formatCard).join("  ")}`
            : "No board cards clearly visible — tap cards below to enter them."}
          {vision.potEstimate ? ` · Pot ${vision.potEstimate}` : ""}
        </Text>
      ) : null}
      {vision.visionNotes ? (
        <Text style={styles.visionDetailText}>{vision.visionNotes}</Text>
      ) : null}
      {vision.actionLog.length > 0 ? (
        <View style={{ gap: 4 }}>
          {vision.actionLog.map((line, i) => (
            <View key={`${line}-${i}`} style={styles.actionLogRow}>
              <View style={styles.actionLogDot} />
              <Text style={styles.actionLogText}>{line}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {vision.foldedPlayers.length > 0 ? (
        <Text style={styles.visionDetailText}>
          Folded: {vision.foldedPlayers.join(", ")}
        </Text>
      ) : null}
      {vision.visionUsed && vision.boardCards.length > 0 ? (
        <Text style={styles.visionHintText}>
          Tap a board card below to remove it, then pick the correct one.
        </Text>
      ) : null}
    </View>
  );
}

export function PlayScreen() {
  const {
    state,
    activeTable,
    activeSeat,
    hostTable,
    openExistingTableAsHost,
    joinTableByCode,
    leaveActiveTable,
    lockMyHoleCards,
    addDemoFriendToTable,
    setActiveTableClip,
    revealHandAndLog,
    reopenOnboarding,
  } = useAppState();

  // Landing sub-modes
  const [setupOpen, setSetupOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);

  // Host setup fields
  const [hostTitle, setHostTitle] = useState("Friday Dorm Table");
  const [hostMode, setHostMode] = useState<TableMode>("game");
  const [hostVisibility, setHostVisibility] = useState<TableVisibility>("public");
  const [hostLocation, setHostLocation] = useState("De Neve Lounge");

  // Join by code fields
  const [codeInput, setCodeInput] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);

  // Table Cam (Host) state
  const [qrVisible, setQrVisible] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Tourney compact blind clock
  const [blindIdx, setBlindIdx] = useState(0);
  const [blindSecLeft, setBlindSecLeft] = useState(
    DEFAULT_BLIND_LEVELS[0].durationMinutes * 60,
  );
  const [blindRunning, setBlindRunning] = useState(true);

  // Reveal hand modal
  const [revealOpen, setRevealOpen] = useState(false);
  const [boardCards, setBoardCards] = useState<PlayingCard[]>([]);
  const [handNote, setHandNote] = useState("");
  const [revealing, setRevealing] = useState(false);
  const [revealedClip, setRevealedClip] = useState<LoggedHand | null>(null);

  // Player seat private cards
  const [draftCards, setDraftCards] = useState<PlayingCard[]>([]);
  const [hideCards, setHideCards] = useState(false);
  const [lockedToast, setLockedToast] = useState(false);

  // AI video vision state
  const [analyzing, setAnalyzing] = useState(false);
  const [vision, setVision] = useState<VisionAnalysis | null>(null);
  const [visionClipUri, setVisionClipUri] = useState<string | null>(null);
  const [foldedPlayers, setFoldedPlayers] = useState<string[]>([]);
  const [clipCloudUrl, setClipCloudUrl] = useState<string | null>(null);
  const [clipUploading, setClipUploading] = useState(false);
  const uploadKeyRef = useRef<string | null>(null);

  // Sync draft hole cards when seat changes
  useEffect(() => {
    if (activeSeat) {
      setDraftCards(activeSeat.holeCards);
    } else {
      setDraftCards([]);
    }
  }, [activeSeat?.id, activeTable?.handNumber]);

  // Recording timer
  useEffect(() => {
    if (isRecording) {
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } else if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    return () => {
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
    };
  }, [isRecording]);

  // Tourney blind countdown
  useEffect(() => {
    if (!activeTable || activeTable.mode !== "tourney" || !blindRunning) return;
    const id = setInterval(() => {
      setBlindSecLeft((prev) => {
        if (prev <= 1) {
          const nextIdx = Math.min(blindIdx + 1, DEFAULT_BLIND_LEVELS.length - 1);
          setBlindIdx(nextIdx);
          return DEFAULT_BLIND_LEVELS[nextIdx].durationMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [activeTable?.id, activeTable?.mode, blindRunning, blindIdx]);

  const handleStartHost = () => {
    hostTable({
      title: hostTitle,
      mode: hostMode,
      visibility: hostVisibility,
      location: hostLocation,
    });
    setBlindIdx(0);
    setBlindSecLeft(DEFAULT_BLIND_LEVELS[0].durationMinutes * 60);
    setBlindRunning(true);
    setSetupOpen(false);
  };

  const handleJoinSubmit = (overrideCode?: string) => {
    const res = joinTableByCode(overrideCode ?? codeInput);
    if (!res.ok) {
      setJoinError(res.message);
      return;
    }
    setJoinError(null);
    setCodeInput("");
    setJoinOpen(false);
  };

  const handleRecordCamera = async () => {
    if (isRecording) {
      setIsRecording(false);
      setActiveTableClip("local-table-cam-clip", Math.max(recordSeconds, 12));
      setRecordSeconds(0);
      return;
    }

    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (perm.granted) {
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ["videos", "images"],
          videoMaxDuration: 60,
          quality: 0.7,
        });
        if (!result.canceled && result.assets[0]?.uri) {
          setActiveTableClip(
            result.assets[0].uri,
            Math.round((result.assets[0].duration ?? 15000) / 1000),
            result.assets[0].mimeType ?? undefined,
          );
          return;
        }
      }
    } catch {
      // Fall back to live in-app recording timer (e.g. Simulator / Web)
    }

    setRecordSeconds(0);
    setIsRecording(true);
  };

  const handleUploadClip = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["videos", "images"],
        quality: 0.7,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        setActiveTableClip(
          result.assets[0].uri,
          Math.round((result.assets[0].duration ?? 18000) / 1000),
          result.assets[0].mimeType ?? undefined,
        );
      }
    } catch {
      setActiveTableClip("uploaded-dorm-clip", 22);
    }
  };

  const activeClipUri = activeTable?.activeClipUri;
  const hasRealClip = isPlayableClipUri(activeClipUri);
  const visionMatchesClip = Boolean(vision && visionClipUri === (activeClipUri ?? null));

  // Reset AI vision results when the table clip changes or the hand advances.
  useEffect(() => {
    if (visionClipUri !== null && visionClipUri !== (activeClipUri ?? null)) {
      setVision(null);
      setVisionClipUri(null);
      setFoldedPlayers([]);
    }
  }, [activeClipUri, visionClipUri]);

  // Kick off the cloud upload as soon as a clip is captured (Live Sync only),
  // so Gemini can watch the full video (with audio) from Supabase Storage.
  useEffect(() => {
    if (!activeTable || !activeClipUri || !isPlayableClipUri(activeClipUri)) {
      setClipCloudUrl(null);
      return;
    }
    if (activeClipUri.startsWith("http")) {
      setClipCloudUrl(activeClipUri);
      return;
    }
    if (!isSupabaseConfigured) {
      setClipCloudUrl(null);
      return;
    }
    const key = `${activeTable.id}:${activeTable.handNumber}:${activeClipUri}`;
    if (uploadKeyRef.current === key) return;
    uploadKeyRef.current = key;
    let cancelled = false;
    setClipUploading(true);
    uploadTableClip({
      localUri: activeClipUri,
      sessionId: activeTable.id,
      handId: `hand-${activeTable.handNumber}-clip`,
      mimeType: activeTable.activeClipMimeType,
    })
      .then((res) => {
        if (!cancelled) setClipCloudUrl(res.uploadedToCloud ? res.publicUrl : null);
      })
      .catch(() => {
        if (!cancelled) setClipCloudUrl(null);
      })
      .finally(() => {
        if (!cancelled) setClipUploading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTable?.id, activeTable?.handNumber, activeClipUri]);

  const runVisionAnalysis = async (): Promise<VisionAnalysis | null> => {
    if (!activeTable || analyzing) return vision;
    const clipUri = activeTable.activeClipUri;
    setAnalyzing(true);
    try {
      const lockedHoleCards = activeTable.seats.flatMap((s) => s.holeCards);
      const seatedNames = activeTable.seats.map((s) => s.name);
      const locked = activeTable.seats.filter((s) => s.locked && s.holeCards.length === 2);

      let result: VisionAnalysis;
      if (!isSupabaseConfigured) {
        result = normalizeVisionResponse(
          { mode: "demo", visionUsed: false },
          { lockedHoleCards, seatedNames },
        );
      } else {
        let videoUrl = clipCloudUrl ?? undefined;
        if (!videoUrl && clipUri && isPlayableClipUri(clipUri) && !clipUri.startsWith("http")) {
          try {
            const up = await uploadTableClip({
              localUri: clipUri,
              sessionId: activeTable.id,
              handId: `hand-${activeTable.handNumber}-clip`,
              mimeType: activeTable.activeClipMimeType,
            });
            if (up.uploadedToCloud) {
              videoUrl = up.publicUrl;
              setClipCloudUrl(up.publicUrl);
            }
          } catch {
            // frames only
          }
        }
        const frameImages = await extractVideoFrames(clipUri, {
          durationSec: activeTable.activeClipDurationSec,
          mimeType: activeTable.activeClipMimeType,
        });
        const res = await invokeAnalyzeHandEdge({
          tableTitle: activeTable.title,
          boardCards: [],
          players: locked.map((s) => ({
            name: s.name,
            university: s.university,
            cards: s.holeCards,
            handRank: "",
          })),
          seatedPlayers: seatedNames,
          winnerName: "",
          winnerUniversity: "",
          winnerHandRank: "",
          videoUrl,
          frameImages,
          vision: true,
        });
        result = normalizeVisionResponse(
          res ?? { mode: "fallback", visionUsed: false },
          { lockedHoleCards, seatedNames },
        );
        if (!res) {
          result.visionNotes = "Couldn't reach the AI service — enter the board manually.";
        }
      }
      setVision(result);
      setVisionClipUri(clipUri ?? null);
      setFoldedPlayers(result.foldedPlayers);
      if (result.boardCards.length > 0) {
        setBoardCards(result.boardCards);
      }
      return result;
    } catch {
      const fallback = normalizeVisionResponse(
        { mode: "fallback", visionUsed: false },
        {},
      );
      fallback.visionNotes = "Video analysis failed — enter the board manually.";
      setVision(fallback);
      setVisionClipUri(activeTable.activeClipUri ?? null);
      return fallback;
    } finally {
      setAnalyzing(false);
    }
  };

  const openRevealModal = () => {
    if (!(vision && visionClipUri === (activeTable?.activeClipUri ?? null))) {
      setBoardCards([]);
      setFoldedPlayers([]);
    }
    setHandNote("");
    setRevealOpen(true);
  };

  const handleEndHand = async () => {
    const clipAttached = Boolean(activeTable?.activeClipUri);
    const alreadyAnalyzed = Boolean(
      vision && visionClipUri === (activeTable?.activeClipUri ?? null),
    );
    if (clipAttached && !alreadyAnalyzed) {
      await runVisionAnalysis();
    }
    openRevealModal();
  };

  const handleAnalyzePress = async () => {
    const result = await runVisionAnalysis();
    if (result) {
      setHandNote("");
      setRevealOpen(true);
    }
  };

  const toggleFolded = (name: string) => {
    setFoldedPlayers((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name],
    );
  };

  const lockedSeats = (activeTable?.seats ?? []).filter(
    (s) => s.locked && s.holeCards.length === 2,
  );
  const foldedLockedCount = lockedSeats.filter((s) => foldedPlayers.includes(s.name)).length;
  const wonByFold =
    lockedSeats.length - foldedLockedCount === 1 && foldedLockedCount > 0;
  const canReveal = (boardCards.length === 5 || wonByFold) && !revealing && !analyzing;

  const handleConfirmReveal = async () => {
    if (!canReveal) return;
    setRevealing(true);
    const useVision = Boolean(vision && visionClipUri === (activeTable?.activeClipUri ?? null));
    const logged = await revealHandAndLog(boardCards, handNote, {
      foldedPlayers,
      actionLog: useVision ? vision?.actionLog : undefined,
      potEstimate: useVision ? vision?.potEstimate : undefined,
      aiSummary: useVision && vision?.visionUsed ? vision.aiSummary : undefined,
      visionUsed: useVision ? vision?.visionUsed : undefined,
    });
    setRevealing(false);
    setRevealOpen(false);
    setVision(null);
    setVisionClipUri(null);
    setFoldedPlayers([]);
    if (logged) {
      setRevealedClip(logged);
    }
  };

  const handleLockCards = () => {
    if (draftCards.length !== 2) return;
    lockMyHoleCards(draftCards);
    setLockedToast(true);
    setTimeout(() => setLockedToast(false), 1800);
  };

  // =========================================================================
  // VIEW 1: HOST TABLE CAM MODE
  // =========================================================================
  if (activeTable && state.activeRole === "host") {
    const lockedCount = activeTable.seats.filter(
      (s) => s.locked && s.holeCards.length === 2,
    ).length;
    const currentBlind = DEFAULT_BLIND_LEVELS[blindIdx];
    const usedHoleCards = activeTable.seats.flatMap((s) => s.holeCards);

    return (
      <View style={styles.screen}>
        {/* Native iOS Navigation Bar */}
        <View style={styles.navBar}>
          <Pressable
            onPress={leaveActiveTable}
            style={({ pressed }) => [
              styles.backBtn,
              pressed && { opacity: 0.6 },
            ]}
          >
            <Ionicons
              name="chevron-back"
              size={22}
              color={COLORS.systemBlue}
            />
            <Text style={styles.backBtnText}>Play</Text>
          </Pressable>

          <View style={styles.navCenter}>
            <Text style={styles.navTitle} numberOfLines={1}>
              {activeTable.title}
            </Text>
            <Text style={styles.navSubtitle}>
              {activeTable.mode === "tourney" ? "Tourney" : "Game"} · Hand #
              {activeTable.handNumber}
            </Text>
          </View>

          <Pressable
            onPress={() => setQrVisible(true)}
            style={({ pressed }) => [
              styles.qrPillBtn,
              pressed && { opacity: 0.75 },
            ]}
          >
            <Ionicons
              name="qr-code-outline"
              size={16}
              color={COLORS.systemBlue}
            />
            <Text style={styles.qrPillText}>
              {formatJoinCode(activeTable.joinCode)}
            </Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollPad}
          showsVerticalScrollIndicator={false}
        >
          {/* Compact Tourney Blind Bar */}
          {activeTable.mode === "tourney" ? (
            <View style={styles.blindBar}>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={styles.blindHeaderRow}>
                  <View style={styles.tourneyBadge}>
                    <Text style={styles.tourneyBadgeText}>
                      LEVEL {currentBlind.level}
                    </Text>
                  </View>
                  <Text style={styles.blindStakes}>
                    {currentBlind.smallBlind}/{currentBlind.bigBlind}
                    {currentBlind.ante > 0
                      ? ` · ${currentBlind.ante} ante`
                      : ""}
                  </Text>
                </View>
              </View>
              <View style={styles.blindControls}>
                <Text style={styles.blindClock}>
                  {formatClock(blindSecLeft)}
                </Text>
                <Pressable
                  onPress={() => setBlindRunning((r) => !r)}
                  accessibilityLabel={blindRunning ? "Pause clock" : "Resume clock"}
                  style={({ pressed }) => [
                    styles.blindMiniBtn,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Ionicons
                    name={blindRunning ? "pause" : "play"}
                    size={16}
                    color={COLORS.label}
                  />
                </Pressable>
                <Pressable
                  onPress={() => {
                    const next = Math.min(
                      blindIdx + 1,
                      DEFAULT_BLIND_LEVELS.length - 1,
                    );
                    setBlindIdx(next);
                    setBlindSecLeft(
                      DEFAULT_BLIND_LEVELS[next].durationMinutes * 60,
                    );
                  }}
                  accessibilityLabel="Next blind level"
                  style={({ pressed }) => [
                    styles.blindMiniBtn,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Ionicons
                    name="play-skip-forward"
                    size={16}
                    color={COLORS.label}
                  />
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* Table Camera Viewfinder */}
          <View style={styles.viewfinder}>
            <View style={styles.viewfinderTop}>
              <View style={styles.recPill}>
                <View
                  style={[
                    styles.recDot,
                    isRecording
                      ? { backgroundColor: COLORS.systemRed }
                      : activeTable.activeClipUri
                        ? { backgroundColor: COLORS.systemGreen }
                        : { backgroundColor: COLORS.labelSecondary },
                  ]}
                />
                <Text style={styles.recPillText}>
                  {isRecording
                    ? `REC · ${formatClock(recordSeconds)}`
                    : activeTable.activeClipUri
                      ? `CLIP READY · ${activeTable.activeClipDurationSec ?? 15}s`
                      : "TABLE CAM READY"}
                </Text>
              </View>
              <UniversityBadge campus={activeTable.campus} size="xs" />
            </View>

            <View style={styles.viewfinderCenter}>
              <View
                style={[
                  styles.camIconCircle,
                  isRecording && { backgroundColor: COLORS.systemRedTint },
                  !isRecording &&
                    activeTable.activeClipUri && {
                      backgroundColor: COLORS.systemGreenTint,
                    },
                ]}
              >
                <Ionicons
                  name={
                    isRecording
                      ? "radio-button-on"
                      : activeTable.activeClipUri
                        ? "checkmark-circle"
                        : "videocam-outline"
                  }
                  size={34}
                  color={
                    isRecording
                      ? COLORS.systemRed
                      : activeTable.activeClipUri
                        ? COLORS.systemGreen
                        : COLORS.labelSecondary
                  }
                />
              </View>
              <Text style={styles.viewfinderHeadline}>
                {isRecording
                  ? "Recording Table"
                  : activeTable.activeClipUri
                    ? "Table Clip Captured"
                    : "Prop phone facing the table"}
              </Text>
              <Text style={styles.viewfinderSub}>
                {isRecording
                  ? "Tap Stop when the hand wraps up"
                  : "Record live or upload a clip, then reveal everyone's locked cards"}
              </Text>
            </View>

            <View style={styles.viewfinderActions}>
              <Pressable
                onPress={handleRecordCamera}
                style={({ pressed }) => [
                  styles.recordBtn,
                  isRecording && styles.recordBtnActive,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Ionicons
                  name={isRecording ? "stop" : "radio-button-on"}
                  size={18}
                  color="#FFFFFF"
                />
                <Text style={styles.recordBtnText}>
                  {isRecording ? "Stop Recording" : "Record Clip"}
                </Text>
              </Pressable>
              <Pressable
                onPress={handleUploadClip}
                style={({ pressed }) => [
                  styles.uploadBtn,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Ionicons
                  name="cloud-upload-outline"
                  size={18}
                  color={COLORS.label}
                />
                <Text style={styles.uploadBtnText}>Upload</Text>
              </Pressable>
            </View>
          </View>

          {/* AI Video Vision */}
          {activeTable.activeClipUri ? (
            <View style={styles.sectionBlock}>
              <Pressable
                onPress={handleAnalyzePress}
                disabled={analyzing}
                accessibilityRole="button"
                accessibilityLabel="Analyze Video with AI"
                style={({ pressed }) => [
                  styles.analyzeBtn,
                  pressed && { opacity: 0.85 },
                  analyzing && { opacity: 0.7 },
                ]}
              >
                {analyzing ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Ionicons name="sparkles" size={18} color="#FFFFFF" />
                )}
                <Text style={styles.primaryCtaText}>
                  {analyzing
                    ? "Watching table video & reading board..."
                    : visionMatchesClip
                      ? "Re-Analyze Video with AI"
                      : "Analyze Video with AI"}
                </Text>
              </Pressable>
              <View style={styles.visionStatusRow}>
                <Ionicons
                  name={
                    clipUploading
                      ? "cloud-upload-outline"
                      : clipCloudUrl
                        ? "cloud-done-outline"
                        : hasRealClip
                          ? "phone-portrait-outline"
                          : "videocam-outline"
                  }
                  size={14}
                  color={COLORS.labelSecondary}
                />
                <Text style={styles.visionStatusText}>
                  {clipUploading
                    ? "Uploading clip to Live Sync…"
                    : clipCloudUrl
                      ? "Clip uploaded · AI can watch the full video + audio"
                      : hasRealClip
                        ? isSupabaseConfigured
                          ? "Clip stays on this device · AI reads sampled frames"
                          : "Local clip · Demo Mode"
                        : "Simulated clip · record or upload a real video for AI vision"}
                </Text>
              </View>
              {visionMatchesClip && vision ? (
                <VisionSummaryCard
                  vision={vision}
                  liveConfigured={isSupabaseConfigured}
                />
              ) : null}
            </View>
          ) : null}

          {/* Seated Players — iOS Inset Grouped List */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionHeader}>
                SEATED PLAYERS ({lockedCount}/{activeTable.seats.length} LOCKED)
              </Text>
              <Pressable
                onPress={addDemoFriendToTable}
                style={({ pressed }) => [
                  styles.inlineActionBtn,
                  pressed && { opacity: 0.6 },
                ]}
              >
                <Ionicons
                  name="person-add-outline"
                  size={15}
                  color={COLORS.systemBlue}
                />
                <Text style={styles.inlineActionText}>Demo Friend</Text>
              </Pressable>
            </View>

            <View style={styles.groupedCard}>
              {activeTable.seats.map((seat, idx) => (
                <React.Fragment key={seat.id}>
                  {idx > 0 ? <View style={styles.insetDivider} /> : null}
                  <View style={styles.seatRow}>
                    <View style={styles.seatLeft}>
                      <Text style={styles.seatName}>{seat.name}</Text>
                      <UniversityBadge campus={seat.university} size="xs" />
                    </View>
                    {seat.locked && seat.holeCards.length === 2 ? (
                      <View style={styles.lockedPill}>
                        <Ionicons
                          name="lock-closed"
                          size={12}
                          color={COLORS.systemGreen}
                        />
                        <Text style={styles.lockedText}>Locked</Text>
                      </View>
                    ) : (
                      <Text style={styles.waitingText}>Picking cards…</Text>
                    )}
                  </View>
                </React.Fragment>
              ))}
            </View>
          </View>
        </ScrollView>

        {/* Bottom Primary CTA */}
        <View style={styles.bottomBar}>
          <Pressable
            onPress={handleEndHand}
            disabled={lockedCount === 0 || analyzing}
            style={({ pressed }) => [
              styles.primaryCta,
              lockedCount === 0 && { opacity: 0.4 },
              pressed && lockedCount > 0 && { opacity: 0.85 },
            ]}
          >
            {analyzing ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Ionicons name="trophy-outline" size={19} color="#FFFFFF" />
            )}
            <Text style={styles.primaryCtaText}>
              {analyzing ? "Watching table video & reading board..." : "End Hand & Reveal Winner"}
            </Text>
          </Pressable>
        </View>

        <QrCodeModal
          visible={qrVisible}
          table={activeTable}
          onClose={() => setQrVisible(false)}
        />

        {/* Reveal Board Cards — iOS Sheet */}
        <Modal
          visible={revealOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setRevealOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalSheet}>
              <View style={styles.grabberWrap}>
                <View style={styles.grabber} />
              </View>
              <View style={styles.sheetNavBar}>
                <Pressable
                  onPress={() => setRevealOpen(false)}
                  style={styles.sheetNavBtn}
                >
                  <Text style={styles.sheetCancelText}>Cancel</Text>
                </Pressable>
                <Text style={styles.sheetNavTitle}>5 Board Cards</Text>
                <View style={{ minWidth: 64 }} />
              </View>

              <ScrollView
                contentContainerStyle={styles.sheetBody}
                showsVerticalScrollIndicator={false}
              >
                {analyzing ? (
                  <View style={styles.visionLoadingRow}>
                    <ActivityIndicator color={COLORS.systemBlue} size="small" />
                    <Text style={styles.visionLoadingText}>
                      Watching table video & reading board...
                    </Text>
                  </View>
                ) : activeTable.activeClipUri ? (
                  <Pressable
                    onPress={runVisionAnalysis}
                    style={({ pressed }) => [
                      styles.tintedBtn,
                      pressed && { opacity: 0.75 },
                    ]}
                  >
                    <Ionicons
                      name="sparkles-outline"
                      size={17}
                      color={COLORS.systemBlue}
                    />
                    <Text style={styles.tintedBtnText}>
                      {visionMatchesClip ? "Re-Analyze Video with AI" : "Analyze Video with AI"}
                    </Text>
                  </Pressable>
                ) : null}

                {visionMatchesClip && vision ? (
                  <VisionSummaryCard
                    vision={vision}
                    liveConfigured={isSupabaseConfigured}
                  />
                ) : null}

                <CardPicker
                  cards={boardCards}
                  maxCards={5}
                  disabledCards={usedHoleCards}
                  onChange={setBoardCards}
                />

                {/* Folded players — tap to toggle override */}
                {lockedSeats.length > 1 ? (
                  <View style={styles.sectionBlock}>
                    <Text style={styles.sectionHeader}>
                      FOLDED PLAYERS · TAP TO TOGGLE
                    </Text>
                    <View style={styles.groupedCard}>
                      {lockedSeats.map((seat, idx) => {
                        const folded = foldedPlayers.includes(seat.name);
                        return (
                          <React.Fragment key={seat.id}>
                            {idx > 0 ? <View style={styles.insetDivider} /> : null}
                            <Pressable
                              onPress={() => toggleFolded(seat.name)}
                              accessibilityRole="switch"
                              accessibilityState={{ checked: folded }}
                              style={({ pressed }) => [
                                styles.seatRow,
                                pressed && { opacity: 0.7 },
                              ]}
                            >
                              <View style={styles.seatLeft}>
                                <Text
                                  style={[
                                    styles.seatName,
                                    folded && {
                                      color: COLORS.labelSecondary,
                                      textDecorationLine: "line-through",
                                    },
                                  ]}
                                >
                                  {seat.name}
                                </Text>
                                <UniversityBadge campus={seat.university} size="xs" />
                              </View>
                              <View
                                style={[
                                  styles.foldPill,
                                  folded && styles.foldPillActive,
                                ]}
                              >
                                <Ionicons
                                  name={folded ? "close-circle" : "ellipse-outline"}
                                  size={14}
                                  color={folded ? COLORS.systemRed : COLORS.labelSecondary}
                                />
                                <Text
                                  style={[
                                    styles.foldPillText,
                                    folded && { color: COLORS.systemRed },
                                  ]}
                                >
                                  {folded ? "Folded" : "In Hand"}
                                </Text>
                              </View>
                            </Pressable>
                          </React.Fragment>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                <TextInput
                  value={handNote}
                  onChangeText={setHandNote}
                  placeholder="Optional note (e.g. all-in on the river)"
                  placeholderTextColor={COLORS.labelTertiary}
                  style={styles.input}
                />

                <Pressable
                  onPress={handleConfirmReveal}
                  disabled={!canReveal}
                  style={({ pressed }) => [
                    styles.primaryCta,
                    !canReveal && { opacity: 0.4 },
                    pressed && canReveal && { opacity: 0.85 },
                  ]}
                >
                  <Text style={styles.primaryCtaText}>
                    {revealing
                      ? "Evaluating Winner…"
                      : wonByFold
                        ? "Declare Winner (everyone else folded)"
                        : `Reveal Cards & Declare Winner (${boardCards.length}/5)`}
                  </Text>
                </Pressable>
              </ScrollView>
            </View>
          </View>
        </Modal>

        <BroadcastClipModal
          visible={Boolean(revealedClip)}
          hand={revealedClip}
          onClose={() => setRevealedClip(null)}
        />
      </View>
    );
  }

  // =========================================================================
  // VIEW 2: PLAYER SEAT MODE (Joined via QR / Code)
  // =========================================================================
  if (activeTable && state.activeRole === "player" && activeSeat) {
    const latestHandForTable = state.hands.find(
      (h) => h.tableId === activeTable.id,
    );

    return (
      <View style={styles.screen}>
        {/* Native iOS Navigation Bar */}
        <View style={styles.navBar}>
          <Pressable
            onPress={leaveActiveTable}
            style={({ pressed }) => [
              styles.backBtn,
              pressed && { opacity: 0.6 },
            ]}
          >
            <Ionicons
              name="chevron-back"
              size={22}
              color={COLORS.systemBlue}
            />
            <Text style={styles.backBtnText}>Play</Text>
          </Pressable>

          <View style={styles.navCenter}>
            <Text style={styles.navTitle} numberOfLines={1}>
              {activeTable.title}
            </Text>
            <Text style={styles.navSubtitle}>
              Hand #{activeTable.handNumber} · Seat: {activeSeat.name}
            </Text>
          </View>

          <View style={{ justifyContent: "center" }}>
            <UniversityBadge campus={activeTable.hostUniversity} size="xs" />
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollPad}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.privateCardBox}>
            <View style={styles.privateHeader}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.privateTitle}>Your 2 Private Cards</Text>
                <Text style={styles.privateSub}>
                  Hidden until the host ends the hand.
                </Text>
              </View>
              <Pressable
                onPress={() => setHideCards((h) => !h)}
                style={({ pressed }) => [
                  styles.hideToggleBtn,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Ionicons
                  name={hideCards ? "eye-outline" : "eye-off-outline"}
                  size={16}
                  color={COLORS.systemBlue}
                />
                <Text style={styles.hideToggleText}>
                  {hideCards ? "Show" : "Hide"}
                </Text>
              </Pressable>
            </View>

            {hideCards && draftCards.length === 2 ? (
              <View style={styles.hiddenPreview}>
                <View style={styles.hiddenCardsRow}>
                  <HiddenCardBack size="lg" />
                  <HiddenCardBack size="lg" />
                </View>
                <Text style={styles.hiddenHint}>
                  Privacy shield active — tap Show to edit
                </Text>
              </View>
            ) : (
              <CardPicker
                cards={draftCards}
                maxCards={2}
                hidden={hideCards}
                onChange={setDraftCards}
              />
            )}

            <Pressable
              onPress={handleLockCards}
              disabled={draftCards.length !== 2}
              style={({ pressed }) => [
                styles.primaryCta,
                draftCards.length !== 2 && { opacity: 0.4 },
                pressed && draftCards.length === 2 && { opacity: 0.85 },
              ]}
            >
              <Ionicons name="lock-closed" size={17} color="#FFFFFF" />
              <Text style={styles.primaryCtaText}>
                {lockedToast
                  ? "Locked In — Sent to Table Cam"
                  : activeSeat.locked && draftCards.length === 2
                    ? "Update Locked Cards"
                    : "Lock In My Cards"}
              </Text>
            </Pressable>
          </View>

          {latestHandForTable ? (
            <Pressable
              onPress={() => setRevealedClip(latestHandForTable)}
              style={({ pressed }) => [
                styles.lastRevealBanner,
                pressed && { opacity: 0.8 },
              ]}
            >
              <View style={styles.revealIconBox}>
                <Ionicons
                  name="trophy"
                  size={20}
                  color={COLORS.systemYellow}
                />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.lastRevealEyebrow}>
                  LAST HAND REVEAL · #{latestHandForTable.handNumber}
                </Text>
                <Text style={styles.lastRevealHeadline} numberOfLines={1}>
                  {latestHandForTable.winnerName} won ·{" "}
                  {latestHandForTable.winnerHandRank}
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={COLORS.labelTertiary}
              />
            </Pressable>
          ) : null}
        </ScrollView>

        <BroadcastClipModal
          visible={Boolean(revealedClip)}
          hand={revealedClip}
          onClose={() => setRevealedClip(null)}
        />
      </View>
    );
  }

  // =========================================================================
  // VIEW 3: PLAY LANDING (iOS Large Title + Inset Grouped Actions)
  // =========================================================================
  const demoTable = state.tables[0];

  return (
    <View style={styles.screen}>
      {/* Subtle iOS Top Utility Row */}
      <View style={styles.largeTitleTopBar}>
        <UniversityBadge campus={state.profile.campus} size="sm" />
        <Pressable
          onPress={reopenOnboarding}
          accessibilityLabel="How Campus Poker works"
          style={({ pressed }) => [
            styles.topIconBtn,
            pressed && { opacity: 0.6 },
          ]}
        >
          <Ionicons
            name="help-circle-outline"
            size={24}
            color={COLORS.systemBlue}
          />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.landingPad}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.largeTitleHeader}>
          <Text style={styles.largeTitle}>Play</Text>
          <Text style={styles.largeTitleSub}>
            Film the table, lock your 2 private cards, and auto-reveal the
            winner.
          </Text>
        </View>

        {/* Primary Actions — iOS Inset Grouped Container */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeader}>START OR JOIN</Text>
          <View style={styles.groupedCard}>
            <Pressable
              onPress={() => setSetupOpen(true)}
              style={({ pressed }) => [
                styles.actionRow,
                pressed && styles.rowPressed,
              ]}
            >
              <View
                style={[
                  styles.actionIconBox,
                  { backgroundColor: COLORS.systemBlue },
                ]}
              >
                <Ionicons name="videocam" size={22} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.actionTitle}>Host Game or Tourney</Text>
                <Text style={styles.actionSub}>
                  Open Table Cam & show a QR code for friends
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={COLORS.labelTertiary}
              />
            </Pressable>

            <View style={styles.actionDivider} />

            <Pressable
              onPress={() => {
                setJoinError(null);
                setJoinOpen(true);
              }}
              style={({ pressed }) => [
                styles.actionRow,
                pressed && styles.rowPressed,
              ]}
            >
              <View
                style={[
                  styles.actionIconBox,
                  { backgroundColor: COLORS.systemGreen },
                ]}
              >
                <Ionicons name="qr-code-outline" size={22} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.actionTitle}>Join with QR or Code</Text>
                <Text style={styles.actionSub}>
                  Enter a 6-character code & lock 2 private cards
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={COLORS.labelTertiary}
              />
            </Pressable>
          </View>
        </View>

        {/* Live Demo Table — iOS Inset Grouped Card */}
        {demoTable ? (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeader}>LIVE DEMO TABLE</Text>
            <View style={styles.groupedCard}>
              <View style={styles.demoRow}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.actionTitle}>{demoTable.title}</Text>
                  <Text style={styles.actionSub}>
                    Code {formatJoinCode(demoTable.joinCode)} ·{" "}
                    {demoTable.seats.length} players locked in
                  </Text>
                </View>
                <Pressable
                  onPress={() => openExistingTableAsHost(demoTable.id)}
                  style={({ pressed }) => [
                    styles.openCamBtn,
                    pressed && { opacity: 0.75 },
                  ]}
                >
                  <Text style={styles.openCamText}>Open Cam</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}

        <Text style={styles.playChipsFooter}>
          Play-chips social entertainment · No real-money gambling
        </Text>
      </ScrollView>

      {/* Host Setup — iOS Sheet */}
      <Modal
        visible={setupOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSetupOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.grabberWrap}>
              <View style={styles.grabber} />
            </View>
            <View style={styles.sheetNavBar}>
              <Pressable
                onPress={() => setSetupOpen(false)}
                style={styles.sheetNavBtn}
              >
                <Text style={styles.sheetCancelText}>Cancel</Text>
              </Pressable>
              <Text style={styles.sheetNavTitle}>Host a Table</Text>
              <View style={{ minWidth: 64 }} />
            </View>

            <ScrollView
              contentContainerStyle={styles.sheetBody}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>TABLE NAME</Text>
                <TextInput
                  value={hostTitle}
                  onChangeText={setHostTitle}
                  placeholder="Friday Dorm Table"
                  placeholderTextColor={COLORS.labelTertiary}
                  style={styles.input}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>MODE</Text>
                <SegmentedControl
                  options={[
                    { value: "game", label: "Casual Game" },
                    { value: "tourney", label: "Tourney" },
                  ]}
                  value={hostMode}
                  onChange={setHostMode}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>VISIBILITY</Text>
                <SegmentedControl
                  options={[
                    { value: "public", label: "Public" },
                    { value: "campus", label: "Campus Only" },
                  ]}
                  value={hostVisibility}
                  onChange={setHostVisibility}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>LOCATION</Text>
                <TextInput
                  value={hostLocation}
                  onChangeText={setHostLocation}
                  placeholder="e.g. De Neve Lounge"
                  placeholderTextColor={COLORS.labelTertiary}
                  style={styles.input}
                />
              </View>

              <Pressable
                onPress={handleStartHost}
                style={({ pressed }) => [
                  styles.primaryCta,
                  { marginTop: 6 },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Ionicons name="videocam" size={19} color="#FFFFFF" />
                <Text style={styles.primaryCtaText}>Start Table Cam</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Join by Code — iOS Sheet */}
      <Modal
        visible={joinOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setJoinOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.grabberWrap}>
              <View style={styles.grabber} />
            </View>
            <View style={styles.sheetNavBar}>
              <Pressable
                onPress={() => setJoinOpen(false)}
                style={styles.sheetNavBtn}
              >
                <Text style={styles.sheetCancelText}>Cancel</Text>
              </Pressable>
              <Text style={styles.sheetNavTitle}>Join a Table</Text>
              <View style={{ minWidth: 64 }} />
            </View>

            <View style={styles.sheetBody}>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>6-CHARACTER TABLE CODE</Text>
                <TextInput
                  value={codeInput}
                  onChangeText={(t) => {
                    setCodeInput(t.toUpperCase());
                    setJoinError(null);
                  }}
                  placeholder="UCL-482"
                  placeholderTextColor={COLORS.labelTertiary}
                  autoCapitalize="characters"
                  style={styles.codeInput}
                  maxLength={7}
                />
              </View>

              {joinError ? (
                <Text style={styles.errorText}>{joinError}</Text>
              ) : null}

              <Pressable
                onPress={() => handleJoinSubmit()}
                style={({ pressed }) => [
                  styles.primaryCta,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Text style={styles.primaryCtaText}>Join Seat</Text>
              </Pressable>

              <Pressable
                onPress={() => handleJoinSubmit("UCL482")}
                style={({ pressed }) => [
                  styles.tintedBtn,
                  pressed && { opacity: 0.75 },
                ]}
              >
                <Text style={styles.tintedBtnText}>
                  Quick Test: Join Demo Table UCL-482
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={COLORS.systemBlue}
                />
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  largeTitleTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.page,
    minHeight: SPACING.minTouch,
  },
  topIconBtn: {
    minWidth: SPACING.minTouch,
    minHeight: SPACING.minTouch,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  landingPad: {
    paddingHorizontal: SPACING.page,
    paddingBottom: 32,
    gap: SPACING.section,
  },
  largeTitleHeader: {
    gap: 4,
  },
  largeTitle: {
    ...TYPE.largeTitle,
  },
  largeTitleSub: {
    ...TYPE.subheadline,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  sectionHeader: {
    ...TYPE.sectionHeader,
    paddingHorizontal: 14,
  },
  inlineActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 32,
  },
  inlineActionText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 14,
    fontWeight: "500",
  },
  groupedCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SPACING.cardRadius,
    overflow: "hidden",
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 72,
  },
  rowPressed: {
    backgroundColor: COLORS.surfaceElevated,
  },
  actionIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  actionTitle: {
    ...TYPE.headline,
  },
  actionSub: {
    ...TYPE.footnote,
  },
  actionDivider: {
    height: SPACING.hairline,
    backgroundColor: COLORS.separator,
    marginLeft: 70,
  },
  insetDivider: {
    height: SPACING.hairline,
    backgroundColor: COLORS.separator,
    marginLeft: 16,
  },
  demoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 68,
  },
  openCamBtn: {
    backgroundColor: COLORS.systemBlueTint,
    paddingHorizontal: 14,
    minHeight: SPACING.minTouch,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  openCamText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 15,
    fontWeight: "600",
  },
  playChipsFooter: {
    ...TYPE.caption1,
    color: COLORS.labelTertiary,
    textAlign: "center",
    marginTop: 4,
  },

  // Native iOS Navigation Bar (Host / Player modes)
  navBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    minHeight: 52,
    borderBottomWidth: SPACING.hairline,
    borderBottomColor: COLORS.separator,
    gap: 8,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: SPACING.minTouch,
    paddingRight: 6,
  },
  backBtnText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 17,
    fontWeight: "400",
  },
  navCenter: {
    flex: 1,
    alignItems: "center",
  },
  navTitle: {
    ...TYPE.headline,
  },
  navSubtitle: {
    ...TYPE.caption1,
    fontVariant: ["tabular-nums"],
  },
  qrPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.systemBlueTint,
    paddingHorizontal: 10,
    minHeight: 34,
    borderRadius: 8,
  },
  qrPillText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 13,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },

  scrollPad: {
    padding: SPACING.page,
    paddingBottom: 28,
    gap: 18,
  },

  // Tourney Blind Bar
  blindBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surface,
    borderRadius: SPACING.cardRadius,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  blindHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  tourneyBadge: {
    backgroundColor: COLORS.systemIndigoTint,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
  },
  tourneyBadgeText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemIndigo,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  blindStakes: {
    ...TYPE.footnote,
    color: COLORS.label,
    fontWeight: "500",
    fontVariant: ["tabular-nums"],
  },
  blindControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  blindClock: {
    fontFamily: FONT_FAMILY,
    color: COLORS.label,
    fontSize: 18,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    marginRight: 4,
  },
  blindMiniBtn: {
    width: 36,
    height: 36,
    borderRadius: 9,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },

  // Table Cam Viewfinder
  viewfinder: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    gap: 18,
  },
  viewfinderTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  recPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  recDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  recPillText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.label,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.5,
    fontVariant: ["tabular-nums"],
  },
  viewfinderCenter: {
    alignItems: "center",
    paddingVertical: 14,
    gap: 8,
  },
  camIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  viewfinderHeadline: {
    ...TYPE.title3,
    textAlign: "center",
  },
  viewfinderSub: {
    ...TYPE.footnote,
    textAlign: "center",
    maxWidth: 270,
  },
  viewfinderActions: {
    flexDirection: "row",
    gap: 10,
  },
  recordBtn: {
    flex: 1.5,
    height: SPACING.buttonHeight,
    borderRadius: SPACING.buttonRadius,
    backgroundColor: COLORS.systemRed,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  recordBtnActive: {
    backgroundColor: COLORS.systemRed,
  },
  recordBtnText: {
    fontFamily: FONT_FAMILY,
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  uploadBtn: {
    flex: 1,
    height: SPACING.buttonHeight,
    borderRadius: SPACING.buttonRadius,
    backgroundColor: COLORS.surfaceElevated,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  uploadBtnText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.label,
    fontSize: 16,
    fontWeight: "600",
  },

  // Seated Players
  seatRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: SPACING.minTouch,
    gap: 10,
  },
  seatLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  seatName: {
    ...TYPE.body,
    fontWeight: "500",
  },
  lockedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.systemGreenTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  lockedText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemGreen,
    fontSize: 12,
    fontWeight: "600",
  },
  waitingText: {
    ...TYPE.footnote,
  },

  // Sticky Bottom CTA
  bottomBar: {
    paddingHorizontal: SPACING.page,
    paddingVertical: 12,
    backgroundColor: COLORS.bg,
    borderTopWidth: SPACING.hairline,
    borderTopColor: COLORS.separator,
  },
  primaryCta: {
    height: SPACING.buttonHeight,
    borderRadius: SPACING.buttonRadius,
    backgroundColor: COLORS.systemBlue,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  primaryCtaText: {
    fontFamily: FONT_FAMILY,
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "600",
  },
  tintedBtn: {
    height: SPACING.buttonHeight,
    borderRadius: SPACING.buttonRadius,
    backgroundColor: COLORS.systemBlueTint,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 16,
  },
  tintedBtnText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 15,
    fontWeight: "600",
  },

  analyzeBtn: {
    height: SPACING.buttonHeight,
    borderRadius: SPACING.buttonRadius,
    backgroundColor: COLORS.systemIndigo,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  visionStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 4,
  },
  visionStatusText: {
    ...TYPE.footnote,
    flex: 1,
  },
  visionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: SPACING.cardRadius,
    padding: 14,
    gap: 8,
  },
  visionPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  visionPillText: {
    fontFamily: FONT_FAMILY,
    fontSize: 12,
    fontWeight: "600",
  },
  visionDetailText: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
  },
  visionHintText: {
    ...TYPE.caption1,
    color: COLORS.labelTertiary,
  },
  visionLoadingRow: {
    minHeight: SPACING.buttonHeight,
    borderRadius: SPACING.buttonRadius,
    backgroundColor: COLORS.systemBlueTint,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  visionLoadingText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 15,
    fontWeight: "600",
  },
  actionLogRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  actionLogDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
    backgroundColor: COLORS.systemBlue,
  },
  actionLogText: {
    ...TYPE.footnote,
    color: COLORS.label,
    flex: 1,
  },
  foldPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.fillTertiary,
  },
  foldPillActive: {
    backgroundColor: COLORS.systemRedTint,
  },
  foldPillText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.labelSecondary,
    fontSize: 13,
    fontWeight: "600",
  },

  // Player Seat Mode
  privateCardBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    gap: 16,
  },
  privateHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  privateTitle: {
    ...TYPE.title3,
  },
  privateSub: {
    ...TYPE.footnote,
  },
  hideToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.systemBlueTint,
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 9,
  },
  hideToggleText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 14,
    fontWeight: "600",
  },
  hiddenPreview: {
    alignItems: "center",
    paddingVertical: 22,
    gap: 14,
  },
  hiddenCardsRow: {
    flexDirection: "row",
    gap: 12,
  },
  hiddenHint: {
    ...TYPE.footnote,
  },
  lastRevealBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: SPACING.cardRadius,
    padding: 14,
    minHeight: 64,
  },
  revealIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.systemYellowTint,
    alignItems: "center",
    justifyContent: "center",
  },
  lastRevealEyebrow: {
    ...TYPE.caption2,
    color: COLORS.systemYellow,
    letterSpacing: 0.4,
  },
  lastRevealHeadline: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: "600",
  },

  // iOS Modal Sheets
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.sheetBackdrop,
    justifyContent: "flex-end",
  },
  modalSheet: {
    maxHeight: "92%",
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: SPACING.sheetRadius,
    borderTopRightRadius: SPACING.sheetRadius,
    paddingBottom: 24,
  },
  grabberWrap: {
    alignItems: "center",
    paddingTop: 8,
    paddingBottom: 4,
  },
  grabber: {
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.grabber,
  },
  sheetNavBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.page,
    minHeight: SPACING.minTouch,
    borderBottomWidth: SPACING.hairline,
    borderBottomColor: COLORS.separator,
  },
  sheetNavBtn: {
    minWidth: 64,
    minHeight: SPACING.minTouch,
    justifyContent: "center",
  },
  sheetCancelText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 17,
    fontWeight: "400",
  },
  sheetNavTitle: {
    ...TYPE.headline,
  },
  sheetBody: {
    paddingHorizontal: SPACING.sheet,
    paddingTop: 18,
    paddingBottom: 12,
    gap: 16,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    ...TYPE.sectionHeader,
    paddingHorizontal: 4,
  },
  input: {
    fontFamily: FONT_FAMILY,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 10,
    paddingHorizontal: 14,
    minHeight: SPACING.minTouch,
    color: COLORS.label,
    fontSize: 17,
  },
  codeInput: {
    fontFamily: FONT_FAMILY,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 12,
    paddingHorizontal: 16,
    minHeight: 58,
    color: COLORS.systemBlue,
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: 4,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  errorText: {
    ...TYPE.footnote,
    color: COLORS.systemRed,
    textAlign: "center",
  },
});
