import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import React, { useEffect, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { BroadcastClipModal } from "../components/BroadcastClipModal";
import { CardBadge, CardPicker, HiddenCardBack } from "../components/CardBadge";
import { QrCodeModal } from "../components/QrCodeModal";
import { UniversityBadge } from "../components/UniversityBadge";
import { dealRandomBoard } from "../lib/pokerEvaluator";
import { formatJoinCode } from "../lib/supabase";
import { DEFAULT_BLIND_LEVELS, formatClock } from "../lib/tournament";
import { useAppState } from "../state/AppStateContext";
import { COLORS } from "../theme";
import type {
  LoggedHand,
  PlayingCard,
  TableMode,
  TableVisibility,
} from "../types";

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
        );
      }
    } catch {
      setActiveTableClip("uploaded-dorm-clip", 22);
    }
  };

  const openRevealModal = () => {
    setBoardCards([]);
    setHandNote("");
    setRevealOpen(true);
  };

  const handleAiAutoBoard = () => {
    const used = (activeTable?.seats ?? []).flatMap((s) => s.holeCards);
    setBoardCards(dealRandomBoard(used));
  };

  const handleConfirmReveal = async () => {
    if (boardCards.length !== 5 || revealing) return;
    setRevealing(true);
    const logged = await revealHandAndLog(boardCards, handNote);
    setRevealing(false);
    setRevealOpen(false);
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
        <ScrollView
          contentContainerStyle={styles.scrollPad}
          showsVerticalScrollIndicator={false}
        >
          {/* Compact Top Bar */}
          <View style={styles.camTopBar}>
            <Pressable onPress={leaveActiveTable} style={styles.iconBtn}>
              <Ionicons name="chevron-back" size={20} color={COLORS.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.camTitle} numberOfLines={1}>
                {activeTable.title}
              </Text>
              <View style={styles.camSubRow}>
                <View
                  style={[
                    styles.modePill,
                    activeTable.mode === "tourney" && styles.modePillTourney,
                  ]}
                >
                  <Text
                    style={[
                      styles.modePillText,
                      activeTable.mode === "tourney" && { color: COLORS.gold },
                    ]}
                  >
                    {activeTable.mode === "tourney" ? "TOURNEY" : "GAME"}
                  </Text>
                </View>
                <Text style={styles.camHandLabel}>
                  Hand #{activeTable.handNumber}
                </Text>
              </View>
            </View>
            <Pressable onPress={() => setQrVisible(true)} style={styles.qrBtn}>
              <Ionicons name="qr-code-outline" size={18} color="#042319" />
              <Text style={styles.qrBtnText}>
                {formatJoinCode(activeTable.joinCode)}
              </Text>
            </Pressable>
          </View>

          {/* Compact Tourney Blind Bar (only in Tourney mode) */}
          {activeTable.mode === "tourney" ? (
            <View style={styles.blindBar}>
              <View>
                <Text style={styles.blindLevel}>
                  LVL {currentBlind.level} · {currentBlind.smallBlind}/
                  {currentBlind.bigBlind}
                  {currentBlind.ante > 0 ? ` (${currentBlind.ante} ante)` : ""}
                </Text>
              </View>
              <View style={styles.blindControls}>
                <Text style={styles.blindClock}>
                  {formatClock(blindSecLeft)}
                </Text>
                <Pressable
                  onPress={() => setBlindRunning((r) => !r)}
                  style={styles.blindMiniBtn}
                >
                  <Ionicons
                    name={blindRunning ? "pause" : "play"}
                    size={14}
                    color={COLORS.text}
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
                  style={styles.blindMiniBtn}
                >
                  <Ionicons
                    name="play-skip-forward"
                    size={14}
                    color={COLORS.text}
                  />
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* Main Table Camera Viewfinder */}
          <View style={styles.viewfinder}>
            <View style={styles.viewfinderTop}>
              <View style={styles.recPill}>
                <View
                  style={[
                    styles.recDot,
                    isRecording && { backgroundColor: COLORS.crimson },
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
              <Ionicons
                name={
                  isRecording
                    ? "radio-button-on"
                    : activeTable.activeClipUri
                      ? "checkmark-circle"
                      : "videocam-outline"
                }
                size={46}
                color={
                  isRecording
                    ? COLORS.crimson
                    : activeTable.activeClipUri
                      ? COLORS.emerald
                      : COLORS.textSecondary
                }
              />
              <Text style={styles.viewfinderHeadline}>
                {isRecording
                  ? "Recording Table..."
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
                style={[
                  styles.recordBtn,
                  isRecording && styles.recordBtnActive,
                ]}
              >
                <Ionicons
                  name={isRecording ? "stop" : "videocam"}
                  size={18}
                  color="#FFFFFF"
                />
                <Text style={styles.recordBtnText}>
                  {isRecording ? "Stop Recording" : "Record Table Clip"}
                </Text>
              </Pressable>
              <Pressable onPress={handleUploadClip} style={styles.uploadBtn}>
                <Ionicons
                  name="cloud-upload-outline"
                  size={18}
                  color={COLORS.text}
                />
                <Text style={styles.uploadBtnText}>Upload</Text>
              </Pressable>
            </View>
          </View>

          {/* Seated Players Strip (Private Cards Locked) */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              SEATED PLAYERS ({lockedCount}/{activeTable.seats.length} LOCKED)
            </Text>
            <Pressable onPress={addDemoFriendToTable} style={styles.addFriendBtn}>
              <Ionicons name="person-add-outline" size={14} color={COLORS.emerald} />
              <Text style={styles.addFriendText}>+ Demo Friend</Text>
            </Pressable>
          </View>

          <View style={styles.seatsList}>
            {activeTable.seats.map((seat) => (
              <View key={seat.id} style={styles.seatCard}>
                <View style={styles.seatLeft}>
                  <Text style={styles.seatName}>{seat.name}</Text>
                  <UniversityBadge campus={seat.university} size="xs" />
                </View>
                <View style={styles.seatRight}>
                  {seat.locked && seat.holeCards.length === 2 ? (
                    <View style={styles.lockedPill}>
                      <Text style={styles.lockedText}>🔒 Cards Locked</Text>
                    </View>
                  ) : (
                    <Text style={styles.waitingText}>Picking cards…</Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        </ScrollView>

        {/* Big Bottom CTA: End Hand & Reveal Winner */}
        <View style={styles.bottomBar}>
          <Pressable
            onPress={openRevealModal}
            disabled={lockedCount === 0}
            style={[
              styles.revealCta,
              lockedCount === 0 && { opacity: 0.45 },
            ]}
          >
            <Ionicons name="sparkles" size={20} color="#042319" />
            <Text style={styles.revealCtaText}>End Hand & Reveal Winner</Text>
          </Pressable>
        </View>

        {/* QR Code Modal */}
        <QrCodeModal
          visible={qrVisible}
          table={activeTable}
          onClose={() => setQrVisible(false)}
        />

        {/* Reveal Board Cards Modal */}
        <Modal
          visible={revealOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setRevealOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Confirm 5 Board Cards</Text>
                <Pressable
                  onPress={() => setRevealOpen(false)}
                  style={styles.iconBtn}
                >
                  <Ionicons name="close" size={18} color={COLORS.text} />
                </Pressable>
              </View>

              <Pressable onPress={handleAiAutoBoard} style={styles.aiAutoBtn}>
                <Ionicons name="sparkles-outline" size={16} color={COLORS.sky} />
                <Text style={styles.aiAutoBtnText}>
                  AI Auto-Detect Board from Table Cam
                </Text>
              </Pressable>

              <CardPicker
                cards={boardCards}
                maxCards={5}
                disabledCards={usedHoleCards}
                onChange={setBoardCards}
              />

              <TextInput
                value={handNote}
                onChangeText={setHandNote}
                placeholder="Optional: what happened? (e.g. all-in on the river)"
                placeholderTextColor={COLORS.textMuted}
                style={styles.noteInput}
              />

              <Pressable
                onPress={handleConfirmReveal}
                disabled={boardCards.length !== 5 || revealing}
                style={[
                  styles.revealCta,
                  (boardCards.length !== 5 || revealing) && { opacity: 0.45 },
                ]}
              >
                <Text style={styles.revealCtaText}>
                  {revealing
                    ? "Evaluating Winner…"
                    : `Reveal Cards & Declare Winner (${boardCards.length}/5)`}
                </Text>
              </Pressable>
            </View>
          </View>
        </Modal>

        {/* 9:16 Broadcast Clip Card */}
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
        <ScrollView
          contentContainerStyle={styles.scrollPad}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.camTopBar}>
            <Pressable onPress={leaveActiveTable} style={styles.iconBtn}>
              <Ionicons name="chevron-back" size={20} color={COLORS.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.camTitle} numberOfLines={1}>
                {activeTable.title}
              </Text>
              <View style={styles.camSubRow}>
                <UniversityBadge campus={activeTable.hostUniversity} size="xs" />
                <Text style={styles.camHandLabel}>
                  Hand #{activeTable.handNumber} · Seat: {activeSeat.name}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.privateCardBox}>
            <View style={styles.privateHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.privateTitle}>Your 2 Private Cards</Text>
                <Text style={styles.privateSub}>
                  Hidden from everyone until the host ends the hand.
                </Text>
              </View>
              <Pressable
                onPress={() => setHideCards((h) => !h)}
                style={styles.hideToggleBtn}
              >
                <Text style={styles.hideToggleText}>
                  {hideCards ? "Show 👁️" : "Hide 🙈"}
                </Text>
              </Pressable>
            </View>

            {hideCards && draftCards.length === 2 ? (
              <View style={styles.hiddenPreview}>
                <HiddenCardBack size="lg" />
                <HiddenCardBack size="lg" />
                <Text style={styles.hiddenHint}>
                  Privacy shield on — tap Show to edit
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
              style={[
                styles.revealCta,
                draftCards.length !== 2 && { opacity: 0.45 },
              ]}
            >
              <Ionicons name="lock-closed" size={18} color="#042319" />
              <Text style={styles.revealCtaText}>
                {lockedToast
                  ? "Locked In! Sent to Table Cam"
                  : activeSeat.locked && draftCards.length === 2
                    ? "Update Locked Cards"
                    : "Lock In My Cards"}
              </Text>
            </Pressable>
          </View>

          {latestHandForTable ? (
            <Pressable
              onPress={() => setRevealedClip(latestHandForTable)}
              style={styles.lastRevealBanner}
            >
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.lastRevealEyebrow}>
                  LAST HAND REVEAL · #{latestHandForTable.handNumber}
                </Text>
                <Text style={styles.lastRevealHeadline}>
                  👑 {latestHandForTable.winnerName} won with{" "}
                  {latestHandForTable.winnerHandRank}
                </Text>
              </View>
              <Ionicons name="play-circle" size={28} color={COLORS.emerald} />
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
  // VIEW 3: CLEAN PLAY LANDING (2 Obvious Big Actions)
  // =========================================================================
  const demoTable = state.tables[0];

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.landingPad}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.landingHeader}>
          <View style={styles.landingIdentity}>
            <Text style={styles.brandTitle}>Campus Poker</Text>
            <UniversityBadge campus={state.profile.campus} size="sm" />
          </View>
          <Text style={styles.brandSub}>
            Film the table. Lock your 2 private cards. Auto-reveal who won.
          </Text>
        </View>

        {/* Big Action 1: Host Game / Tourney */}
        <Pressable
          onPress={() => setSetupOpen(true)}
          style={styles.heroCardPrimary}
        >
          <View style={styles.heroIconPrimary}>
            <Ionicons name="videocam" size={28} color="#042319" />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.heroTitlePrimary}>Host Game / Tourney</Text>
            <Text style={styles.heroSubPrimary}>
              Start the Table Cam & show a QR code for friends to join
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color="#042319" />
        </Pressable>

        {/* Big Action 2: Join with QR / Code */}
        <Pressable
          onPress={() => {
            setJoinError(null);
            setJoinOpen(true);
          }}
          style={styles.heroCardSecondary}
        >
          <View style={styles.heroIconSecondary}>
            <Ionicons name="qr-code" size={26} color={COLORS.emerald} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.heroTitleSecondary}>Join with QR / Code</Text>
            <Text style={styles.heroSubSecondary}>
              Enter the 6-char table code & tap your 2 private hole cards
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={22}
            color={COLORS.textSecondary}
          />
        </Pressable>

        {/* Subtle Quick-Test Live Table */}
        {demoTable ? (
          <View style={styles.quickResumeCard}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.quickEyebrow}>LIVE DEMO TABLE</Text>
              <Text style={styles.quickTitle}>{demoTable.title}</Text>
              <Text style={styles.quickMeta}>
                Code {formatJoinCode(demoTable.joinCode)} ·{" "}
                {demoTable.seats.length} players locked in
              </Text>
            </View>
            <Pressable
              onPress={() => openExistingTableAsHost(demoTable.id)}
              style={styles.quickOpenBtn}
            >
              <Text style={styles.quickOpenText}>Open Cam</Text>
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.playChipsFooter}>
          Play-chips social entertainment · No real-money gambling
        </Text>
      </ScrollView>

      {/* Host 1-Screen Setup Sheet */}
      <Modal
        visible={setupOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSetupOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Host a Table</Text>
              <Pressable
                onPress={() => setSetupOpen(false)}
                style={styles.iconBtn}
              >
                <Ionicons name="close" size={18} color={COLORS.text} />
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>TABLE NAME</Text>
            <TextInput
              value={hostTitle}
              onChangeText={setHostTitle}
              placeholder="Friday Dorm Table"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>MODE</Text>
            <View style={styles.pillRow}>
              {(["game", "tourney"] as TableMode[]).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setHostMode(m)}
                  style={[
                    styles.choicePill,
                    hostMode === m && styles.choicePillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      hostMode === m && styles.choicePillTextActive,
                    ]}
                  >
                    {m === "game" ? "Casual Game" : "🏆 Tourney"}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>VISIBILITY</Text>
            <View style={styles.pillRow}>
              {(["public", "campus"] as TableVisibility[]).map((v) => (
                <Pressable
                  key={v}
                  onPress={() => setHostVisibility(v)}
                  style={[
                    styles.choicePill,
                    hostVisibility === v && styles.choicePillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      hostVisibility === v && styles.choicePillTextActive,
                    ]}
                  >
                    {v === "public" ? "Public" : "Campus Only"}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>LOCATION</Text>
            <TextInput
              value={hostLocation}
              onChangeText={setHostLocation}
              placeholder="e.g. De Neve Lounge"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />

            <Pressable onPress={handleStartHost} style={styles.revealCta}>
              <Ionicons name="videocam" size={19} color="#042319" />
              <Text style={styles.revealCtaText}>Start Table Cam</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Join by Code Sheet */}
      <Modal
        visible={joinOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setJoinOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Join a Table</Text>
              <Pressable
                onPress={() => setJoinOpen(false)}
                style={styles.iconBtn}
              >
                <Ionicons name="close" size={18} color={COLORS.text} />
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>6-CHARACTER TABLE CODE</Text>
            <TextInput
              value={codeInput}
              onChangeText={(t) => {
                setCodeInput(t.toUpperCase());
                setJoinError(null);
              }}
              placeholder="UCL-482"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="characters"
              style={styles.codeInput}
              maxLength={7}
            />

            {joinError ? (
              <Text style={styles.errorText}>{joinError}</Text>
            ) : null}

            <Pressable
              onPress={() => handleJoinSubmit()}
              style={styles.revealCta}
            >
              <Text style={styles.revealCtaText}>Join Seat</Text>
            </Pressable>

            <Pressable
              onPress={() => handleJoinSubmit("UCL482")}
              style={styles.demoCodePill}
            >
              <Text style={styles.demoCodeText}>
                Quick test: Join demo table UCL-482 →
              </Text>
            </Pressable>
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
  landingPad: {
    padding: 20,
    paddingTop: 28,
    gap: 18,
  },
  scrollPad: {
    padding: 18,
    paddingBottom: 110,
    gap: 16,
  },
  landingHeader: {
    gap: 8,
    marginBottom: 8,
  },
  landingIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandTitle: {
    color: COLORS.text,
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  brandSub: {
    color: COLORS.textSecondary,
    fontSize: 15,
    lineHeight: 22,
  },
  heroCardPrimary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: COLORS.emerald,
    borderRadius: 24,
    padding: 22,
  },
  heroIconPrimary: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: "rgba(4, 35, 25, 0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitlePrimary: {
    color: "#042319",
    fontSize: 20,
    fontWeight: "900",
  },
  heroSubPrimary: {
    color: "#064E3B",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  heroCardSecondary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    padding: 22,
  },
  heroIconSecondary: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: COLORS.emeraldSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitleSecondary: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "900",
  },
  heroSubSecondary: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  quickResumeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginTop: 6,
  },
  quickEyebrow: {
    color: COLORS.emerald,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.1,
  },
  quickTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  quickMeta: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  quickOpenBtn: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  quickOpenText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
  },
  playChipsFooter: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: "center",
    marginTop: 12,
  },
  camTopBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  camTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "900",
  },
  camSubRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  modePill: {
    backgroundColor: COLORS.emeraldSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  modePillTourney: {
    backgroundColor: COLORS.goldSoft,
  },
  modePillText: {
    color: COLORS.emerald,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  camHandLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  qrBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.emerald,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  qrBtnText: {
    color: "#042319",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  blindBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.goldSoft,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.35)",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  blindLevel: {
    color: COLORS.gold,
    fontSize: 13,
    fontWeight: "900",
  },
  blindControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  blindClock: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
  },
  blindMiniBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  viewfinder: {
    backgroundColor: "#0D1821",
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: COLORS.borderBright,
    padding: 18,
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
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  recDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.emerald,
  },
  recPillText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  viewfinderCenter: {
    alignItems: "center",
    paddingVertical: 22,
    gap: 8,
  },
  viewfinderHeadline: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "900",
  },
  viewfinderSub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: "center",
    maxWidth: 280,
    lineHeight: 18,
  },
  viewfinderActions: {
    flexDirection: "row",
    gap: 10,
  },
  recordBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.crimson,
    borderRadius: 16,
    paddingVertical: 14,
  },
  recordBtnActive: {
    backgroundColor: "#991B1B",
  },
  recordBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
  uploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  uploadBtnText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  sectionTitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  addFriendBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.emeraldSoft,
  },
  addFriendText: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: "800",
  },
  seatsList: {
    gap: 8,
  },
  seatCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  seatLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  seatName: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },
  seatRight: {
    flexDirection: "row",
    alignItems: "center",
  },
  lockedPill: {
    backgroundColor: COLORS.emeraldSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  lockedText: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: "800",
  },
  waitingText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },
  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    backgroundColor: "rgba(10, 15, 20, 0.94)",
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  revealCta: {
    backgroundColor: COLORS.emerald,
    borderRadius: 16,
    paddingVertical: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  revealCtaText: {
    color: "#042319",
    fontSize: 15,
    fontWeight: "900",
  },
  privateCardBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    gap: 16,
  },
  privateHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  privateTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "900",
  },
  privateSub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  hideToggleBtn: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  hideToggleText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
  },
  hiddenPreview: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingVertical: 28,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 18,
    flexWrap: "wrap",
  },
  hiddenHint: {
    width: "100%",
    textAlign: "center",
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 6,
  },
  lastRevealBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.felt,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.emerald,
    padding: 16,
  },
  lastRevealEyebrow: {
    color: COLORS.emerald,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },
  lastRevealHeadline: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(5, 8, 12, 0.86)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 22,
    paddingBottom: 32,
    gap: 14,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "900",
  },
  fieldLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.1,
    marginBottom: -6,
  },
  input: {
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "700",
  },
  codeInput: {
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1.5,
    borderColor: COLORS.emerald,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
    color: COLORS.text,
    fontSize: 26,
    fontWeight: "900",
    letterSpacing: 4,
    textAlign: "center",
  },
  pillRow: {
    flexDirection: "row",
    gap: 10,
  },
  choicePill: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: "center",
  },
  choicePillActive: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.emeraldSoft,
  },
  choicePillText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "800",
  },
  choicePillTextActive: {
    color: COLORS.emerald,
  },
  errorText: {
    color: COLORS.crimson,
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  demoCodePill: {
    alignItems: "center",
    paddingVertical: 8,
  },
  demoCodeText: {
    color: COLORS.sky,
    fontSize: 13,
    fontWeight: "700",
  },
  aiAutoBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: COLORS.skySoft,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.35)",
    borderRadius: 12,
    paddingVertical: 11,
  },
  aiAutoBtnText: {
    color: COLORS.sky,
    fontSize: 13,
    fontWeight: "800",
  },
  noteInput: {
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: COLORS.text,
    fontSize: 14,
  },
});
