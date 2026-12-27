import type { CardRank, CardSuit, HighlightType, PlayingCard } from "../types";

export interface ParsedHighlightResult {
  playerName: string;
  type: HighlightType;
  cards: PlayingCard[];
  potSize?: number;
  caption: string;
}

const RANK_MAP: Record<string, CardRank> = {
  a: "A",
  ace: "A",
  aces: "A",
  k: "K",
  king: "K",
  kings: "K",
  q: "Q",
  queen: "Q",
  queens: "Q",
  j: "J",
  jack: "J",
  jacks: "J",
  t: "T",
  "10": "T",
  ten: "T",
  tens: "T",
  "9": "9",
  nine: "9",
  nines: "9",
  "8": "8",
  eight: "8",
  eights: "8",
  "7": "7",
  seven: "7",
  sevens: "7",
  "6": "6",
  six: "6",
  sixes: "6",
  "5": "5",
  five: "5",
  fives: "5",
  "4": "4",
  four: "4",
  fours: "4",
  "3": "3",
  three: "3",
  threes: "3",
  "2": "2",
  two: "2",
  twos: "2",
  deuce: "2",
  deuces: "2",
};

const SUIT_CHAR_MAP: Record<string, CardSuit> = {
  "♠": "spades",
  s: "spades",
  "♥": "hearts",
  h: "hearts",
  "♦": "diamonds",
  d: "diamonds",
  "♣": "clubs",
  c: "clubs",
};

const STOP_NAMES = new Set([
  "The",
  "A",
  "An",
  "Just",
  "Someone",
  "Somebody",
  "Player",
  "Wild",
  "Insane",
  "Crazy",
  "Huge",
  "Big",
  "Pocket",
]);

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
}

function detectType(text: string): HighlightType {
  const lower = text.toLowerCase();
  if (/\b(bluff|bluffed|bluffing|with air|nothing|triple barrel|jammed air|stone cold)\b/.test(lower)) {
    return "insane_bluff";
  }
  if (/\b(bad beat|cooler|sucked out|suckout|one-outer|1-outer|two-outer|2-outer|cracked|brutal river)\b/.test(lower)) {
    return "bad_beat";
  }
  if (/["“”]|\b(said|quote|quoted|yelled|screamed|announced)\b/.test(lower)) {
    return "table_quote";
  }
  return "crazy_hand";
}

function detectPlayer(text: string, knownPlayers: string[]): string {
  // Prefer matching known players in the active session (longest name first)
  const sortedPlayers = [...knownPlayers]
    .map((p) => p.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  for (const player of sortedPlayers) {
    const regex = new RegExp(`\\b${escapeRegex(player)}\\b`, "i");
    if (regex.test(text)) {
      return player;
    }
  }

  // Fallback: leading capitalized name ("Jake just rivered...")
  const leading = text.match(/^([A-Z][a-zA-Z'’-]{1,20})\b/);
  if (leading && !STOP_NAMES.has(leading[1])) {
    return leading[1];
  }

  return sortedPlayers[0] ?? "Player";
}

function detectPotSize(text: string): number | undefined {
  const patterns = [
    /(?:for\s+(?:a\s+)?|pot\s+(?:of\s+)?)(\d{1,6})\s*(?:-|\s)*(?:chip|chips|pt|pts|points|pot)?\b/i,
    /\b(\d{1,6})\s*(?:-|\s)*(?:chip|chips)\s*(?:pot)?\b/i,
    /\b(\d{1,6})\s+pot\b/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const value = Number.parseInt(match[1], 10);
      if (Number.isFinite(value) && value > 0) {
        return value;
      }
    }
  }
  return undefined;
}

function detectCards(text: string): PlayingCard[] {
  // 1. Explicit suited cards e.g. "A♠ K♠", "7♣ 2♦", "Ah Kh", "10s 9s"
  const explicitMatches = [
    ...text.matchAll(/\b(10|[AKQJT2-9])([♠♥♦♣shdc])\b/g),
  ];
  if (explicitMatches.length >= 2) {
    const cards: PlayingCard[] = [];
    for (const m of explicitMatches.slice(0, 2)) {
      const rank = RANK_MAP[m[1].toLowerCase()];
      const suit = SUIT_CHAR_MAP[m[2].toLowerCase()];
      if (rank && suit) {
        cards.push({ rank, suit });
      }
    }
    if (cards.length === 2) return cards;
  }

  const lower = text.toLowerCase();

  // 2. Pocket pairs: "pocket aces", "pocket 7s", "pocket tens", "pocket deuces"
  const pocketMatch = lower.match(
    /\bpocket\s+(aces|kings|queens|jacks|tens|nines|eights|sevens|sixes|fives|fours|threes|twos|deuces|10s|[2-9]s|[akqjt]s|10|[akqjt2-9])\b/,
  );
  if (pocketMatch) {
    const token = pocketMatch[1].replace(/s$/, "");
    const rank = RANK_MAP[pocketMatch[1]] ?? RANK_MAP[token];
    if (rank) {
      return [
        { rank, suit: "spades" },
        { rank, suit: "hearts" },
      ];
    }
  }

  // 3. Shorthand two-card notation: "AKs", "AKo", "72o", "QJs", "JTs", "AA", "KK"
  const shorthand = text.match(/\b([AKQJT2-9])([AKQJT2-9])([so])?\b/);
  if (shorthand) {
    const r1 = RANK_MAP[shorthand[1].toLowerCase()];
    const r2 = RANK_MAP[shorthand[2].toLowerCase()];
    const mod = shorthand[3]?.toLowerCase();
    // Require either a modifier (s/o), or pocket pair, or both uppercase face cards so we don't match random 2-digit numbers like "40"
    const isLikelyHand =
      Boolean(mod) ||
      (r1 === r2 && /[AKQJT]/.test(shorthand[1])) ||
      (/[AKQJT]/.test(shorthand[1]) && /[AKQJT]/.test(shorthand[2]));
    if (r1 && r2 && isLikelyHand) {
      const suited = mod === "s" || (r1 !== r2 && /\bsuited\b/i.test(text));
      if (r1 === r2) {
        return [
          { rank: r1, suit: "spades" },
          { rank: r2, suit: "hearts" },
        ];
      }
      return [
        { rank: r1, suit: suited ? "spades" : "clubs" },
        { rank: r2, suit: suited ? "spades" : "diamonds" },
      ];
    }
  }

  // 4. Natural-language two-card pairs: "7-2 offsuit", "Ace King suited", "ten nine suited", "A-K off"
  const rankToken =
    "(?:ace|king|queen|jack|ten|nine|eight|seven|six|five|four|three|two|deuce|10|[akqjt2-9])";
  const pairRegex = new RegExp(
    `\\b(${rankToken})(?:\\s*-\\s*|\\s+)(${rankToken})(?:\\s+(suited|offsuit|off|os))?\\b`,
    "i",
  );
  const pairMatch = lower.match(pairRegex);
  if (pairMatch) {
    const raw1 = pairMatch[1].toLowerCase();
    const raw2 = pairMatch[2].toLowerCase();
    const qual = pairMatch[3]?.toLowerCase();
    const hasCardContext =
      Boolean(qual) ||
      raw1.length > 1 ||
      raw2.length > 1 ||
      pairMatch[0].includes("-") ||
      /\b(with|holding|had|hand|suited|offsuit|flopped|rivered)\b/i.test(text);

    const r1 = RANK_MAP[raw1];
    const r2 = RANK_MAP[raw2];
    if (r1 && r2 && hasCardContext) {
      const isSuited = qual === "suited" || (!qual && /\bsuited\b/i.test(lower));
      if (r1 === r2) {
        return [
          { rank: r1, suit: "spades" },
          { rank: r2, suit: "hearts" },
        ];
      }
      return [
        { rank: r1, suit: isSuited ? "spades" : "clubs" },
        { rank: r2, suit: isSuited ? "spades" : "diamonds" },
      ];
    }
  }

  return [];
}

/**
 * Parses a spoken or quick-typed poker highlight sentence into structured fields.
 * Example: "Jake just rivered a straight with 7-2 offsuit for a 400 chip pot"
 */
export function parseHighlightSentence(
  input: string,
  knownPlayers: string[] = [],
): ParsedHighlightResult {
  const cleaned = input.trim().replace(/\s+/g, " ");
  if (!cleaned) {
    return {
      playerName: knownPlayers[0] ?? "Player",
      type: "crazy_hand",
      cards: [],
      caption: "",
    };
  }

  const playerName = detectPlayer(cleaned, knownPlayers);
  const type = detectType(cleaned);
  const cards = detectCards(cleaned);
  const potSize = detectPotSize(cleaned);

  // Clean up leading filler like "Log that " or "Highlight: "
  const caption = cleaned
    .replace(/^(?:log\s+that|highlight\s*:|clip\s+that)\s+/i, "")
    .trim();

  return {
    playerName,
    type,
    cards,
    potSize,
    caption: caption || cleaned,
  };
}

export const VOICE_HIGHLIGHT_EXAMPLES = [
  "Jake just rivered a straight with 7-2 offsuit for a 400 chip pot",
  "Maya bluffed Alex with Ace King suited for 250 chips",
  "Leo got a brutal bad beat with pocket aces cracked for a 600 chip pot",
  'Ethan yelled "I only fold laundry" before calling 300 chips',
] as const;
