import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import QRCode from "qrcode";
import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { formatJoinCode, normalizeJoinCode } from "../lib/supabase";
import type { JoinTableResult } from "../state/AppStateContext";
import { CAMPUS_META, COLORS } from "../theme";
import type { PokerSession } from "../types";

interface TableJoinModalProps {
  visible: boolean;
  session: PokerSession;
  syncMode: "live" | "local";
  realtimeConnected: boolean;
  defaultPlayerName: string;
  onClose: () => void;
  onJoinTable: (code: string, playerName: string) => Promise<JoinTableResult>;
}

function buildQrSvgPath(value: string): { size: number; path: string } {
  const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const parts: string[] = [];

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (data[row * size + col]) {
        parts.push(`M${col} ${row}h1v1h-1z`);
      }
    }
  }
  return { size, path: parts.join("") };
}

export function TableJoinModal({
  visible,
  session,
  syncMode,
  realtimeConnected,
  defaultPlayerName,
  onClose,
  onJoinTable,
}: TableJoinModalProps) {
  const [mode, setMode] = useState<"host" | "join">("host");
  const [codeInput, setCodeInput] = useState("");
  const [playerName, setPlayerName] = useState(defaultPlayerName);
  const [copied, setCopied] = useState(false);
  const [joining, setJoining] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const cleanCode = normalizeJoinCode(session.joinCode || "UCL482");
  const displayCode = formatJoinCode(cleanCode);
  const deepLink = `campuspoker://join/${cleanCode}`;
  const campus = CAMPUS_META[session.campus];

  const qrMatrix = useMemo(() => buildQrSvgPath(deepLink), [deepLink]);

  // Pre-fill the join name with the handle saved during onboarding.
  useEffect(() => {
    if (visible && defaultPlayerName) {
      setPlayerName((prev) => (prev.trim() ? prev : defaultPlayerName));
    }
  }, [visible, defaultPlayerName]);

  const handleCopy = async () => {
    await Clipboard.setStringAsync(
      `Join my ${campus.name} Campus Poker table "${session.title}"! Code: ${displayCode} (${deepLink})`,
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleShare = async () => {
    await Share.share({
      message: `Join "${session.title}" at ${session.location} on Campus Poker!\nTable Code: ${displayCode}\nLink: ${deepLink}`,
    }).catch(() => {});
  };

  const handleJoinSubmit = async () => {
    setJoining(true);
    setStatusMsg(null);
    try {
      const res = await onJoinTable(codeInput, playerName);
      setStatusMsg({ ok: res.ok, text: res.message });
      if (res.ok) {
        setTimeout(() => {
          setCodeInput("");
          setStatusMsg(null);
          onClose();
        }, 900);
      }
    } finally {
      setJoining(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Table QR &amp; Join Code</Text>
              <Text style={styles.subtitle}>
                {syncMode === "live"
                  ? realtimeConnected
                    ? "Live Sync Connected · Supabase Realtime"
                    : "Live Sync Ready · Supabase Postgres"
                  : "Local Demo Mode · Connect Supabase for cross-phone sync"}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.segment}>
            <Pressable
              onPress={() => {
                setMode("host");
                setStatusMsg(null);
              }}
              style={[styles.segBtn, mode === "host" && styles.segBtnActive]}
            >
              <Ionicons
                name="qr-code-outline"
                size={16}
                color={mode === "host" ? "#052E16" : COLORS.textSecondary}
              />
              <Text style={[styles.segText, mode === "host" && styles.segTextActive]}>
                Host Table QR
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setMode("join");
                setStatusMsg(null);
              }}
              style={[styles.segBtn, mode === "join" && styles.segBtnActive]}
            >
              <Ionicons
                name="enter-outline"
                size={16}
                color={mode === "join" ? "#052E16" : COLORS.textSecondary}
              />
              <Text style={[styles.segText, mode === "join" && styles.segTextActive]}>
                Join a Table
              </Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {mode === "host" ? (
              <>
                <View style={styles.qrCard}>
                  <Text style={styles.tableTitle}>{session.title}</Text>
                  <Text style={styles.tableMeta}>
                    {campus.name} · {session.location}
                  </Text>

                  <View style={styles.qrFrame}>
                    <Svg
                      width={196}
                      height={196}
                      viewBox={`-2 -2 ${qrMatrix.size + 4} ${qrMatrix.size + 4}`}
                    >
                      <Rect
                        x={-2}
                        y={-2}
                        width={qrMatrix.size + 4}
                        height={qrMatrix.size + 4}
                        fill="#FFFFFF"
                      />
                      <Path d={qrMatrix.path} fill="#0A0F14" />
                    </Svg>
                  </View>

                  <Text style={styles.codeLabel}>TABLE CODE</Text>
                  <Text style={styles.codeBig}>{displayCode}</Text>
                  <Text style={styles.deepLink}>{deepLink}</Text>
                </View>

                <Text style={styles.hint}>
                  Friends scan or enter {displayCode} to seat themselves, tap their own +Rebuy,
                  enter their final stack, and drop highlights into this session.
                </Text>

                <View style={styles.actionRow}>
                  <Pressable onPress={handleCopy} style={styles.secondaryBtn}>
                    <Ionicons
                      name={copied ? "checkmark-circle" : "copy-outline"}
                      size={17}
                      color={copied ? COLORS.emerald : COLORS.text}
                    />
                    <Text style={styles.secondaryBtnText}>
                      {copied ? "Copied!" : "Copy Code"}
                    </Text>
                  </Pressable>
                  <Pressable onPress={handleShare} style={styles.primaryBtn}>
                    <Ionicons name="share-social-outline" size={17} color="#052E16" />
                    <Text style={styles.primaryBtnText}>Share Invite</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.label}>6-Character Table Code</Text>
                <TextInput
                  value={codeInput}
                  onChangeText={(t) => setCodeInput(t.toUpperCase())}
                  placeholder="e.g. UCL-482"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="characters"
                  maxLength={7}
                  style={[styles.input, styles.codeInput]}
                />

                <Text style={styles.label}>Your Display Name</Text>
                <TextInput
                  value={playerName}
                  onChangeText={setPlayerName}
                  placeholder="e.g. Jordan"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />

                <Pressable
                  onPress={() => setCodeInput(displayCode)}
                  style={styles.quickFill}
                >
                  <Ionicons name="sparkles-outline" size={14} color={COLORS.sky} />
                  <Text style={styles.quickFillText}>
                    Quick-fill current table ({displayCode}) to test QR join
                  </Text>
                </Pressable>

                {statusMsg ? (
                  <View
                    style={[
                      styles.feedbackBanner,
                      statusMsg.ok ? styles.feedbackOk : styles.feedbackErr,
                    ]}
                  >
                    <Text
                      style={[
                        styles.feedbackText,
                        { color: statusMsg.ok ? COLORS.emerald : COLORS.crimson },
                      ]}
                    >
                      {statusMsg.text}
                    </Text>
                  </View>
                ) : null}

                <Pressable
                  onPress={handleJoinSubmit}
                  disabled={joining || normalizeJoinCode(codeInput).length < 6 || !playerName.trim()}
                  style={[
                    styles.joinSubmitBtn,
                    (joining || normalizeJoinCode(codeInput).length < 6 || !playerName.trim()) &&
                      styles.disabledBtn,
                  ]}
                >
                  <Ionicons name="checkmark-done" size={18} color="#052E16" />
                  <Text style={styles.primaryBtnText}>
                    {joining ? "Joining Table..." : "Take a Seat"}
                  </Text>
                </Pressable>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(3, 7, 12, 0.8)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: COLORS.borderBright,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 24,
    maxHeight: "90%",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 14,
  },
  title: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "800",
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  segment: {
    flexDirection: "row",
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 6,
    marginBottom: 14,
  },
  segBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  segBtnActive: {
    backgroundColor: COLORS.emerald,
  },
  segText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "700",
  },
  segTextActive: {
    color: "#052E16",
  },
  body: {
    gap: 12,
    paddingBottom: 12,
  },
  qrCard: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    padding: 18,
    alignItems: "center",
    gap: 8,
  },
  tableTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center",
  },
  tableMeta: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  qrFrame: {
    backgroundColor: "#FFFFFF",
    padding: 10,
    borderRadius: 16,
    marginVertical: 8,
  },
  codeLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  codeBig: {
    color: COLORS.emerald,
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: 3,
  },
  deepLink: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "600",
  },
  hint: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    borderRadius: 12,
    paddingVertical: 13,
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
  },
  primaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.emerald,
    borderRadius: 12,
    paddingVertical: 13,
  },
  primaryBtnText: {
    color: "#052E16",
    fontSize: 14,
    fontWeight: "800",
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  input: {
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    color: COLORS.text,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  codeInput: {
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 3,
    textAlign: "center",
  },
  quickFill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: COLORS.skySoft,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.3)",
  },
  quickFillText: {
    color: COLORS.sky,
    fontSize: 12,
    fontWeight: "700",
  },
  feedbackBanner: {
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
  },
  feedbackOk: {
    backgroundColor: COLORS.emeraldSoft,
    borderColor: COLORS.emerald,
  },
  feedbackErr: {
    backgroundColor: COLORS.crimsonSoft,
    borderColor: COLORS.crimson,
  },
  feedbackText: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  joinSubmitBtn: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.emerald,
    borderRadius: 13,
    paddingVertical: 14,
  },
  disabledBtn: {
    opacity: 0.45,
  },
});
