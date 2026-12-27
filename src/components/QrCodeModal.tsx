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
import { formatJoinCode } from "../lib/supabase";
import { COLORS, FONT_FAMILY, SPACING, TYPE } from "../theme";
import type { LiveTable } from "../types";
import { UniversityBadge } from "./UniversityBadge";

function buildQrSvgPath(value: string): { size: number; path: string } {
  const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const segments: string[] = [];

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (data[row * size + col]) {
        segments.push(`M${col},${row}h1v1h-1z`);
      }
    }
  }
  return { size, path: segments.join("") };
}

export function QrCodeModal({
  visible,
  table,
  onClose,
}: {
  visible: boolean;
  table: LiveTable | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const displayCode = table ? formatJoinCode(table.joinCode) : "";
  const qrPayload = table ? `campuspoker://join/${table.joinCode}` : "";
  const qr = useMemo(
    () => (qrPayload ? buildQrSvgPath(qrPayload) : { size: 21, path: "" }),
    [qrPayload],
  );

  if (!table) return null;

  const handleCopy = async () => {
    await Clipboard.setStringAsync(displayCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleShare = async () => {
    await Share.share({
      message: `Join "${table.title}" on Campus Poker — Table Code: ${displayCode}. Tap your 2 private hole cards before we reveal!`,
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
          <View style={styles.grabberWrap}>
            <View style={styles.grabber} />
          </View>

          <View style={styles.navBar}>
            <View style={styles.navSide} />
            <Text style={styles.navTitle}>Table QR Code</Text>
            <View style={[styles.navSide, { alignItems: "flex-end" }]}>
              <Pressable onPress={onClose} style={styles.navBtn}>
                <Text style={styles.navDoneText}>Done</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.body}>
            <View style={styles.titleBlock}>
              <Text style={styles.tableTitle} numberOfLines={1}>
                {table.title}
              </Text>
              <View style={styles.subRow}>
                <UniversityBadge campus={table.campus} size="xs" />
                <Text style={styles.subText}>
                  Scan to join & lock 2 private cards
                </Text>
              </View>
            </View>

            <View style={styles.qrFrame}>
              <Svg
                width={208}
                height={208}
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
                <Path d={qr.path} fill="#000000" />
              </Svg>
            </View>

            <View style={styles.codeBlock}>
              <Text style={styles.codeLabel}>TABLE CODE</Text>
              <Text style={styles.codeValue}>{displayCode}</Text>
            </View>

            <View style={styles.actions}>
              <Pressable
                onPress={handleCopy}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Ionicons
                  name={copied ? "checkmark" : "copy-outline"}
                  size={18}
                  color={COLORS.systemBlue}
                />
                <Text style={styles.secondaryText}>
                  {copied ? "Copied" : "Copy Code"}
                </Text>
              </Pressable>
              <Pressable
                onPress={handleShare}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Ionicons name="share-outline" size={18} color="#FFFFFF" />
                <Text style={styles.primaryText}>Share Invite</Text>
              </Pressable>
            </View>
          </View>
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
    paddingBottom: 28,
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
  body: {
    paddingHorizontal: SPACING.sheet,
    paddingTop: 20,
    alignItems: "center",
    gap: 18,
  },
  titleBlock: {
    alignItems: "center",
    gap: 6,
  },
  tableTitle: {
    ...TYPE.title3,
  },
  subRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  subText: {
    ...TYPE.footnote,
  },
  qrFrame: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
  },
  codeBlock: {
    alignItems: "center",
    gap: 2,
  },
  codeLabel: {
    ...TYPE.sectionHeader,
    fontSize: 12,
  },
  codeValue: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 32,
    fontWeight: "700",
    letterSpacing: 3,
    fontVariant: ["tabular-nums"],
  },
  actions: {
    width: "100%",
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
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
