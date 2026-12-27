import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  parseHighlightSentence,
  VOICE_HIGHLIGHT_EXAMPLES,
} from "../lib/highlightParser";
import { invokeParseHighlightEdge, isSupabaseConfigured } from "../lib/supabase";
import { COLORS } from "../theme";
import type { HighlightType, PlayingCard, PokerSession } from "../types";
import { CardBadge, HoleCardPicker } from "./CardBadge";

interface HighlightModalProps {
  visible: boolean;
  session: PokerSession;
  /** Handle saved during onboarding; pre-selected when that player is seated. */
  defaultPlayerName?: string;
  onClose: () => void;
  onSave: (payload: {
    type: HighlightType;
    playerName: string;
    cards: PlayingCard[];
    potSize?: number;
    caption: string;
  }) => void;
}

const HIGHLIGHT_TYPES: { key: HighlightType; label: string; emoji: string }[] = [
  { key: "crazy_hand", label: "Crazy Hand", emoji: "🔥" },
  { key: "bad_beat", label: "Bad Beat", emoji: "💀" },
  { key: "insane_bluff", label: "Insane Bluff", emoji: "🤡" },
  { key: "table_quote", label: "Table Quote", emoji: "🎙️" },
];

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getWebSpeechConstructor(): (new () => BrowserSpeechRecognition) | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function HighlightModal({
  visible,
  session,
  defaultPlayerName,
  onClose,
  onSave,
}: HighlightModalProps) {
  const players = session.players.map((p) => p.name);
  const preferredPlayer = () => {
    const me = defaultPlayerName?.trim().toLowerCase();
    const seated = me ? players.find((n) => n.toLowerCase() === me) : undefined;
    return seated ?? players[0] ?? defaultPlayerName?.trim() ?? "Daksh";
  };
  const [entryMode, setEntryMode] = useState<"voice" | "manual">("voice");
  const [type, setType] = useState<HighlightType>("crazy_hand");
  const [playerName, setPlayerName] = useState(preferredPlayer());
  const [cards, setCards] = useState<PlayingCard[]>([]);
  const [potSizeText, setPotSizeText] = useState("");
  const [caption, setCaption] = useState("");

  // Voice / Quick Speak state
  const [voiceInput, setVoiceInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [parseNotice, setParseNotice] = useState<string | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const webSpeechAvailable = Boolean(getWebSpeechConstructor());

  useEffect(() => {
    if (visible) {
      setPlayerName(preferredPlayer());
      setType("crazy_hand");
      setCards([]);
      setPotSizeText("");
      setCaption("");
      setVoiceInput("");
      setParseNotice(null);
      setIsListening(false);
      setIsParsing(false);
    }
    return () => {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
    };
  }, [visible, session.id]);

  const applyParsedHighlight = async (sentence: string) => {
    const trimmed = sentence.trim();
    if (!trimmed) return;
    setIsParsing(true);
    setParseNotice(null);
    try {
      let parsed = null;
      if (isSupabaseConfigured) {
        parsed = await invokeParseHighlightEdge(trimmed, players);
      }
      const result = parsed ?? parseHighlightSentence(trimmed, players);
      setPlayerName(result.playerName || players[0] || "Player");
      setType(result.type);
      setCards(result.cards.slice(0, 2));
      setPotSizeText(result.potSize ? String(result.potSize) : "");
      setCaption(result.caption || trimmed);
      setParseNotice(
        parsed?.source === "llm"
          ? "Parsed with AI — review fields below and tap Log Highlight."
          : "Parsed instantly — review fields below or tweak manually.",
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleToggleListening = () => {
    const SpeechCtor = getWebSpeechConstructor();
    if (!SpeechCtor) {
      setParseNotice(
        "Use your keyboard mic (dictation) in the box below, or tap a quick example chip.",
      );
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.lang = "en-US";
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.onresult = (event) => {
        const chunks: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          chunks.push(event.results[i][0]?.transcript ?? "");
        }
        const transcript = chunks.join(" ").trim();
        setVoiceInput(transcript);
      };
      recognition.onerror = () => {
        setIsListening(false);
        setParseNotice("Mic unavailable — type or dictate directly in the box below.");
      };
      recognition.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = recognition;
      setIsListening(true);
      setParseNotice("Listening... say who won, the cards, and the pot size.");
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleSave = () => {
    if (!caption.trim()) return;
    const pot = Number.parseInt(potSizeText.replace(/[^0-9]/g, ""), 10);
    onSave({
      type,
      playerName: playerName.trim() || "Table Regular",
      cards,
      potSize: Number.isFinite(pot) && pot > 0 ? pot : undefined,
      caption: caption.trim(),
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Log Table Highlight</Text>
              <Text style={styles.subtitle}>
                Speak it in 3 seconds or build manually for your Campus Feed
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          {/* Entry Mode Toggle */}
          <View style={styles.modeToggle}>
            <Pressable
              onPress={() => setEntryMode("voice")}
              style={[styles.modeBtn, entryMode === "voice" && styles.modeBtnActive]}
            >
              <Ionicons
                name="mic-outline"
                size={15}
                color={entryMode === "voice" ? "#052E16" : COLORS.textSecondary}
              />
              <Text
                style={[styles.modeBtnText, entryMode === "voice" && styles.modeBtnTextActive]}
              >
                Voice / Quick Speak
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setEntryMode("manual")}
              style={[styles.modeBtn, entryMode === "manual" && styles.modeBtnActive]}
            >
              <Ionicons
                name="create-outline"
                size={15}
                color={entryMode === "manual" ? "#052E16" : COLORS.textSecondary}
              />
              <Text
                style={[styles.modeBtnText, entryMode === "manual" && styles.modeBtnTextActive]}
              >
                Manual Entry
              </Text>
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {entryMode === "voice" ? (
              <View style={styles.voiceBox}>
                <View style={styles.voiceTopRow}>
                  <Pressable
                    onPress={handleToggleListening}
                    style={[styles.micBtn, isListening && styles.micBtnActive]}
                  >
                    <Ionicons
                      name={isListening ? "stop-circle" : "mic"}
                      size={18}
                      color={isListening ? "#FFFFFF" : "#052E16"}
                    />
                    <Text
                      style={[
                        styles.micBtnText,
                        isListening && styles.micBtnTextActive,
                      ]}
                    >
                      {isListening
                        ? "Stop Listening"
                        : webSpeechAvailable
                          ? "Tap to Dictate"
                          : "Voice Note / Dictate"}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => applyParsedHighlight(voiceInput)}
                    disabled={!voiceInput.trim() || isParsing}
                    style={[
                      styles.parseBtn,
                      (!voiceInput.trim() || isParsing) && styles.saveBtnDisabled,
                    ]}
                  >
                    {isParsing ? (
                      <ActivityIndicator size="small" color={COLORS.emerald} />
                    ) : (
                      <>
                        <Ionicons name="sparkles" size={15} color={COLORS.emerald} />
                        <Text style={styles.parseBtnText}>Parse</Text>
                      </>
                    )}
                  </Pressable>
                </View>

                <TextInput
                  value={voiceInput}
                  onChangeText={setVoiceInput}
                  placeholder='Say or type: "Jake just rivered a straight with 7-2 offsuit for a 400 chip pot"'
                  placeholderTextColor={COLORS.textMuted}
                  multiline
                  style={[styles.input, styles.textArea]}
                />

                <Text style={styles.exampleLabel}>ONE-TAP EXAMPLES</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.exampleRow}
                >
                  {VOICE_HIGHLIGHT_EXAMPLES.map((example, idx) => (
                    <Pressable
                      key={idx}
                      onPress={() => {
                        setVoiceInput(example);
                        applyParsedHighlight(example);
                      }}
                      style={styles.exampleChip}
                    >
                      <Text style={styles.exampleChipText} numberOfLines={1}>
                        {example}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>

                {parseNotice ? (
                  <View style={styles.noticeRow}>
                    <Ionicons name="checkmark-circle" size={15} color={COLORS.emerald} />
                    <Text style={styles.noticeText}>{parseNotice}</Text>
                  </View>
                ) : null}

                {caption.trim() ? (
                  <View style={styles.parsedPreview}>
                    <View style={styles.parsedTop}>
                      <Text style={styles.parsedTitle}>
                        {HIGHLIGHT_TYPES.find((t) => t.key === type)?.emoji}{" "}
                        {HIGHLIGHT_TYPES.find((t) => t.key === type)?.label} · {playerName}
                      </Text>
                      {cards.length > 0 ? (
                        <View style={styles.parsedCards}>
                          {cards.map((c, idx) => (
                            <CardBadge key={idx} card={c} size="sm" />
                          ))}
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.parsedCaption}>{caption}</Text>
                    {potSizeText ? (
                      <Text style={styles.parsedPot}>Pot: {potSizeText} chips</Text>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : (
              <>
                <Text style={styles.label}>Moment Type</Text>
                <View style={styles.typeGrid}>
                  {HIGHLIGHT_TYPES.map((item) => {
                    const active = type === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => setType(item.key)}
                        style={[styles.typeChip, active && styles.typeChipActive]}
                      >
                        <Text style={styles.typeEmoji}>{item.emoji}</Text>
                        <Text style={[styles.typeChipText, active && styles.typeChipTextActive]}>
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.label}>Featured Player</Text>
                {players.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.playerRow}
                  >
                    {players.map((p) => {
                      const active = playerName === p;
                      return (
                        <Pressable
                          key={p}
                          onPress={() => setPlayerName(p)}
                          style={[styles.playerPill, active && styles.playerPillActive]}
                        >
                          <Text
                            style={[
                              styles.playerPillText,
                              active && styles.playerPillTextActive,
                            ]}
                          >
                            {p}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                ) : null}
                <TextInput
                  value={playerName}
                  onChangeText={setPlayerName}
                  placeholder="Player name"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                />

                {type !== "table_quote" ? (
                  <>
                    <Text style={styles.label}>Hole Cards (optional · pick up to 2)</Text>
                    <HoleCardPicker cards={cards} onChange={setCards} />
                  </>
                ) : null}

                <Text style={styles.label}>Pot Size (optional · chips)</Text>
                <TextInput
                  value={potSizeText}
                  onChangeText={setPotSizeText}
                  placeholder="e.g. 1450"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="number-pad"
                  style={styles.input}
                />

                <Text style={styles.label}>What happened?</Text>
                <TextInput
                  value={caption}
                  onChangeText={setCaption}
                  placeholder="Shoved 7-2 offsuit on the river and got everyone to fold..."
                  placeholderTextColor={COLORS.textMuted}
                  multiline
                  style={[styles.input, styles.textArea]}
                />
              </>
            )}

            <Pressable
              onPress={handleSave}
              disabled={!caption.trim()}
              style={[styles.saveBtn, !caption.trim() && styles.saveBtnDisabled]}
            >
              <Ionicons name="sparkles" size={18} color="#052E16" />
              <Text style={styles.saveBtnText}>Log Highlight</Text>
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
    backgroundColor: "rgba(3, 7, 12, 0.78)",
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
  modeToggle: {
    flexDirection: "row",
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 6,
    marginBottom: 12,
  },
  modeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  modeBtnActive: {
    backgroundColor: COLORS.emerald,
  },
  modeBtnText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "700",
  },
  modeBtnTextActive: {
    color: "#052E16",
  },
  body: {
    gap: 12,
    paddingBottom: 20,
  },
  voiceBox: {
    gap: 10,
  },
  voiceTopRow: {
    flexDirection: "row",
    gap: 8,
  },
  micBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: COLORS.emerald,
    borderRadius: 11,
    paddingVertical: 11,
  },
  micBtnActive: {
    backgroundColor: COLORS.crimson,
  },
  micBtnText: {
    color: "#052E16",
    fontSize: 13,
    fontWeight: "800",
  },
  micBtnTextActive: {
    color: "#FFFFFF",
  },
  parseBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: 11,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.emerald,
  },
  parseBtnText: {
    color: COLORS.emerald,
    fontSize: 13,
    fontWeight: "800",
  },
  exampleLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  exampleRow: {
    gap: 8,
  },
  exampleChip: {
    maxWidth: 260,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
  },
  exampleChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  noticeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: COLORS.emeraldSoft,
  },
  noticeText: {
    flex: 1,
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: "700",
  },
  parsedPreview: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.emerald,
    padding: 12,
    gap: 6,
  },
  parsedTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  parsedTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
  },
  parsedCards: {
    flexDirection: "row",
    gap: 4,
  },
  parsedCaption: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  parsedPot: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: "700",
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginTop: 4,
  },
  typeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  typeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  typeChipActive: {
    backgroundColor: COLORS.emeraldSoft,
    borderColor: COLORS.emerald,
  },
  typeEmoji: {
    fontSize: 14,
  },
  typeChipText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  typeChipTextActive: {
    color: COLORS.text,
  },
  playerRow: {
    gap: 8,
    paddingVertical: 2,
  },
  playerPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  playerPillActive: {
    backgroundColor: COLORS.goldSoft,
    borderColor: COLORS.gold,
  },
  playerPillText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  playerPillTextActive: {
    color: COLORS.gold,
  },
  input: {
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    color: COLORS.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  textArea: {
    minHeight: 78,
    textAlignVertical: "top",
  },
  saveBtn: {
    marginTop: 6,
    backgroundColor: COLORS.emerald,
    borderRadius: 13,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  saveBtnDisabled: {
    opacity: 0.4,
  },
  saveBtnText: {
    color: "#052E16",
    fontSize: 15,
    fontWeight: "800",
  },
});
