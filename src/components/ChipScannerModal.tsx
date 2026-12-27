import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  adjustChipCount,
  calculateChipTotal,
  calculateTotalChipCount,
  CHIP_COLOR_META,
  CHIP_COLORS,
  DEFAULT_CHIP_DENOMINATIONS,
  EMPTY_CHIP_COUNTS,
  formatChipBreakdown,
  type ChipColor,
  type ChipCounts,
  type ChipDenominations,
} from "../lib/chipCounter";
import { invokeCountChipsEdge, isSupabaseConfigured } from "../lib/supabase";
import { COLORS } from "../theme";

interface ChipScannerModalProps {
  visible: boolean;
  playerName: string;
  currentStack: number;
  onClose: () => void;
  onApplyStack: (total: number) => void;
}

export function ChipScannerModal({
  visible,
  playerName,
  currentStack,
  onClose,
  onApplyStack,
}: ChipScannerModalProps) {
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [counts, setCounts] = useState<ChipCounts>({ ...EMPTY_CHIP_COUNTS });
  const [denominations, setDenominations] = useState<ChipDenominations>({
    ...DEFAULT_CHIP_DENOMINATIONS,
  });
  const [editingDenoms, setEditingDenoms] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setPhotoUri(null);
      setCounts({ ...EMPTY_CHIP_COUNTS });
      setAiNote(null);
      setScanning(false);
    }
  }, [visible]);

  const totalValue = calculateChipTotal(counts, denominations);
  const totalChips = calculateTotalChipCount(counts);

  const runVisionCount = async (base64?: string | null, mimeType?: string) => {
    if (!base64) {
      setAiNote("Photo loaded — tap the color steppers below to verify your stack in 2 seconds.");
      return;
    }
    if (!isSupabaseConfigured) {
      setAiNote(
        "Photo loaded in Local Demo mode — tap color steppers below (or connect Supabase + Vision key for auto-count).",
      );
      return;
    }
    setScanning(true);
    setAiNote("Scanning chip colors with Vision AI...");
    try {
      const result = await invokeCountChipsEdge(base64, mimeType || "image/jpeg");
      if (result?.counts) {
        setCounts(result.counts);
        setAiNote(result.note || "AI estimate filled — adjust any color below.");
      } else {
        setAiNote(
          result?.note ||
            "Photo captured — tap the quick color steppers below to tally your stack.",
        );
      }
    } finally {
      setScanning(false);
    }
  };

  const handleCapture = async (source: "camera" | "library") => {
    try {
      if (source === "camera") {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setAiNote("Camera permission not granted — try picking a photo or use the steppers.");
          return;
        }
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          quality: 0.6,
          base64: true,
        });
        if (!result.canceled && result.assets[0]) {
          const asset = result.assets[0];
          setPhotoUri(asset.uri);
          await runVisionCount(asset.base64, asset.mimeType ?? "image/jpeg");
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setAiNote("Photo library permission not granted — use the quick steppers below.");
          return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 0.6,
          base64: true,
        });
        if (!result.canceled && result.assets[0]) {
          const asset = result.assets[0];
          setPhotoUri(asset.uri);
          await runVisionCount(asset.base64, asset.mimeType ?? "image/jpeg");
        }
      }
    } catch {
      setAiNote("Could not open camera on this device — use the quick chip steppers below.");
    }
  };

  const handleStep = (color: ChipColor, delta: number) => {
    setCounts((prev) => adjustChipCount(prev, color, delta));
  };

  const handleDenomChange = (color: ChipColor, raw: string) => {
    const parsed = Number.parseInt(raw.replace(/[^0-9]/g, ""), 10);
    setDenominations((prev) => ({
      ...prev,
      [color]: Number.isFinite(parsed) && parsed > 0 ? parsed : 1,
    }));
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Scan Chip Stack</Text>
              <Text style={styles.subtitle}>
                {playerName} · Current stack: {currentStack.toLocaleString()}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {/* Photo Capture Buttons */}
            <View style={styles.captureRow}>
              <Pressable onPress={() => handleCapture("camera")} style={styles.captureBtn}>
                <Ionicons name="camera" size={18} color={COLORS.emerald} />
                <Text style={styles.captureBtnText}>Take Photo</Text>
              </Pressable>
              <Pressable onPress={() => handleCapture("library")} style={styles.captureBtn}>
                <Ionicons name="images-outline" size={18} color={COLORS.sky} />
                <Text style={styles.captureBtnText}>Pick Photo</Text>
              </Pressable>
            </View>

            {photoUri ? (
              <View style={styles.photoBox}>
                <Image source={{ uri: photoUri }} style={styles.photoPreview} resizeMode="cover" />
              </View>
            ) : null}

            {scanning ? (
              <View style={styles.aiBanner}>
                <ActivityIndicator size="small" color={COLORS.emerald} />
                <Text style={styles.aiBannerText}>{aiNote}</Text>
              </View>
            ) : aiNote ? (
              <View style={styles.aiBanner}>
                <Ionicons name="sparkles-outline" size={16} color={COLORS.sky} />
                <Text style={styles.aiBannerText}>{aiNote}</Text>
              </View>
            ) : null}

            {/* Live Total Card */}
            <View style={styles.totalCard}>
              <View>
                <Text style={styles.totalLabel}>CALCULATED STACK</Text>
                <Text style={styles.totalValue}>{totalValue.toLocaleString()}</Text>
                <Text style={styles.totalSub}>
                  {totalChips} chips · {formatChipBreakdown(counts, denominations)}
                </Text>
              </View>
              <View style={styles.totalActions}>
                <Pressable
                  onPress={() => setEditingDenoms((v) => !v)}
                  style={styles.denomToggle}
                >
                  <Ionicons name="options-outline" size={14} color={COLORS.textSecondary} />
                  <Text style={styles.denomToggleText}>
                    {editingDenoms ? "Done" : "Values"}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setCounts({ ...EMPTY_CHIP_COUNTS })}
                  style={styles.clearBtn}
                >
                  <Text style={styles.clearBtnText}>Reset</Text>
                </Pressable>
              </View>
            </View>

            {/* Fast Color-Chip Steppers */}
            <View style={styles.stepperList}>
              {CHIP_COLORS.map((color) => {
                const meta = CHIP_COLOR_META[color];
                const count = counts[color];
                const denom = denominations[color];
                return (
                  <View key={color} style={styles.chipRow}>
                    <View style={styles.chipIdentity}>
                      <View
                        style={[
                          styles.chipDisc,
                          { backgroundColor: meta.fill, borderColor: meta.ring },
                        ]}
                      >
                        <Text style={[styles.chipDiscText, { color: meta.text }]}>
                          {denom}
                        </Text>
                      </View>
                      <View>
                        <Text style={styles.chipName}>{meta.label}</Text>
                        {editingDenoms ? (
                          <TextInput
                            value={String(denom)}
                            onChangeText={(t) => handleDenomChange(color, t)}
                            keyboardType="number-pad"
                            style={styles.denomInput}
                          />
                        ) : (
                          <Text style={styles.chipSub}>
                            {count} × {denom} = {(count * denom).toLocaleString()}
                          </Text>
                        )}
                      </View>
                    </View>

                    <View style={styles.stepBtns}>
                      <Pressable
                        onPress={() => handleStep(color, -1)}
                        style={styles.stepBtnMinus}
                      >
                        <Text style={styles.stepBtnMinusText}>-1</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleStep(color, 1)}
                        style={styles.stepBtn}
                      >
                        <Text style={styles.stepBtnText}>+1</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleStep(color, 5)}
                        style={styles.stepBtn}
                      >
                        <Text style={styles.stepBtnText}>+5</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleStep(color, 10)}
                        style={styles.stepBtnAccent}
                      >
                        <Text style={styles.stepBtnAccentText}>+10</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>

            <Pressable
              onPress={() => {
                onApplyStack(totalValue);
                onClose();
              }}
              disabled={totalValue <= 0}
              style={[styles.applyBtn, totalValue <= 0 && styles.disabledBtn]}
            >
              <Ionicons name="checkmark-circle" size={18} color="#052E16" />
              <Text style={styles.applyBtnText}>
                Apply {totalValue.toLocaleString()} to Final Stack
              </Text>
            </Pressable>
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
    maxHeight: "92%",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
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
  body: {
    gap: 12,
    paddingBottom: 12,
  },
  captureRow: {
    flexDirection: "row",
    gap: 10,
  },
  captureBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    borderRadius: 12,
    paddingVertical: 12,
  },
  captureBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  photoBox: {
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    height: 150,
    backgroundColor: COLORS.surfaceSubtle,
  },
  photoPreview: {
    width: "100%",
    height: "100%",
  },
  aiBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.skySoft,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.3)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  aiBannerText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
  },
  totalCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.emerald,
    padding: 14,
    gap: 10,
  },
  totalLabel: {
    color: COLORS.emerald,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  totalValue: {
    color: COLORS.text,
    fontSize: 30,
    fontWeight: "900",
    marginTop: 2,
  },
  totalSub: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 3,
    maxWidth: 220,
  },
  totalActions: {
    gap: 6,
    alignItems: "flex-end",
  },
  denomToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  denomToggleText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700",
  },
  clearBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.crimsonSoft,
  },
  clearBtnText: {
    color: COLORS.crimson,
    fontSize: 11,
    fontWeight: "700",
  },
  stepperList: {
    gap: 8,
  },
  chipRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    gap: 8,
  },
  chipIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  chipDisc: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 3,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
  },
  chipDiscText: {
    fontSize: 11,
    fontWeight: "900",
  },
  chipName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
  },
  chipSub: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "600",
  },
  denomInput: {
    marginTop: 2,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.emerald,
    borderRadius: 6,
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 2,
    width: 64,
  },
  stepBtns: {
    flexDirection: "row",
    gap: 5,
  },
  stepBtnMinus: {
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stepBtnMinusText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "800",
  },
  stepBtn: {
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
  },
  stepBtnText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "800",
  },
  stepBtnAccent: {
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.emerald,
  },
  stepBtnAccentText: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: "800",
  },
  applyBtn: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.emerald,
    borderRadius: 13,
    paddingVertical: 14,
  },
  applyBtnText: {
    color: "#052E16",
    fontSize: 15,
    fontWeight: "800",
  },
  disabledBtn: {
    opacity: 0.4,
  },
});
