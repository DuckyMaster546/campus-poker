import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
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
import { resolveEduEmail, SUPPORTED_EDU_DOMAINS } from "../lib/eduDomain";
import { useAppState } from "../state/AppStateContext";
import { CAMPUS_META, COLORS, FONT_FAMILY, SPACING, TYPE } from "../theme";
import { UniversityBadge } from "./UniversityBadge";

export function EduAuthModal({
  visible,
  onClose,
  onVerified,
}: {
  visible: boolean;
  onClose: () => void;
  onVerified?: () => void;
}) {
  const {
    state,
    syncMode,
    sendEduCode,
    verifyEduCode,
    previewEduVerifiedDemo,
  } = useAppState();

  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState(state.profile.email ?? "");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setStep("email");
      setEmail(state.profile.email ?? "");
      setCode("");
      setBusy(false);
      setErrorMsg(null);
      setStatusMsg(null);
    }
  }, [visible, state.profile.email]);

  const resolution = useMemo(() => resolveEduEmail(email), [email]);

  const handleSendCode = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!resolution.valid) {
      setErrorMsg(resolution.error ?? "Enter a valid university .edu email.");
      return;
    }

    if (syncMode === "local") {
      const res = previewEduVerifiedDemo(resolution.normalizedEmail);
      if (!res.ok) {
        setErrorMsg(res.error ?? "Could not verify email.");
        return;
      }
      onVerified?.();
      onClose();
      return;
    }

    setBusy(true);
    try {
      const res = await sendEduCode(resolution.normalizedEmail);
      if (!res.ok) {
        setErrorMsg(res.error ?? "Could not send verification code.");
        return;
      }
      setStatusMsg(`Sent a 6-digit code to ${resolution.normalizedEmail}`);
      setStep("code");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCode = async () => {
    setErrorMsg(null);
    const clean = code.replace(/\D/g, "");
    if (clean.length !== 6) {
      setErrorMsg("Enter the 6-digit code from your .edu inbox.");
      return;
    }

    setBusy(true);
    try {
      const res = await verifyEduCode(resolution.normalizedEmail, clean);
      if (!res.ok) {
        setErrorMsg(res.error ?? "Verification failed. Check your code.");
        return;
      }
      onVerified?.();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const detectedMeta = resolution.campus ? CAMPUS_META[resolution.campus] : null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {/* iOS Sheet Grabber */}
          <View style={styles.grabberWrap}>
            <View style={styles.grabber} />
          </View>

          {/* iOS Sheet Navigation Bar */}
          <View style={styles.navBar}>
            <View style={styles.navSide}>
              <Pressable onPress={onClose} style={styles.navBtn}>
                <Text style={styles.navCancelText}>Cancel</Text>
              </Pressable>
            </View>
            <Text style={styles.navTitle}>Verify .edu Email</Text>
            <View style={styles.navSide} />
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {step === "email" ? (
              <View style={styles.body}>
                <View style={styles.heroIcon}>
                  <Ionicons
                    name="school"
                    size={28}
                    color={COLORS.systemGreen}
                  />
                </View>

                <Text style={styles.title}>Verify Your Campus</Text>
                <Text style={styles.subtitle}>
                  Sign in with your university .edu email to unlock your
                  verified campus checkmark and live table sync.
                </Text>

                {/* Inset Grouped Email Input */}
                <View style={styles.group}>
                  <Text style={styles.sectionHeader}>UNIVERSITY EMAIL</Text>
                  <View style={styles.groupedBox}>
                    <TextInput
                      value={email}
                      onChangeText={(val) => {
                        setEmail(val);
                        setErrorMsg(null);
                      }}
                      placeholder="daksh@g.ucla.edu"
                      placeholderTextColor={COLORS.labelTertiary}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                      textContentType="emailAddress"
                      returnKeyType="done"
                      onSubmitEditing={handleSendCode}
                      style={styles.input}
                    />
                  </View>

                  {/* Live Campus Detection Preview Pill */}
                  {resolution.valid && resolution.campus && detectedMeta ? (
                    <View style={styles.detectedRow}>
                      <UniversityBadge
                        campus={resolution.campus}
                        size="sm"
                        verified
                      />
                      <Text style={styles.detectedText}>
                        {detectedMeta.name} Detected
                      </Text>
                    </View>
                  ) : email.includes("@") && resolution.error ? (
                    <Text style={styles.inlineWarn}>{resolution.error}</Text>
                  ) : (
                    <Text style={styles.footnote}>
                      Supported:{" "}
                      {SUPPORTED_EDU_DOMAINS.map((d) => `@${d.rootDomain}`).join(
                        ", ",
                      )}{" "}
                      (including subdomains like @g.ucla.edu).
                    </Text>
                  )}
                </View>

                {errorMsg ? (
                  <View style={styles.errorBanner}>
                    <Ionicons
                      name="alert-circle"
                      size={16}
                      color={COLORS.systemRed}
                    />
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                ) : null}

                {syncMode === "local" ? (
                  <>
                    <Pressable
                      onPress={handleSendCode}
                      disabled={!resolution.valid}
                      style={({ pressed }) => [
                        styles.primaryBtn,
                        !resolution.valid && styles.btnDisabled,
                        pressed && resolution.valid && { opacity: 0.85 },
                      ]}
                    >
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color="#FFFFFF"
                      />
                      <Text style={styles.primaryBtnText}>
                        Preview Verified Badge (Demo)
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={onClose}
                      style={({ pressed }) => [
                        styles.secondaryBtn,
                        pressed && { opacity: 0.75 },
                      ]}
                    >
                      <Text style={styles.secondaryBtnText}>
                        Continue as Guest
                      </Text>
                    </Pressable>

                    <Text style={styles.demoFootnote}>
                      Live 6-digit .edu email verification activates
                      automatically once your Supabase .env keys are configured.
                    </Text>
                  </>
                ) : (
                  <Pressable
                    onPress={handleSendCode}
                    disabled={busy || !resolution.valid}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      (busy || !resolution.valid) && styles.btnDisabled,
                      pressed && !busy && resolution.valid && { opacity: 0.85 },
                    ]}
                  >
                    {busy ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text style={styles.primaryBtnText}>
                        Send 6-Digit Code
                      </Text>
                    )}
                  </Pressable>
                )}
              </View>
            ) : (
              <View style={styles.body}>
                <View style={styles.heroIcon}>
                  <Ionicons
                    name="mail-open"
                    size={28}
                    color={COLORS.systemBlue}
                  />
                </View>

                <Text style={styles.title}>Enter 6-Digit Code</Text>
                <Text style={styles.subtitle}>
                  {statusMsg ??
                    `Check ${resolution.normalizedEmail} for your one-time sign-in code.`}
                </Text>

                {resolution.campus ? (
                  <UniversityBadge
                    campus={resolution.campus}
                    size="md"
                    verified
                  />
                ) : null}

                <View style={styles.group}>
                  <Text style={styles.sectionHeader}>VERIFICATION CODE</Text>
                  <View style={styles.groupedBox}>
                    <TextInput
                      value={code}
                      onChangeText={(val) => {
                        setCode(val.replace(/\D/g, "").slice(0, 6));
                        setErrorMsg(null);
                      }}
                      placeholder="000000"
                      placeholderTextColor={COLORS.labelTertiary}
                      keyboardType="number-pad"
                      textContentType="oneTimeCode"
                      maxLength={6}
                      autoFocus
                      returnKeyType="done"
                      onSubmitEditing={handleVerifyCode}
                      style={[styles.input, styles.codeInput]}
                    />
                  </View>
                </View>

                {errorMsg ? (
                  <View style={styles.errorBanner}>
                    <Ionicons
                      name="alert-circle"
                      size={16}
                      color={COLORS.systemRed}
                    />
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                ) : null}

                <Pressable
                  onPress={handleVerifyCode}
                  disabled={busy || code.replace(/\D/g, "").length !== 6}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    (busy || code.replace(/\D/g, "").length !== 6) &&
                      styles.btnDisabled,
                    pressed && !busy && { opacity: 0.85 },
                  ]}
                >
                  {busy ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Verify & Sign In</Text>
                  )}
                </Pressable>

                <View style={styles.codeFooterRow}>
                  <Pressable
                    onPress={() => {
                      setStep("email");
                      setCode("");
                      setErrorMsg(null);
                    }}
                    style={styles.textLinkBtn}
                  >
                    <Text style={styles.textLink}>Change Email</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleSendCode}
                    disabled={busy}
                    style={styles.textLinkBtn}
                  >
                    <Text style={styles.textLink}>Resend Code</Text>
                  </Pressable>
                </View>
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
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: SPACING.sheetRadius,
    borderTopRightRadius: SPACING.sheetRadius,
    maxHeight: "88%",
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
    width: 72,
  },
  navBtn: {
    minHeight: SPACING.minTouch,
    justifyContent: "center",
  },
  navCancelText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 17,
    fontWeight: "400",
  },
  navTitle: {
    ...TYPE.headline,
  },
  scrollBody: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 34,
  },
  body: {
    gap: 16,
  },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: COLORS.systemGreenTint,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    ...TYPE.title2,
  },
  subtitle: {
    ...TYPE.subheadline,
    lineHeight: 21,
  },
  group: {
    gap: 8,
  },
  sectionHeader: {
    ...TYPE.sectionHeader,
    marginLeft: 12,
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
    paddingVertical: 13,
    minHeight: SPACING.minTouch,
  },
  codeInput: {
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: 8,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  detectedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginLeft: 4,
    marginTop: 2,
  },
  detectedText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemGreen,
    fontSize: 13,
    fontWeight: "600",
  },
  inlineWarn: {
    ...TYPE.footnote,
    color: COLORS.systemOrange,
    marginLeft: 4,
    lineHeight: 18,
  },
  footnote: {
    ...TYPE.footnote,
    marginLeft: 4,
    lineHeight: 18,
  },
  demoFootnote: {
    ...TYPE.footnote,
    textAlign: "center",
    lineHeight: 18,
    paddingHorizontal: 8,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.systemRedTint,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemRed,
    fontSize: 13,
    fontWeight: "500",
    flex: 1,
    lineHeight: 18,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.systemBlue,
    borderRadius: SPACING.buttonRadius,
    minHeight: 50,
    paddingHorizontal: 16,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  primaryBtnText: {
    fontFamily: FONT_FAMILY,
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "600",
  },
  secondaryBtn: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: SPACING.buttonRadius,
    minHeight: 48,
    paddingHorizontal: 16,
  },
  secondaryBtnText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.label,
    fontSize: 16,
    fontWeight: "600",
  },
  codeFooterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  textLinkBtn: {
    minHeight: SPACING.minTouch,
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  textLink: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 15,
    fontWeight: "500",
  },
});
