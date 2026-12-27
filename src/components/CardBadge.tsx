import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ALL_RANKS, cardKey, SUIT_SYMBOL } from "../lib/pokerEvaluator";
import { COLORS } from "../theme";
import type { CardRank, CardSuit, PlayingCard } from "../types";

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

export function HiddenCardBack({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  return (
    <View
      style={[
        styles.cardBack,
        size === "sm" && styles.cardSm,
        size === "lg" && styles.cardLg,
      ]}
    >
      <Text
        style={[
          styles.cardBackText,
          size === "sm" && styles.textSm,
          size === "lg" && styles.textLg,
        ]}
      >
        ♠
      </Text>
    </View>
  );
}

export function CardPicker({
  cards,
  maxCards = 2,
  hidden = false,
  disabledCards = [],
  onChange,
}: {
  cards: PlayingCard[];
  maxCards?: number;
  hidden?: boolean;
  disabledCards?: PlayingCard[];
  onChange: (next: PlayingCard[]) => void;
}) {
  const [selectedSuit, setSelectedSuit] = useState<CardSuit>("spades");
  const disabledKeys = new Set(disabledCards.map(cardKey));

  const toggleCard = (rank: CardRank) => {
    const candidate: PlayingCard = { rank, suit: selectedSuit };
    const key = cardKey(candidate);
    if (disabledKeys.has(key)) return;

    const existingIdx = cards.findIndex((c) => cardKey(c) === key);
    if (existingIdx >= 0) {
      onChange(cards.filter((_, idx) => idx !== existingIdx));
      return;
    }

    if (cards.length < maxCards) {
      onChange([...cards, candidate]);
    } else {
      onChange([...cards.slice(1), candidate]);
    }
  };

  const slots = Array.from({ length: maxCards }, (_, i) => i);

  return (
    <View style={styles.pickerWrap}>
      <View style={styles.previewRow}>
        <View style={styles.previewSlots}>
          {slots.map((slot) => {
            const card = cards[slot];
            if (!card) {
              return (
                <View
                  key={slot}
                  style={[
                    styles.emptySlot,
                    maxCards === 5 && styles.emptySlotSm,
                  ]}
                >
                  <Text style={styles.emptySlotText}>
                    {maxCards === 2 ? `Card ${slot + 1}` : `#${slot + 1}`}
                  </Text>
                </View>
              );
            }
            return (
              <Pressable
                key={slot}
                onPress={() => onChange(cards.filter((_, idx) => idx !== slot))}
                accessibilityLabel="Remove card"
              >
                {hidden ? (
                  <HiddenCardBack size={maxCards === 2 ? "lg" : "md"} />
                ) : (
                  <CardBadge card={card} size={maxCards === 2 ? "lg" : "md"} />
                )}
              </Pressable>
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
        {ALL_RANKS.map((rank) => {
          const key = cardKey({ rank, suit: selectedSuit });
          const picked = cards.some((c) => cardKey(c) === key);
          const disabled = disabledKeys.has(key);
          return (
            <Pressable
              key={rank}
              disabled={disabled}
              onPress={() => toggleCard(rank)}
              style={[
                styles.rankBtn,
                picked && styles.rankBtnPicked,
                disabled && styles.rankBtnDisabled,
              ]}
            >
              <Text
                style={[
                  styles.rankBtnText,
                  picked && styles.rankBtnTextPicked,
                  disabled && styles.rankBtnTextDisabled,
                ]}
              >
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
    gap: 2,
    backgroundColor: COLORS.cardWhite,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 6,
    minWidth: 42,
  },
  cardSm: {
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 4,
    minWidth: 32,
  },
  cardLg: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    minWidth: 58,
  },
  cardBack: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.felt,
    borderWidth: 1.5,
    borderColor: COLORS.emerald,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 6,
    minWidth: 42,
  },
  cardBackText: {
    color: COLORS.emerald,
    fontSize: 16,
    fontWeight: "900",
  },
  rank: {
    fontSize: 15,
    fontWeight: "900",
  },
  suit: {
    fontSize: 15,
    fontWeight: "800",
  },
  textSm: {
    fontSize: 12,
  },
  textLg: {
    fontSize: 21,
  },
  pickerWrap: {
    gap: 12,
  },
  previewRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  previewSlots: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    flex: 1,
  },
  emptySlot: {
    minWidth: 58,
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: COLORS.borderBright,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surfaceSubtle,
  },
  emptySlotSm: {
    minWidth: 44,
    height: 38,
    borderRadius: 9,
  },
  emptySlotText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "700",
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
    fontWeight: "700",
  },
  suitRow: {
    flexDirection: "row",
    gap: 8,
  },
  suitBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  suitBtnActive: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.emeraldSoft,
  },
  suitBtnText: {
    fontSize: 24,
    fontWeight: "800",
  },
  rankGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  rankBtn: {
    width: 44,
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  rankBtnPicked: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.emerald,
  },
  rankBtnDisabled: {
    opacity: 0.3,
  },
  rankBtnText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  rankBtnTextPicked: {
    color: "#042319",
  },
  rankBtnTextDisabled: {
    color: COLORS.textMuted,
  },
});
