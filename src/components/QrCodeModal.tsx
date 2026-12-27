import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import QRCode from "qrcode";
import React, { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { formatJoinCode, normalizeJoinCode } from "../lib/supabase";
import { COLORS } from "../theme";
import type { LiveTable } from "../types";
import { UniversityBadge } from "./UniversityBadge";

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

export function QrCodeModal({
  visible,
  table,
  onClose,
}: {
  visible: boolean;
  table: LiveTable;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const cleanCode = normalizeJoinCode(table.joinCode);
  const displayCode = formatJoinCode(cleanCode);
  const deepLink = `campuspoker://join/${cleanCode}`;
  const qr = useMemo(() => buildQrSvgPath(deepLink), [deepLink]);

  const handleCopy = async () => {
    await Clipboard.setStringAsync(displayCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleShare = async () => {
    await Share.share({
      message: `Join my Campus Poker ${table.mode === "tourney" ? "Tourney" : "Table"} "${table.title}"!\nCode: ${displayCode}\nScan or enter code to lock your 2 private cards.`,
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.title}>{table.title}</Text>
              <View style={styles.subRow}>
                <UniversityBadge campus={table.campus} size="xs" />
                <Text style={styles.subText}>
                  Friends scan & lock their 2 private cards
                </Text>
              </View>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.qrFrame}>
            <Svg
              width={210}
              height={210}
              viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`}
            >
              <Rect
                x={-2}
                y={-2}
                width={qr.size + 4}
                height={qr.size + 4}
                fill="#FFFFFF"
                rx={2}
              />
              <Path d={qr.path} fill="#0A0F14" />
            </Svg>
          </View>

          <Text style={styles.codeLabel}>TABLE CODE</Text>
          <Text style={styles.codeValue}>{displayCode}</Text>

          <View style={styles.actions}>
            <Pressable onPress={handleCopy} style={styles.secondaryBtn}>
              <Ionicons
                name={copied ? "checkmark" : "copy-outline"}
                size={16}
                color={COLORS.text}
              />
              <Text style={styles.secondaryText}>
                {copied ? "Copied" : "Copy Code"}
              </Text>
            </Pressable>
            <Pressable onPress={handleShare} style={styles.primaryBtn}>
              <Ionicons name="share-outline" size={16} color="#042319" />
              <Text style={styles.primaryText}>Share Invite</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(5, 8, 12, 0.85)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 22,
    alignItems: "center",
  },
  header: {
    width: "100%",
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 18,
  },
  title: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "900",
  },
  subRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  subText: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  qrFrame: {
    padding: 14,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    marginBottom: 16,
  },
  codeLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  codeValue: {
    color: COLORS.emerald,
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: 3,
    marginTop: 2,
    marginBottom: 18,
  },
  actions: {
    width: "100%",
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
    borderRadius: 14,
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
    gap: 6,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: COLORS.emerald,
  },
  primaryText: {
    color: "#042319",
    fontSize: 14,
    fontWeight: "900",
  },
});
