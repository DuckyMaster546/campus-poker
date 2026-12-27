import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  CAMPUS_IDS,
  CAMPUS_META,
  COLORS,
  FONT_FAMILY,
  SPACING,
  TYPE,
  type CampusId,
} from "../theme";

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
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {/* iOS Sheet Grabber */}
          <View style={styles.grabberWrap}>
            <View style={styles.grabber} />
          </View>

          {/* iOS Sheet Navigation Bar */}
          <View style={styles.navBar}>
            <View style={styles.navSide}>
              {step === 1 ? (
                <Pressable
                  onPress={() => setStep(0)}
                  style={styles.navBtn}
                >
                  <Ionicons
                    name="chevron-back"
                    size={20}
                    color={COLORS.systemBlue}
                  />
                  <Text style={styles.navBtnText}>Back</Text>
                </Pressable>
              ) : null}
            </View>
            <View style={styles.dots}>
              <View style={[styles.dot, step === 0 && styles.dotActive]} />
              <View style={[styles.dot, step === 1 && styles.dotActive]} />
            </View>
            <View style={[styles.navSide, { alignItems: "flex-end" }]}>
              <Pressable onPress={finish} style={styles.navBtn}>
                <Text style={styles.navBtnText}>Skip</Text>
              </Pressable>
            </View>
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollBody}
            showsVerticalScrollIndicator={false}
          >
            {step === 0 ? (
              <View style={styles.body}>
                <View style={styles.heroIcon}>
                  <Ionicons
                    name="videocam"
                    size={30}
                    color={COLORS.systemBlue}
                  />
                </View>

                <Text style={styles.title}>
                  Film the table.{"\n"}Reveal the cards.
                </Text>
                <Text style={styles.subtitle}>
                  Set your display name and university tag to host or join
                  campus games and tourneys.
                </Text>

                {/* Inset Grouped Form */}
                <View style={styles.group}>
                  <Text style={styles.sectionHeader}>YOUR NAME</Text>
                  <View style={styles.groupedBox}>
                    <TextInput
                      value={name}
                      onChangeText={setName}
                      placeholder="e.g. Daksh"
                      placeholderTextColor={COLORS.labelTertiary}
                      style={styles.input}
                      maxLength={24}
                      returnKeyType="done"
                    />
                  </View>
                </View>

                <View style={styles.group}>
                  <Text style={styles.sectionHeader}>UNIVERSITY TAG</Text>
                  <View style={styles.groupedBox}>
                    {CAMPUS_IDS.map((id, idx) => {
                      const meta = CAMPUS_META[id];
                      const active = campus === id;
                      return (
                        <React.Fragment key={id}>
                          {idx > 0 ? <View style={styles.insetDivider} /> : null}
                          <Pressable
                            onPress={() => setCampus(id)}
                            style={({ pressed }) => [
                              styles.campusRow,
                              pressed && styles.rowPressed,
                            ]}
                          >
                            <View style={styles.campusRowLeft}>
                              <View
                                style={[
                                  styles.campusDot,
                                  { backgroundColor: meta.accent },
                                ]}
                              />
                              <View>
                                <Text style={styles.campusName}>{meta.name}</Text>
                                <Text style={styles.campusFull}>
                                  {meta.fullName}
                                </Text>
                              </View>
                            </View>
                            {active ? (
                              <Ionicons
                                name="checkmark"
                                size={20}
                                color={COLORS.systemBlue}
                              />
                            ) : null}
                          </Pressable>
                        </React.Fragment>
                      );
                    })}
                  </View>
                </View>

                <Pressable
                  onPress={() => setStep(1)}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <Text style={styles.primaryBtnText}>Continue</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.body}>
                <Text style={styles.title}>How It Works</Text>
                <Text style={styles.subtitle}>
                  Zero spreadsheets. Just one Table Cam and everyone's private
                  hole cards.
                </Text>

                <View style={styles.featureList}>
                  <View style={styles.featureRow}>
                    <View
                      style={[
                        styles.featureIconBox,
                        { backgroundColor: COLORS.systemBlueTint },
                      ]}
                    >
                      <Ionicons
                        name="videocam-outline"
                        size={22}
                        color={COLORS.systemBlue}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.featureTitle}>
                        Prop One Phone on the Table
                      </Text>
                      <Text style={styles.featureSub}>
                        Start a Casual Game or Tourney to record the table and
                        display your table QR code.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.featureDivider} />

                  <View style={styles.featureRow}>
                    <View
                      style={[
                        styles.featureIconBox,
                        { backgroundColor: COLORS.systemGreenTint },
                      ]}
                    >
                      <Ionicons
                        name="qr-code-outline"
                        size={22}
                        color={COLORS.systemGreen}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.featureTitle}>
                        Scan QR & Lock 2 Private Cards
                      </Text>
                      <Text style={styles.featureSub}>
                        Friends scan on their own phone and tap their hole
                        cards — kept hidden until showdown.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.featureDivider} />

                  <View style={styles.featureRow}>
                    <View
                      style={[
                        styles.featureIconBox,
                        { backgroundColor: COLORS.systemYellowTint },
                      ]}
                    >
                      <Ionicons
                        name="trophy-outline"
                        size={22}
                        color={COLORS.systemYellow}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.featureTitle}>
                        Auto-Reveal Winner & Broadcast Clip
                      </Text>
                      <Text style={styles.featureSub}>
                        End the hand to evaluate the winner, log it to your
                        University Space, and export a 9:16 clip.
                      </Text>
                    </View>
                  </View>
                </View>

                <Pressable
                  onPress={finish}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <Text style={styles.primaryBtnText}>Get Started</Text>
                </Pressable>
              </View>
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
    backgroundColor: COLORS.sheetBackdrop,
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "94%",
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
  navBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.page,
    minHeight: SPACING.minTouch,
  },
  navSide: {
    minWidth: 72,
  },
  navBtn: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: SPACING.minTouch,
    paddingHorizontal: 4,
  },
  navBtnText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 17,
    fontWeight: "400",
  },
  dots: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.labelTertiary,
  },
  dotActive: {
    width: 20,
    backgroundColor: COLORS.systemBlue,
  },
  scrollBody: {
    paddingHorizontal: SPACING.sheet,
    paddingTop: 8,
    paddingBottom: 16,
  },
  body: {
    gap: 16,
  },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: COLORS.systemBlueTint,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    ...TYPE.largeTitle,
    fontSize: 30,
    lineHeight: 36,
  },
  subtitle: {
    ...TYPE.subheadline,
  },
  group: {
    gap: 6,
  },
  sectionHeader: {
    ...TYPE.sectionHeader,
    paddingHorizontal: 14,
  },
  groupedBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: SPACING.cardRadius,
    overflow: "hidden",
  },
  input: {
    fontFamily: FONT_FAMILY,
    color: COLORS.label,
    fontSize: 17,
    paddingHorizontal: 16,
    minHeight: SPACING.minTouch,
  },
  campusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 11,
    minHeight: SPACING.minTouch,
  },
  rowPressed: {
    backgroundColor: COLORS.surfaceQuaternary,
  },
  campusRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  campusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  campusName: {
    ...TYPE.body,
    fontWeight: "500",
  },
  campusFull: {
    ...TYPE.caption1,
  },
  insetDivider: {
    height: SPACING.hairline,
    backgroundColor: COLORS.separator,
    marginLeft: 38,
  },
  featureList: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: SPACING.cardRadius,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
  },
  featureDivider: {
    height: SPACING.hairline,
    backgroundColor: COLORS.separator,
    marginLeft: 56,
  },
  featureIconBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  featureTitle: {
    ...TYPE.headline,
  },
  featureSub: {
    ...TYPE.footnote,
  },
  primaryBtn: {
    marginTop: 6,
    height: SPACING.buttonHeight,
    borderRadius: SPACING.buttonRadius,
    backgroundColor: COLORS.systemBlue,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontFamily: FONT_FAMILY,
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "600",
  },
});
