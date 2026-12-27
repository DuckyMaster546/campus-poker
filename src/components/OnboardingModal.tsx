import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { CAMPUS_IDS, CAMPUS_META, COLORS, type CampusId } from "../theme";

export function OnboardingModal({
  visible,
  initialName,
  initialCampus,
  onComplete,
}: {
  visible: boolean;
  initialName: string;
  initialCampus: CampusId;
  onComplete: (name: string, campus: CampusId) => void;
}) {
  const [step, setStep] = useState<0 | 1>(0);
  const [name, setName] = useState(initialName);
  const [campus, setCampus] = useState<CampusId>(initialCampus);

  useEffect(() => {
    if (visible) {
      setStep(0);
      setName(initialName);
      setCampus(initialCampus);
    }
  }, [visible, initialName, initialCampus]);

  const finish = () => onComplete(name.trim() || "Daksh", campus);

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.dots}>
              <View style={[styles.dot, step === 0 && styles.dotActive]} />
              <View style={[styles.dot, step === 1 && styles.dotActive]} />
            </View>
            <Pressable onPress={finish} hitSlop={10}>
              <Text style={styles.skipText}>Skip</Text>
            </Pressable>
          </View>

          {step === 0 ? (
            <View style={styles.body}>
              <View style={styles.iconCircle}>
                <Ionicons name="videocam" size={30} color={COLORS.emerald} />
              </View>
              <Text style={styles.title}>Film the table.{"\n"}Reveal the cards.</Text>
              <Text style={styles.subtitle}>
                Pick your name & university tag to join dorm games and tourneys.
              </Text>

              <Text style={styles.fieldLabel}>YOUR NAME</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. Daksh"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
                maxLength={24}
              />

              <Text style={styles.fieldLabel}>UNIVERSITY TAG</Text>
              <View style={styles.campusGrid}>
                {CAMPUS_IDS.map((id) => {
                  const meta = CAMPUS_META[id];
                  const active = campus === id;
                  return (
                    <Pressable
                      key={id}
                      onPress={() => setCampus(id)}
                      style={[
                        styles.campusChip,
                        active && {
                          borderColor: meta.accent,
                          backgroundColor: meta.badgeBg,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.campusChipText,
                          active && { color: meta.accent },
                        ]}
                      >
                        {meta.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable onPress={() => setStep(1)} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Next</Text>
                <Ionicons name="arrow-forward" size={18} color="#042319" />
              </Pressable>
            </View>
          ) : (
            <View style={styles.body}>
              <Text style={styles.title}>How it works</Text>
              <Text style={styles.subtitle}>
                Zero spreadsheets. Just camera + private hole cards.
              </Text>

              <View style={styles.stepList}>
                <View style={styles.stepItem}>
                  <View style={styles.stepNum}>
                    <Text style={styles.stepNumText}>1</Text>
                  </View>
                  <Text style={styles.stepText}>
                    Prop one phone to film the table.
                  </Text>
                </View>

                <View style={styles.stepItem}>
                  <View style={styles.stepNum}>
                    <Text style={styles.stepNumText}>2</Text>
                  </View>
                  <Text style={styles.stepText}>
                    Friends scan QR & tap their 2 private cards.
                  </Text>
                </View>

                <View style={styles.stepItem}>
                  <View style={styles.stepNum}>
                    <Text style={styles.stepNumText}>3</Text>
                  </View>
                  <Text style={styles.stepText}>
                    AI logs the hand, reveals who won, and makes the clip.
                  </Text>
                </View>
              </View>

              <Pressable onPress={finish} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Let's Play</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(5, 8, 12, 0.9)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: COLORS.surface,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 24,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  dots: {
    flexDirection: "row",
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.borderBright,
  },
  dotActive: {
    width: 24,
    backgroundColor: COLORS.emerald,
  },
  skipText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "700",
  },
  body: {
    gap: 14,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: COLORS.emeraldSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 33,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  fieldLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginTop: 4,
  },
  input: {
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
  },
  campusGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  campusChip: {
    width: "48%",
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: "center",
  },
  campusChipText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
  stepList: {
    gap: 14,
    marginVertical: 8,
  },
  stepItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  stepNum: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumText: {
    color: "#042319",
    fontSize: 15,
    fontWeight: "900",
  },
  stepText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 20,
  },
  primaryBtn: {
    marginTop: 8,
    backgroundColor: COLORS.emerald,
    borderRadius: 16,
    paddingVertical: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnText: {
    color: "#042319",
    fontSize: 16,
    fontWeight: "900",
  },
});
