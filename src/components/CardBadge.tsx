import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SUIT_SYMBOL } from "../lib/awards";
import { COLORS } from "../theme";
import type { CardRank, CardSuit, PlayingCard } from "../types";

const RANKS: CardRank[] = ["A", "K", "Q", "J", "T", "9", "8", "7", "6", "5", "4", "3", "2"];
const SUITS: { suit: CardSuit; symbol: string; isRed: boolean }[] = [
  { suit: "spades", symbol: "♠", isRed: false },
  { suit: "hearts", symbol: "♥", isRed: true },
  { suit: "diamonds", symbol: "♦", isRed: true },
  { suit: "clubs", symbol: "♣", isRed: false },
];

export function CardBadge({
  card,
  size = "md",
}: {
  card: PlayingCard;
  size?: "sm" | "md" | "lg";
}) {
  const isRed = card.suit === "hearts" || card.suit === "diamonds";
  const color = isRed ? COLORS.suitRed : COLORS.suitBlack;

  return (
    <View
      style={[
        styles.card,
        size === "sm" && styles.cardSm,
        size === "lg" && styles.cardLg,
      ]}
    >
      <Text
        style={[
          styles.rank,
          { color },
          size === "sm" && styles.textSm,
          size === "lg" && styles.textLg,
        ]}
      >
        {card.rank}
      </Text>
      <Text
        style={[
          styles.suit,
          { color },
          size === "sm" && styles.textSm,
          size === "lg" && styles.textLg,
        ]}
      >
        {SUIT_SYMBOL[card.suit]}
      </Text>
    </View>
  );
}

export function HoleCardPicker({
  cards,
  onChange,
}: {
  cards: PlayingCard[];
  onChange: (next: PlayingCard[]) => void;
}) {
  const [selectedSuit, setSelectedSuit] = useState<CardSuit>("spades");

  const toggleCard = (rank: CardRank) => {
    const existsIdx = cards.findIndex(
      (c) => c.rank === rank && c.suit === selectedSuit,
    );
    if (existsIdx >= 0) {
      onChange(cards.filter((_, idx) => idx !== existsIdx));
      return;
    }
    const nextCard: PlayingCard = { rank, suit: selectedSuit };
    if (cards.length < 2) {
      onChange([...cards, nextCard]);
    } else {
      onChange([cards[1], nextCard]);
    }
  };

  return (
    <View style={styles.pickerWrap}>
      <View style={styles.previewRow}>
        <View style={styles.previewSlots}>
          {[0, 1].map((slot) => {
            const card = cards[slot];
            return card ? (
              <Pressable
                key={slot}
                onPress={() => onChange(cards.filter((_, idx) => idx !== slot))}
                accessibilityLabel="Remove selected card"
              >
                <CardBadge card={card} size="lg" />
              </Pressable>
            ) : (
              <View key={slot} style={styles.emptySlot}>
                <Text style={styles.emptySlotText}>Card {slot + 1}</Text>
              </View>
            );
          })}
        </View>
        {cards.length > 0 ? (
          <Pressable onPress={() => onChange([])} style={styles.clearBtn}>
            <Text style={styles.clearBtnText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.suitRow}>
        {SUITS.map((s) => {
          const active = selectedSuit === s.suit;
          return (
            <Pressable
              key={s.suit}
              onPress={() => setSelectedSuit(s.suit)}
              style={[styles.suitBtn, active && styles.suitBtnActive]}
            >
              <Text
                style={[
                  styles.suitBtnText,
                  { color: s.isRed ? "#F87171" : COLORS.text },
                ]}
              >
                {s.symbol}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.rankGrid}>
        {RANKS.map((rank) => {
          const picked = cards.some(
            (c) => c.rank === rank && c.suit === selectedSuit,
          );
          return (
            <Pressable
              key={rank}
              onPress={() => toggleCard(rank)}
              style={[styles.rankBtn, picked && styles.rankBtnActive]}
            >
              <Text style={[styles.rankBtnText, picked && styles.rankBtnTextActive]}>
                {rank}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.cardWhite,
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 2,
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  cardSm: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  cardLg: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
  },
  rank: {
    fontSize: 13,
    fontWeight: "800",
  },
  suit: {
    fontSize: 13,
    fontWeight: "700",
  },
  textSm: {
    fontSize: 11,
  },
  textLg: {
    fontSize: 16,
  },
  pickerWrap: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 10,
  },
  previewRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  previewSlots: {
    flexDirection: "row",
    gap: 8,
  },
  emptySlot: {
    borderRadius: 9,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.borderBright,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: COLORS.surface,
  },
  emptySlotText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },
  clearBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceElevated,
  },
  clearBtnText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  suitRow: {
    flexDirection: "row",
    gap: 8,
  },
  suitBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  suitBtnActive: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.emeraldSoft,
  },
  suitBtnText: {
    fontSize: 18,
    fontWeight: "700",
  },
  rankGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  rankBtn: {
    width: 38,
    height: 34,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rankBtnActive: {
    backgroundColor: COLORS.emerald,
    borderColor: COLORS.emerald,
  },
  rankBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  rankBtnTextActive: {
    color: "#052E16",
  },
});
