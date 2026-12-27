import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppState } from "../state/AppStateContext";
import { CAMPUS_IDS, CAMPUS_META, COLORS, type CampusId } from "../theme";
import { CardBadge } from "./CardBadge";

const STEP_COUNT = 4;
const STEP_LABELS = ["Set up", "Run the table", "Make clips", "Rep campus"];

const CODE_PREFIX: Record<CampusId, string> = {
  ucla: "UCL",
  usc: "USC",
  berkeley: "UCB",
  stanford: "STA",
};

function StepDots({ step }: { step: number }) {
  const anims = useRef(
    Array.from({ length: STEP_COUNT }, (_, i) => new Animated.Value(i === 0 ? 1 : 0)),
  ).current;

  useEffect(() => {
    Animated.parallel(
      anims.map((a, i) =>
        Animated.timing(a, {
          toValue: i === step ? 1 : i < step ? 0.5 : 0,
          duration: 260,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ),
    ).start();
  }, [step, anims]);

  return (
    <View
      style={styles.dotsRow}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: STEP_COUNT, now: step + 1 }}
    >
      {anims.map((a, i) => (
        <Animated.View
          key={i}
          style={[
            styles.dot,
            {
              width: a.interpolate({ inputRange: [0, 1], outputRange: [8, 28] }),
              backgroundColor: a.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: [COLORS.borderBright, COLORS.emeraldDark, COLORS.emerald],
              }),
            },
          ]}
        />
      ))}
    </View>
  );
}

function MiniCard({
  icon,
  tint,
  tintSoft,
  title,
  body,
  children,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
  tintSoft: string;
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.miniCard}>
      <View style={[styles.miniIcon, { backgroundColor: tintSoft, borderColor: tint }]}>
        <Ionicons name={icon} size={20} color={tint} />
      </View>
      <View style={styles.miniBody}>
        <Text style={styles.miniTitle}>{title}</Text>
        <Text style={styles.miniText}>{body}</Text>
        {children}
      </View>
    </View>
  );
}

function ChipStackPreview() {
  const chips = [
    { color: "#F8FAFC", label: "1" },
    { color: "#EF4444", label: "5" },
    { color: "#3B82F6", label: "10" },
    { color: "#10B981", label: "25" },
    { color: "#374151", label: "100" },
  ];
  return (
    <View style={styles.chipRow}>
      {chips.map((c) => (
        <View key={c.label} style={[styles.chip, { borderColor: c.color }]}>
          <Text style={styles.chipText}>{c.label}</Text>
        </View>
      ))}
      <Ionicons name="arrow-forward" size={14} color={COLORS.textMuted} />
      <Text style={styles.chipTotal}>1,650</Text>
    </View>
  );
}

function ReelsPreview() {
  return (
    <View style={styles.reelsWrap}>
      <View style={styles.reelsFrame}>
        <View style={styles.reelsTop}>
          <Text style={styles.reelsLive}>● LIVE</Text>
          <Text style={styles.reelsBrand}>CAMPUS POKER</Text>
        </View>
        <View style={styles.reelsFelt}>
          <Text style={styles.reelsSuit}>♠ ♥ ♦ ♣</Text>
        </View>
        <View style={styles.reelsHud}>
          <Text style={styles.reelsTag}>🤡 INSANE BLUFF</Text>
          <View style={styles.reelsCards}>
            <CardBadge card={{ rank: "7", suit: "clubs" }} size="sm" />
            <CardBadge card={{ rank: "2", suit: "diamonds" }} size="sm" />
          </View>
          <Text style={styles.reelsPlayer}>Jake · POT 400</Text>
        </View>
      </View>
      <View style={styles.recapMini}>
        <Text style={styles.recapKicker}>POST-GAME RECAP</Text>
        <Text style={styles.recapTitle}>🔥 Biggest Heater</Text>
        <Text style={styles.recapLine}>Daksh +650</Text>
        <Text style={styles.recapTitle}>🏧 ATM Award</Text>
        <Text style={styles.recapLine}>Leo · 2 rebuys</Text>
        <View style={styles.shareRow}>
          <View style={styles.sharePill}>
            <Ionicons name="logo-instagram" size={12} color={COLORS.violet} />
            <Text style={styles.sharePillText}>Stories</Text>
          </View>
          <View style={styles.sharePill}>
            <Ionicons name="logo-snapchat" size={12} color={COLORS.gold} />
            <Text style={styles.sharePillText}>Snap</Text>
          </View>
        </View>
        <Text style={styles.recapFoot}>9:16 · Screenshot Mode</Text>
      </View>
    </View>
  );
}

export function OnboardingModal() {
  const { data, isHydrated, completeOnboarding, setSelectedCampus } = useAppState();
  const visible = isHydrated && !data.onboardingCompleted;

  const [step, setStep] = useState(0);
  const [campus, setCampus] = useState<CampusId>(data.selectedCampus);
  const [name, setName] = useState(data.userDisplayName ?? "");
  const wasVisible = useRef(false);

  const fade = useRef(new Animated.Value(1)).current;
  const slide = useRef(new Animated.Value(0)).current;

  // Each time the walkthrough opens, start at step 1 with the saved profile.
  useEffect(() => {
    if (visible && !wasVisible.current) {
      setStep(0);
      setCampus(data.selectedCampus);
      setName(data.userDisplayName ?? "");
    }
    wasVisible.current = visible;
  }, [visible, data.selectedCampus, data.userDisplayName]);

  const goTo = (next: number, direction: 1 | -1) => {
    Animated.timing(fade, { toValue: 0, duration: 110, useNativeDriver: true }).start(() => {
      setStep(next);
      slide.setValue(direction * 18);
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.timing(slide, {
          toValue: 0,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    });
  };

  const finish = () => completeOnboarding(name, campus);

  const campusMeta = CAMPUS_META[campus];
  const isLast = step === STEP_COUNT - 1;
  const handle = name.trim();

  return (
    <Modal
      visible={visible}
      animationType="none"
      presentationStyle="fullScreen"
      onRequestClose={finish}
    >
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.topBar}>
            <View style={styles.brandRow}>
              <View style={styles.logoTile}>
                <Text style={styles.logoSuit}>♠</Text>
              </View>
              <Text style={styles.brand}>Campus Poker</Text>
            </View>
            <StepDots step={step} />
            <Pressable
              onPress={finish}
              hitSlop={10}
              style={styles.skipBtn}
              accessibilityRole="button"
              accessibilityLabel="Skip tutorial"
            >
              <Text style={styles.skipText}>Skip</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Animated.View style={{ opacity: fade, transform: [{ translateX: slide }] }}>
              <Text style={styles.stepKicker}>
                STEP {step + 1} OF {STEP_COUNT} · {STEP_LABELS[step].toUpperCase()}
              </Text>

              {step === 0 ? (
                <View>
                  <View style={styles.heroSuits}>
                    <Text style={[styles.heroSuit, { color: COLORS.emerald }]}>♠</Text>
                    <Text style={[styles.heroSuit, { color: COLORS.crimson }]}>♥</Text>
                    <Text style={[styles.heroSuit, { color: COLORS.gold }]}>♦</Text>
                    <Text style={[styles.heroSuit, { color: COLORS.sky }]}>♣</Text>
                  </View>
                  <Text style={styles.headline}>Poker nights, zero spreadsheets</Text>
                  <Text style={styles.subhead}>
                    Run dorm games, log the wild hands, and turn them into clips your
                    whole campus sees. Play-chips and friendly ledgers only.
                  </Text>

                  <Text style={styles.fieldLabel}>Pick your campus</Text>
                  <View style={styles.campusGrid}>
                    {CAMPUS_IDS.map((id) => {
                      const meta = CAMPUS_META[id];
                      const active = id === campus;
                      return (
                        <Pressable
                          key={id}
                          onPress={() => {
                            setCampus(id);
                            setSelectedCampus(id);
                          }}
                          style={[
                            styles.campusCard,
                            active && {
                              borderColor: meta.accent,
                              backgroundColor: meta.badgeBg,
                            },
                          ]}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                        >
                          <View style={[styles.campusDot, { backgroundColor: meta.accent }]} />
                          <View style={styles.flex}>
                            <Text style={[styles.campusName, active && { color: meta.accent }]}>
                              {meta.name}
                            </Text>
                            <Text style={styles.campusMascot}>{meta.mascot}</Text>
                          </View>
                          {active ? (
                            <Ionicons name="checkmark-circle" size={18} color={meta.accent} />
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text style={styles.fieldLabel}>Your name / table handle (optional)</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons name="person-outline" size={18} color={COLORS.textMuted} />
                    <TextInput
                      value={name}
                      onChangeText={setName}
                      placeholder="e.g. Daksh"
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.input}
                      autoCapitalize="words"
                      autoCorrect={false}
                      maxLength={24}
                      returnKeyType="done"
                    />
                  </View>
                  <Text style={styles.helper}>
                    We'll pre-fill this when you join a table, RSVP, or log a highlight.
                  </Text>
                </View>
              ) : null}

              {step === 1 ? (
                <View>
                  <Text style={styles.headline}>Run the table in 10 seconds</Text>
                  <Text style={styles.subhead}>
                    Nobody has to be the spreadsheet person. Everyone at the table can log
                    their own stuff.
                  </Text>
                  <View style={styles.cardStack}>
                    <MiniCard
                      icon="qr-code"
                      tint={COLORS.emerald}
                      tintSoft={COLORS.emeraldSoft}
                      title="QR Table Join"
                      body="Tap the table code pill and friends scan to grab a seat, log rebuys, and post highlights."
                    >
                      <View style={styles.codePill}>
                        <Ionicons name="qr-code-outline" size={13} color={COLORS.emerald} />
                        <Text style={styles.codePillText}>{CODE_PREFIX[campus]}-482</Text>
                      </View>
                    </MiniCard>
                    <MiniCard
                      icon="add-circle"
                      tint={COLORS.gold}
                      tintSoft={COLORS.goldSoft}
                      title="One-Tap Rebuys"
                      body="Busted again? Tap + next to a player and the rebuy is logged instantly."
                    />
                    <MiniCard
                      icon="camera"
                      tint={COLORS.sky}
                      tintSoft={COLORS.skySoft}
                      title="Photo Chip Scanner"
                      body="Snap your stack at the end of the night, confirm the chip colors, done."
                    >
                      <ChipStackPreview />
                    </MiniCard>
                    <MiniCard
                      icon="swap-horizontal"
                      tint={COLORS.violet}
                      tintSoft={COLORS.violetSoft}
                      title="Auto-Settlement"
                      body="The fewest transfers to settle up on play-chips or a friendly ledger. No real money moves through the app."
                    />
                  </View>
                </View>
              ) : null}

              {step === 2 ? (
                <View>
                  <Text style={styles.headline}>Turn chaos into clips</Text>
                  <Text style={styles.subhead}>
                    Only log the 2–3 hands worth remembering. Say it out loud and we do the
                    rest.
                  </Text>

                  <View style={styles.voiceBubble}>
                    <View style={styles.voiceIcon}>
                      <Ionicons name="mic" size={18} color="#052E16" />
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.voiceLabel}>VOICE / QUICK SPEAK</Text>
                      <Text style={styles.voiceText}>
                        “Jake bluffed with 7♣ 2♦ for 400 chips”
                      </Text>
                    </View>
                  </View>

                  <View style={styles.flowArrow}>
                    <Ionicons name="arrow-down" size={18} color={COLORS.emerald} />
                    <Text style={styles.flowArrowText}>instantly becomes</Text>
                  </View>

                  <ReelsPreview />

                  <Text style={styles.helper}>
                    A 9:16 Reels HUD for clips plus a post-game Recap Card, sized for
                    Instagram Stories and Snapchat.
                  </Text>
                </View>
              ) : null}

              {step === 3 ? (
                <View>
                  <Text style={styles.headline}>Host &amp; rep your campus</Text>
                  <Text style={styles.subhead}>
                    Plan the next game, run a dorm tourney, and climb the boards for{" "}
                    <Text style={{ color: campusMeta.accent, fontWeight: "800" }}>
                      {campusMeta.name}
                    </Text>
                    .
                  </Text>

                  <View style={styles.invitePreview}>
                    <View style={styles.inviteTop}>
                      <View
                        style={[styles.inviteBadge, { backgroundColor: campusMeta.badgeBg }]}
                      >
                        <Text style={[styles.inviteBadgeText, { color: campusMeta.accent }]}>
                          {campusMeta.name}
                        </Text>
                      </View>
                      <Text style={styles.inviteWhen}>Fri · 9:00 PM</Text>
                    </View>
                    <Text style={styles.inviteTitle}>
                      {handle ? `${handle}'s` : "Friday"} Dorm Poker Night
                    </Text>
                    <Text style={styles.inviteLoc}>📍 Boelter / De Neve Lounge</Text>
                    <View style={styles.inviteBottom}>
                      <Text style={styles.inviteSeats}>6 / 8 seats · play-chips</Text>
                      <View style={styles.rsvpPill}>
                        <Text style={styles.rsvpText}>✓ Going</Text>
                      </View>
                    </View>
                    <Text style={styles.inviteCaption}>Partiful-style game invite</Text>
                  </View>

                  <View style={styles.cardStack}>
                    <MiniCard
                      icon="timer"
                      tint={COLORS.gold}
                      tintSoft={COLORS.goldSoft}
                      title="Dorm Tournament Blind Timer"
                      body="Level clock, blind jumps, and a knockout tracker for tourney nights."
                    >
                      <View style={styles.timerRow}>
                        <Text style={styles.timerText}>12:00</Text>
                        <Text style={styles.timerBlinds}>Lvl 3 · 50 / 100</Text>
                      </View>
                    </MiniCard>
                    <MiniCard
                      icon="trophy"
                      tint={COLORS.violet}
                      tintSoft={COLORS.violetSoft}
                      title="Fun Awards & Rivalry"
                      body="Biggest Heater, ATM Award, and the UCLA vs. USC rivalry board."
                    >
                      <View style={styles.awardRow}>
                        <Text style={styles.awardChip}>🔥 Biggest Heater</Text>
                        <Text style={styles.awardChip}>🏧 ATM Award</Text>
                        <Text style={styles.awardChip}>UCLA vs. USC</Text>
                      </View>
                    </MiniCard>
                  </View>
                </View>
              ) : null}
            </Animated.View>
          </ScrollView>

          <View style={styles.footer}>
            {step > 0 ? (
              <Pressable
                onPress={() => goTo(step - 1, -1)}
                style={styles.backBtn}
                accessibilityRole="button"
              >
                <Ionicons name="chevron-back" size={18} color={COLORS.textSecondary} />
                <Text style={styles.backText}>Back</Text>
              </Pressable>
            ) : (
              <View style={styles.backPlaceholder} />
            )}

            {isLast ? (
              <Pressable
                onPress={finish}
                style={[styles.nextBtn, styles.enterBtn]}
                accessibilityRole="button"
              >
                <Text style={styles.nextText}>Enter the Table</Text>
                <Text style={styles.enterSuit}>♠</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => goTo(step + 1, 1)}
                style={styles.nextBtn}
                accessibilityRole="button"
              >
                <Text style={styles.nextText}>Next</Text>
                <Ionicons name="chevron-forward" size={18} color="#052E16" />
              </Pressable>
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: COLORS.bg },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surfaceSubtle,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 8, minWidth: 64 },
  logoTile: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: COLORS.felt,
    borderWidth: 1,
    borderColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
  },
  logoSuit: { color: COLORS.emerald, fontSize: 15, fontWeight: "900" },
  brand: { color: COLORS.text, fontSize: 13, fontWeight: "800" },
  dotsRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { height: 8, borderRadius: 4 },
  skipBtn: {
    minWidth: 64,
    alignItems: "flex-end",
    paddingVertical: 4,
    borderWidth: 0,
    backgroundColor: "transparent",
  },
  skipText: { color: COLORS.textMuted, fontSize: 13, fontWeight: "700" },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  stepKicker: {
    color: COLORS.emerald,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 10,
  },
  heroSuits: { flexDirection: "row", gap: 10, marginBottom: 6 },
  heroSuit: { fontSize: 30, fontWeight: "900" },
  headline: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: -0.4,
    lineHeight: 34,
  },
  subhead: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    marginBottom: 18,
  },
  fieldLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 8,
    marginTop: 6,
  },
  campusGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 16,
  },
  campusCard: {
    flexBasis: "47%",
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  campusDot: { width: 10, height: 10, borderRadius: 5 },
  campusName: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  campusMascot: { color: COLORS.textMuted, fontSize: 11, fontWeight: "600", marginTop: 1 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "600",
    paddingVertical: 12,
  },
  helper: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 10,
  },
  cardStack: { gap: 10 },
  miniCard: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 14,
  },
  miniIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  miniBody: { flex: 1 },
  miniTitle: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  miniText: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 18, marginTop: 3 },
  codePill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.emeraldSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  codePillText: {
    color: COLORS.emerald,
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 1,
  },
  chipRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 9 },
  chip: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  chipText: { color: COLORS.text, fontSize: 8, fontWeight: "900" },
  chipTotal: { color: COLORS.gold, fontSize: 14, fontWeight: "900" },
  voiceBubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    borderRadius: 16,
    padding: 14,
  },
  voiceIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
  },
  voiceLabel: {
    color: COLORS.emerald,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },
  voiceText: { color: COLORS.text, fontSize: 14, fontWeight: "700", marginTop: 3 },
  flowArrow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginVertical: 10,
  },
  flowArrowText: { color: COLORS.textMuted, fontSize: 12, fontWeight: "700" },
  reelsWrap: { flexDirection: "row", gap: 12, alignItems: "stretch" },
  reelsFrame: {
    width: 150,
    aspectRatio: 9 / 16,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.felt,
    overflow: "hidden",
    justifyContent: "space-between",
  },
  reelsTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingTop: 8,
  },
  reelsLive: { color: COLORS.crimson, fontSize: 9, fontWeight: "900" },
  reelsBrand: { color: COLORS.text, fontSize: 8, fontWeight: "900", letterSpacing: 0.6 },
  reelsFelt: { alignItems: "center" },
  reelsSuit: { color: "rgba(248,250,252,0.35)", fontSize: 18, letterSpacing: 3 },
  reelsHud: {
    backgroundColor: "rgba(3, 7, 12, 0.82)",
    padding: 8,
    gap: 5,
  },
  reelsTag: { color: COLORS.gold, fontSize: 10, fontWeight: "900" },
  reelsCards: { flexDirection: "row", gap: 4 },
  reelsPlayer: { color: COLORS.text, fontSize: 10, fontWeight: "800" },
  recapMini: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    backgroundColor: COLORS.surface,
    padding: 12,
    justifyContent: "center",
  },
  recapKicker: {
    color: COLORS.violet,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1,
    marginBottom: 8,
  },
  recapTitle: { color: COLORS.textSecondary, fontSize: 12, fontWeight: "700", marginTop: 4 },
  recapLine: { color: COLORS.text, fontSize: 15, fontWeight: "900" },
  shareRow: { flexDirection: "row", gap: 6, marginTop: 12, flexWrap: "wrap" },
  sharePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  sharePillText: { color: COLORS.textSecondary, fontSize: 10, fontWeight: "800" },
  recapFoot: { color: COLORS.textMuted, fontSize: 10, fontWeight: "700", marginTop: 10 },
  invitePreview: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
  },
  inviteTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  inviteBadge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  inviteBadgeText: { fontSize: 11, fontWeight: "900" },
  inviteWhen: { color: COLORS.textMuted, fontSize: 12, fontWeight: "700" },
  inviteTitle: { color: COLORS.text, fontSize: 18, fontWeight: "900", marginTop: 10 },
  inviteLoc: { color: COLORS.textSecondary, fontSize: 12, marginTop: 3 },
  inviteBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
  },
  inviteSeats: { color: COLORS.textSecondary, fontSize: 12, fontWeight: "700" },
  rsvpPill: {
    backgroundColor: COLORS.emerald,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  rsvpText: { color: "#052E16", fontSize: 12, fontWeight: "900" },
  inviteCaption: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginTop: 10,
  },
  timerRow: { flexDirection: "row", alignItems: "baseline", gap: 10, marginTop: 8 },
  timerText: {
    color: COLORS.gold,
    fontSize: 22,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
  },
  timerBlinds: { color: COLORS.textSecondary, fontSize: 12, fontWeight: "700" },
  awardRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  awardChip: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "800",
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 8,
    paddingVertical: 4,
    overflow: "hidden",
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surfaceSubtle,
    gap: 12,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  backText: { color: COLORS.textSecondary, fontSize: 15, fontWeight: "700" },
  backPlaceholder: { width: 70 },
  nextBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: COLORS.emerald,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 26,
    minWidth: 130,
  },
  enterBtn: { flex: 1, paddingVertical: 15 },
  nextText: { color: "#052E16", fontSize: 16, fontWeight: "900" },
  enterSuit: { color: "#052E16", fontSize: 16, fontWeight: "900" },
});
