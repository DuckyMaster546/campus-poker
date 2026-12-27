import type { CampusId } from "../theme";
import type { CardRank, CardSuit, PlayingCard } from "../types";

export const SUIT_SYMBOL: Record<CardSuit, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
};

export const ALL_RANKS: CardRank[] = [
  "A",
  "K",
  "Q",
  "J",
  "T",
  "9",
  "8",
  "7",
  "6",
  "5",
  "4",
  "3",
  "2",
];

export const ALL_SUITS: CardSuit[] = ["spades", "hearts", "diamonds", "clubs"];

const RANK_VALUE: Record<CardRank, number> = {
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  T: 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};

const VALUE_NAME: Record<number, string> = {
  14: "Ace",
  13: "King",
  12: "Queen",
  11: "Jack",
  10: "Ten",
  9: "Nine",
  8: "Eight",
  7: "Seven",
  6: "Six",
  5: "Five",
  4: "Four",
  3: "Three",
  2: "Two",
};

const VALUE_PLURAL: Record<number, string> = {
  14: "Aces",
  13: "Kings",
  12: "Queens",
  11: "Jacks",
  10: "Tens",
  9: "Nines",
  8: "Eights",
  7: "Sevens",
  6: "Sixes",
  5: "Fives",
  4: "Fours",
  3: "Threes",
  2: "Twos",
};

export interface HandEvaluation {
  /** 0 = High Card, 1 = One Pair, ..., 8 = Straight Flush, 9 = Royal Flush */
  category: number;
  /** Lexicographical tie-breaker vector starting with category */
  score: number[];
  rankName: string;
  detail: string;
  bestFive: PlayingCard[];
}

export function cardKey(card: PlayingCard): string {
  return `${card.rank}-${card.suit}`;
}

export function formatCard(card: PlayingCard): string {
  return `${card.rank}${SUIT_SYMBOL[card.suit]}`;
}

export function compareHandEvaluations(
  a: HandEvaluation,
  b: HandEvaluation,
): number {
  const len = Math.max(a.score.length, b.score.length);
  for (let i = 0; i < len; i += 1) {
    const av = a.score[i] ?? 0;
    const bv = b.score[i] ?? 0;
    if (av !== bv) return av - bv;
  }
  return 0;
}

function getStraightHigh(sortedDescValues: number[]): number | null {
  const unique = Array.from(new Set(sortedDescValues));
  if (unique.length !== 5) return null;
  if (unique[0] - unique[4] === 4) {
    return unique[0];
  }
  // Wheel straight: A-5-4-3-2
  if (
    unique[0] === 14 &&
    unique[1] === 5 &&
    unique[2] === 4 &&
    unique[3] === 3 &&
    unique[4] === 2
  ) {
    return 5;
  }
  return null;
}

function evaluateFive(cards: PlayingCard[]): HandEvaluation {
  const values = cards.map((c) => RANK_VALUE[c.rank]).sort((a, b) => b - a);
  const isFlush = cards.every((c) => c.suit === cards[0].suit);
  const straightHigh = getStraightHigh(values);

  // Frequency map
  const counts = new Map<number, number>();
  for (const v of values) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  // Sort groups by (count desc, rank desc)
  const groups = Array.from(counts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  if (isFlush && straightHigh !== null) {
    if (straightHigh === 14) {
      return {
        category: 9,
        score: [9, 14],
        rankName: "Royal Flush",
        detail: "Royal Flush",
        bestFive: cards,
      };
    }
    return {
      category: 8,
      score: [8, straightHigh],
      rankName: "Straight Flush",
      detail: `Straight Flush, ${VALUE_NAME[straightHigh]} high`,
      bestFive: cards,
    };
  }

  if (groups[0][1] === 4) {
    const quad = groups[0][0];
    const kicker = groups[1][0];
    return {
      category: 7,
      score: [7, quad, kicker],
      rankName: "Four of a Kind",
      detail: `Four of a Kind, ${VALUE_PLURAL[quad]}`,
      bestFive: cards,
    };
  }

  if (groups[0][1] === 3 && groups[1][1] === 2) {
    const trips = groups[0][0];
    const pair = groups[1][0];
    return {
      category: 6,
      score: [6, trips, pair],
      rankName: "Full House",
      detail: `Full House, ${VALUE_PLURAL[trips]} full of ${VALUE_PLURAL[pair]}`,
      bestFive: cards,
    };
  }

  if (isFlush) {
    return {
      category: 5,
      score: [5, ...values],
      rankName: "Flush",
      detail: `Flush, ${VALUE_NAME[values[0]]} high`,
      bestFive: cards,
    };
  }

  if (straightHigh !== null) {
    return {
      category: 4,
      score: [4, straightHigh],
      rankName: "Straight",
      detail: `Straight, ${VALUE_NAME[straightHigh]} high`,
      bestFive: cards,
    };
  }

  if (groups[0][1] === 3) {
    const trips = groups[0][0];
    const kickers = groups.slice(1).map((g) => g[0]);
    return {
      category: 3,
      score: [3, trips, ...kickers],
      rankName: "Three of a Kind",
      detail: `Three of a Kind, ${VALUE_PLURAL[trips]}`,
      bestFive: cards,
    };
  }

  if (groups[0][1] === 2 && groups[1][1] === 2) {
    const highPair = groups[0][0];
    const lowPair = groups[1][0];
    const kicker = groups[2][0];
    return {
      category: 2,
      score: [2, highPair, lowPair, kicker],
      rankName: "Two Pair",
      detail: `Two Pair, ${VALUE_PLURAL[highPair]} & ${VALUE_PLURAL[lowPair]}`,
      bestFive: cards,
    };
  }

  if (groups[0][1] === 2) {
    const pair = groups[0][0];
    const kickers = groups.slice(1).map((g) => g[0]);
    return {
      category: 1,
      score: [1, pair, ...kickers],
      rankName: "One Pair",
      detail: `Pair of ${VALUE_PLURAL[pair]}`,
      bestFive: cards,
    };
  }

  return {
    category: 0,
    score: [0, ...values],
    rankName: "High Card",
    detail: `${VALUE_NAME[values[0]]} High`,
    bestFive: cards,
  };
}

/**
 * Evaluates the best 5-card Texas Hold'em hand from 5, 6, or 7 cards.
 */
export function evaluateBestHand(cards: PlayingCard[]): HandEvaluation {
  if (cards.length < 5) {
    throw new Error(`Need at least 5 cards to evaluate a poker hand (got ${cards.length})`);
  }
  if (cards.length === 5) {
    return evaluateFive(cards);
  }

  let best: HandEvaluation | null = null;
  const n = cards.length;
  for (let a = 0; a < n - 4; a += 1) {
    for (let b = a + 1; b < n - 3; b += 1) {
      for (let c = b + 1; c < n - 2; c += 1) {
        for (let d = c + 1; d < n - 1; d += 1) {
          for (let e = d + 1; e < n; e += 1) {
            const candidate = evaluateFive([
              cards[a],
              cards[b],
              cards[c],
              cards[d],
              cards[e],
            ]);
            if (!best || compareHandEvaluations(candidate, best) > 0) {
              best = candidate;
            }
          }
        }
      }
    }
  }
  return best!;
}

export interface PlayerShowdownInput {
  id: string;
  name: string;
  university: CampusId;
  holeCards: PlayingCard[];
}

export interface PlayerShowdownResult {
  id: string;
  name: string;
  university: CampusId;
  holeCards: PlayingCard[];
  evaluation: HandEvaluation;
  isWinner: boolean;
}

export interface HandShowdownOutcome {
  results: PlayerShowdownResult[];
  winners: PlayerShowdownResult[];
  isSplitPot: boolean;
  headline: string;
}

export function determineHandWinners(
  boardCards: PlayingCard[],
  players: PlayerShowdownInput[],
): HandShowdownOutcome {
  if (boardCards.length < 3) {
    throw new Error("Need at least 3 board cards to determine a showdown winner");
  }
  const eligible = players.filter((p) => p.holeCards.length === 2);
  if (eligible.length === 0) {
    throw new Error("At least one player must have 2 locked hole cards");
  }

  const evaluated = eligible.map((player) => ({
    ...player,
    evaluation: evaluateBestHand([...player.holeCards, ...boardCards]),
    isWinner: false,
  }));

  let bestEval = evaluated[0].evaluation;
  for (let i = 1; i < evaluated.length; i += 1) {
    if (compareHandEvaluations(evaluated[i].evaluation, bestEval) > 0) {
      bestEval = evaluated[i].evaluation;
    }
  }

  for (const entry of evaluated) {
    if (compareHandEvaluations(entry.evaluation, bestEval) === 0) {
      entry.isWinner = true;
    }
  }

  // Sort winners first, then by hand strength descending
  evaluated.sort((a, b) => compareHandEvaluations(b.evaluation, a.evaluation));

  const winners = evaluated.filter((e) => e.isWinner);
  const isSplitPot = winners.length > 1;

  const headline = isSplitPot
    ? `Split Pot: ${winners.map((w) => `${w.name} (${w.university.toUpperCase()})`).join(" & ")} — ${winners[0].evaluation.rankName}`
    : `${winners[0].name} (${winners[0].university.toUpperCase()}) won with ${winners[0].evaluation.rankName}`;

  return {
    results: evaluated,
    winners,
    isSplitPot,
    headline,
  };
}

/**
 * Generates 5 random non-overlapping board cards excluding already-dealt hole cards.
 */
export function dealRandomBoard(excludedCards: PlayingCard[] = []): PlayingCard[] {
  const used = new Set(excludedCards.map(cardKey));
  const deck: PlayingCard[] = [];
  for (const suit of ALL_SUITS) {
    for (const rank of ALL_RANKS) {
      const card: PlayingCard = { rank, suit };
      if (!used.has(cardKey(card))) {
        deck.push(card);
      }
    }
  }
  // Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck.slice(0, 5);
}

/**
 * Deals 2 random non-overlapping hole cards for demo friends.
 */
export function dealRandomHoleCards(excludedCards: PlayingCard[] = []): PlayingCard[] {
  const used = new Set(excludedCards.map(cardKey));
  const deck: PlayingCard[] = [];
  for (const suit of ALL_SUITS) {
    for (const rank of ALL_RANKS) {
      const card: PlayingCard = { rank, suit };
      if (!used.has(cardKey(card))) {
        deck.push(card);
      }
    }
  }
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck.slice(0, 2);
}
