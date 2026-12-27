import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ALL_RANKS, cardKey, SUIT_SYMBOL } from "../lib/pokerEvaluator";
import { COLORS, FONT_FAMILY, SPACING } from "../theme";
import type { CardRank, CardSuit, PlayingCard } from "../types";

const SUITS: { suit: CardSuit; symbol: string; isRed: boolean; label: string }[] = [
  { suit: "spades", symbol: "♠", isRed: false, label: "Spades" },
  { suit: "hearts", symbol: "♥", isRed: true, label: "Hearts" },
  { suit: "diamonds", symbol: "♦", isRed: true, label: "Diamonds" },
  { suit: "clubs", symbol: "♣", isRed: false, label: "Clubs" },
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
                style={({ pressed }) => [pressed && { opacity: 0.7 }]}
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
          <Pressable
            onPress={() => onChange([])}
            style={({ pressed }) => [
              styles.clearBtn,
              pressed && { opacity: 0.6 },
            ]}
          >
            <Text style={styles.clearBtnText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Suit Segmented Selector */}
      <View style={styles.suitTrack}>
        {SUITS.map((s) => {
          const active = selectedSuit === s.suit;
          return (
            <Pressable
              key={s.suit}
              onPress={() => setSelectedSuit(s.suit)}
              accessibilityLabel={s.label}
              style={[styles.suitBtn, active && styles.suitBtnActive]}
            >
              <Text
                style={[
                  styles.suitBtnText,
                  { color: s.isRed ? COLORS.systemRed : COLORS.label },
                ]}
              >
                {s.symbol}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Rank Grid (44pt+ Apple HIG touch targets) */}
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
              style={({ pressed }) => [
                styles.rankBtn,
                picked && styles.rankBtnPicked,
                disabled && styles.rankBtnDisabled,
                pressed && !disabled && { opacity: 0.75 },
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
    borderRadius: 8,
    minWidth: 44,
    height: 36,
    paddingHorizontal: 7,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 2,
  },
  cardSm: {
    minWidth: 36,
    height: 28,
    borderRadius: 6,
    paddingHorizontal: 5,
  },
  cardLg: {
    minWidth: 62,
    height: 50,
    borderRadius: 10,
    paddingHorizontal: 10,
  },
  rank: {
    fontFamily: FONT_FAMILY,
    fontSize: 16,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  suit: {
    fontFamily: FONT_FAMILY,
    fontSize: 15,
    fontWeight: "600",
  },
  textSm: {
    fontSize: 13,
  },
  textLg: {
    fontSize: 21,
  },
  cardBack: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: SPACING.hairline,
    borderColor: COLORS.separator,
    borderRadius: 8,
    minWidth: 44,
    height: 36,
  },
  cardBackText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.labelSecondary,
    fontSize: 16,
    fontWeight: "600",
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
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  emptySlot: {
    minWidth: 62,
    height: 50,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.separator,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  emptySlotSm: {
    minWidth: 44,
    height: 36,
    borderRadius: 8,
    paddingHorizontal: 6,
  },
  emptySlotText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.labelSecondary,
    fontSize: 12,
    fontWeight: "500",
  },
  clearBtn: {
    minHeight: SPACING.minTouch,
    paddingHorizontal: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  clearBtnText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.systemBlue,
    fontSize: 15,
    fontWeight: "500",
  },
  suitTrack: {
    flexDirection: "row",
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 10,
    padding: 2,
    gap: 2,
  },
  suitBtn: {
    flex: 1,
    minHeight: SPACING.minTouch,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  suitBtnActive: {
    backgroundColor: "#636366",
  },
  suitBtnText: {
    fontFamily: FONT_FAMILY,
    fontSize: 22,
    fontWeight: "600",
  },
  rankGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  rankBtn: {
    width: "18%",
    minWidth: SPACING.minTouch,
    minHeight: SPACING.minTouch,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  rankBtnPicked: {
    backgroundColor: COLORS.systemBlue,
  },
  rankBtnDisabled: {
    opacity: 0.25,
  },
  rankBtnText: {
    fontFamily: FONT_FAMILY,
    color: COLORS.label,
    fontSize: 16,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  rankBtnTextPicked: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  rankBtnTextDisabled: {
    color: COLORS.labelTertiary,
  },
});
