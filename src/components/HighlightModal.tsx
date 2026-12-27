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
import { COLORS } from "../theme";
import type { HighlightType, PlayingCard, PokerSession } from "../types";
import { HoleCardPicker } from "./CardBadge";

const HIGHLIGHT_TYPES: {
  key: HighlightType;
  label: string;
  emoji: string;
}[] = [
  { key: "crazy_hand", label: "Crazy Hand", emoji: "🃏" },
  { key: "bad_beat", label: "Bad Beat", emoji: "💀" },
  { key: "insane_bluff", label: "Insane Bluff", emoji: "🎭" },
  { key: "table_quote", label: "Table Quote", emoji: "💬" },
];

export function HighlightModal({
  visible,
  session,
  onClose,
  onSave,
}: {
  visible: boolean;
  session: PokerSession;
  onClose: () => void;
  onSave: (payload: {
    type: HighlightType;
    playerName: string;
    cards: PlayingCard[];
    potSize?: number;
    caption: string;
  }) => void;
}) {
  const [type, setType] = useState<HighlightType>("insane_bluff");
  const [playerName, setPlayerName] = useState<string>(
    session.players[0]?.name ?? "Daksh",
  );
  const [cards, setCards] = useState<PlayingCard[]>([]);
  const [potText, setPotText] = useState("");
  const [caption, setCaption] = useState("");

  useEffect(() => {
    if (visible) {
      setPlayerName(session.players[0]?.name ?? "Daksh");
      setCards([]);
      setPotText("");
      setCaption("");
    }
  }, [visible, session.id]);

  const handleSubmit = () => {
    const trimmedCaption = caption.trim();
    if (!trimmedCaption) return;
    const potVal = Number(potText.replace(/[^0-9]/g, ""));
    onSave({
      type,
      playerName: playerName.trim() || "Table Regular",
      cards,
      potSize: potVal > 0 ? potVal : undefined,
      caption: trimmedCaption,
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
                Saves to {session.title} &amp; posts to Campus Feed
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={COLORS.text} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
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
                    <Text
                      style={[
                        styles.typeChipText,
                        active && styles.typeChipTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Player</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.playerRow}
            >
              {session.players.map((p) => {
                const active = playerName === p.name;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => setPlayerName(p.name)}
                    style={[styles.playerPill, active && styles.playerPillActive]}
                  >
                    <Text
                      style={[
                        styles.playerPillText,
                        active && styles.playerPillTextActive,
                      ]}
                    >
                      {p.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.label}>Hole Cards (optional · tap up to 2)</Text>
            <HoleCardPicker cards={cards} onChange={setCards} />

            <Text style={styles.label}>Pot Size (optional play chips)</Text>
            <TextInput
              value={potText}
              onChangeText={setPotText}
              placeholder="e.g. 1600"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="numeric"
              style={styles.input}
            />

            <Text style={styles.label}>What happened?</Text>
            <TextInput
              value={caption}
              onChangeText={setCaption}
              placeholder="e.g. Shoved 7-2 offsuit on the river and got pocket queens to fold..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              numberOfLines={3}
              style={[styles.input, styles.textArea]}
            />

            <Pressable
              onPress={handleSubmit}
              disabled={!caption.trim()}
              style={[
                styles.saveBtn,
                !caption.trim() && styles.saveBtnDisabled,
              ]}
            >
              <Ionicons name="sparkles" size={18} color="#052E16" />
              <Text style={styles.saveBtnText}>Post Highlight</Text>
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
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    maxHeight: "90%",
    paddingTop: 18,
    paddingHorizontal: 18,
    paddingBottom: 26,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  title: {
    color: COLORS.text,
    fontSize: 18,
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
    paddingBottom: 20,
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
