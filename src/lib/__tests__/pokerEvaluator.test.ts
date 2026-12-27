import { describe, expect, it } from "vitest";
import {
  compareHandEvaluations,
  dealRandomBoard,
  determineHandWinners,
  evaluateBestHand,
} from "../pokerEvaluator";
import type { CardRank, CardSuit, PlayingCard } from "../../types";

function c(code: string): PlayingCard {
  const rank = code[0] as CardRank;
  const suitChar = code[1];
  const suitMap: Record<string, CardSuit> = {
    s: "spades",
    h: "hearts",
    d: "diamonds",
    c: "clubs",
  };
  return { rank, suit: suitMap[suitChar] };
}

function cards(...codes: string[]): PlayingCard[] {
  return codes.map(c);
}

describe("Texas Hold'em Hand Evaluator", () => {
  it("recognizes all 10 hand categories from High Card to Royal Flush", () => {
    expect(evaluateBestHand(cards("As", "Kh", "Qd", "Jc", "9s")).rankName).toBe("High Card");
    expect(evaluateBestHand(cards("As", "Ah", "Kd", "9c", "4s")).rankName).toBe("One Pair");
    expect(evaluateBestHand(cards("As", "Ah", "Kd", "Kc", "4s")).rankName).toBe("Two Pair");
    expect(evaluateBestHand(cards("As", "Ah", "Ad", "Kc", "4s")).rankName).toBe("Three of a Kind");
    expect(evaluateBestHand(cards("9s", "8h", "7d", "6c", "5s")).rankName).toBe("Straight");
    expect(evaluateBestHand(cards("As", "Js", "8s", "4s", "2s")).rankName).toBe("Flush");
    expect(evaluateBestHand(cards("Ks", "Kh", "Kd", "Tc", "Ts")).rankName).toBe("Full House");
    expect(evaluateBestHand(cards("Qs", "Qh", "Qd", "Qc", "2s")).rankName).toBe("Four of a Kind");
    expect(evaluateBestHand(cards("9h", "8h", "7h", "6h", "5h")).rankName).toBe("Straight Flush");
    expect(evaluateBestHand(cards("As", "Ks", "Qs", "Js", "Ts")).rankName).toBe("Royal Flush");
  });

  it("handles Ace-low wheel straights and wheel straight flushes properly", () => {
    const wheel = evaluateBestHand(cards("As", "2h", "3d", "4c", "5s", "Kd", "9c"));
    expect(wheel.rankName).toBe("Straight");
    expect(wheel.detail).toContain("Five high");

    const sixHigh = evaluateBestHand(cards("2h", "3d", "4c", "5s", "6d", "Kd", "9c"));
    expect(compareHandEvaluations(sixHigh, wheel)).toBeGreaterThan(0);

    const wheelSf = evaluateBestHand(cards("Ah", "2h", "3h", "4h", "5h", "Kc", "Qd"));
    expect(wheelSf.rankName).toBe("Straight Flush");
    expect(wheelSf.detail).toContain("Five high");
  });

  it("breaks ties accurately with kickers and full-house ranks", () => {
    const pairAKicker = evaluateBestHand(cards("Ks", "Kh", "Ad", "9c", "4s"));
    const pairQKicker = evaluateBestHand(cards("Kd", "Kc", "Qd", "9s", "4h"));
    expect(compareHandEvaluations(pairAKicker, pairQKicker)).toBeGreaterThan(0);

    const kingsFull = evaluateBestHand(cards("Ks", "Kh", "Kd", "2c", "2s"));
    const queensFull = evaluateBestHand(cards("Qs", "Qh", "Qd", "Ac", "As"));
    expect(compareHandEvaluations(kingsFull, queensFull)).toBeGreaterThan(0);
  });

  it("picks the exact winner across 4 seated players from 7 cards", () => {
    const board = cards("Ah", "Jh", "7h", "4c", "2d");
    const outcome = determineHandWinners(board, [
      { id: "p1", name: "Daksh", university: "ucla", holeCards: cards("As", "Ad") }, // Trips Aces
      { id: "p2", name: "Maya", university: "ucla", holeCards: cards("Kh", "9h") }, // King-high Flush
      { id: "p3", name: "Ethan", university: "usc", holeCards: cards("7s", "7d") }, // Trips Sevens
      { id: "p4", name: "Noah", university: "ucla", holeCards: cards("Jc", "4d") }, // Two Pair
    ]);

    expect(outcome.isSplitPot).toBe(false);
    expect(outcome.winners).toHaveLength(1);
    expect(outcome.winners[0].name).toBe("Maya");
    expect(outcome.winners[0].evaluation.rankName).toBe("Flush");
    expect(outcome.headline).toBe("Maya (UCLA) won with Flush");
  });

  it("detects exact split pots when players tie on the board", () => {
    const board = cards("Ts", "Js", "Qs", "Ks", "As"); // Royal flush on board
    const outcome = determineHandWinners(board, [
      { id: "p1", name: "Daksh", university: "ucla", holeCards: cards("2c", "3d") },
      { id: "p2", name: "Maya", university: "usc", holeCards: cards("4h", "5c") },
    ]);

    expect(outcome.isSplitPot).toBe(true);
    expect(outcome.winners).toHaveLength(2);
    expect(outcome.headline).toContain("Split Pot");
    expect(outcome.headline).toContain("Royal Flush");
  });

  it("deals 5 unique non-overlapping board cards", () => {
    const holeCards = cards("As", "Ah", "Ks", "Kh", "Qs", "Qh");
    const board = dealRandomBoard(holeCards);
    expect(board).toHaveLength(5);
    const keys = new Set([...holeCards, ...board].map((x) => `${x.rank}-${x.suit}`));
    expect(keys.size).toBe(11);
  });
});
