import type { CampusId } from "../theme";
import type { CardRank, CardSuit, PlayingCard } from "../types";
import {
  determineHandWinners,
  type HandShowdownOutcome,
} from "./pokerEvaluator";

export type VisionConfidence = "high" | "medium" | "low";

export type VisionMode =
  | "gemini-video"
  | "gemini-frames"
  | "openai-frames"
  | "xai-frames"
  | "text"
  | "fallback"
  | "demo"
  | string;

/** Normalized AI vision output used by the app. */
export interface VisionAnalysis {
  boardCards: PlayingCard[];
  foldedPlayers: string[];
  potEstimate: string;
  actionLog: string[];
  confidence: VisionConfidence;
  visionNotes: string;
  aiSummary: string;
  mode: VisionMode;
  visionUsed: boolean;
}

export interface VisionNormalizeOptions {
  /** Hole cards already locked by players — never allowed on the board. */
  lockedHoleCards?: PlayingCard[];
  /** Seated player names; folded names are matched against these. */
  seatedNames?: string[];
}

const RANK_MAP: Record<string, CardRank> = {
  A: "A",
  ACE: "A",
  K: "K",
  KING: "K",
  Q: "Q",
  QUEEN: "Q",
  J: "J",
  JACK: "J",
  "10": "T",
  T: "T",
  TEN: "T",
  "9": "9",
  "8": "8",
  "7": "7",
  "6": "6",
  "5": "5",
  "4": "4",
  "3": "3",
  "2": "2",
};

const SUIT_MAP: Record<string, CardSuit> = {
  S: "spades",
  SPADE: "spades",
  SPADES: "spades",
  "♠": "spades",
  H: "hearts",
  HEART: "hearts",
  HEARTS: "hearts",
  "♥": "hearts",
  D: "diamonds",
  DIAMOND: "diamonds",
  DIAMONDS: "diamonds",
  "♦": "diamonds",
  C: "clubs",
  CLUB: "clubs",
  CLUBS: "clubs",
  "♣": "clubs",
};

export function cardKeyOf(card: PlayingCard): string {
  return `${card.rank}-${card.suit}`;
}

/**
 * Normalizes a card from AI output. Accepts objects ({ rank, suit }) or
 * shorthand strings ("Ah", "10s", "T♣", "K of hearts"). "10" and "T" both
 * become the app's internal "T" rank. Returns null for anything invalid.
 */
export function normalizeVisionCard(input: unknown): PlayingCard | null {
  if (!input) return null;
  let rankRaw = "";
  let suitRaw = "";
  if (typeof input === "string") {
    const m = input
      .trim()
      .match(
        /^(10|[2-9TJQKA]|ace|king|queen|jack|ten)\s*(?:of\s*)?([shdc♠♥♦♣]|spades?|hearts?|diamonds?|clubs?)$/i,
      );
    if (!m) return null;
    rankRaw = m[1];
    suitRaw = m[2];
  } else if (typeof input === "object") {
    const o = input as Record<string, unknown>;
    rankRaw = typeof o.rank === "string" || typeof o.rank === "number" ? String(o.rank) : "";
    suitRaw = typeof o.suit === "string" ? o.suit : "";
  }
  const rank = RANK_MAP[rankRaw.trim().toUpperCase()];
  const suit = SUIT_MAP[suitRaw.trim().toUpperCase()];
  if (!rank || !suit) return null;
  return { rank, suit };
}

/** Validates board cards: drops invalid/duplicate cards and locked hole cards, caps at 5. */
export function normalizeBoardCards(
  raw: unknown,
  lockedHoleCards: PlayingCard[] = [],
): PlayingCard[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set(lockedHoleCards.map(cardKeyOf));
  const out: PlayingCard[] = [];
  for (const item of raw) {
    const card = normalizeVisionCard(item);
    if (!card) continue;
    const key = cardKeyOf(card);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(card);
    if (out.length === 5) break;
  }
  return out;
}

/** Matches AI-reported folded names to seated players (case-insensitive). */
export function normalizeFoldedPlayers(
  raw: unknown,
  seatedNames: string[] = [],
): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    let name = "";
    if (typeof item === "string") name = item;
    else if (item && typeof item === "object") {
      const n = (item as Record<string, unknown>).name;
      if (typeof n === "string") name = n;
    }
    const clean = name.trim().toLowerCase();
    if (!clean) continue;
    const match =
      seatedNames.find((s) => s.trim().toLowerCase() === clean) ??
      seatedNames.find(
        (s) => s.trim().length >= 3 && clean.includes(s.trim().toLowerCase()),
      );
    if (match && !out.includes(match)) out.push(match);
  }
  // Never fold everyone — at least one player must remain.
  if (seatedNames.length > 0 && out.length >= seatedNames.length) {
    return out.slice(0, seatedNames.length - 1);
  }
  return out;
}

function normalizeStringList(raw: unknown, max: number, maxLen = 140): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    let s = "";
    if (typeof item === "string") s = item;
    else if (item && typeof item === "object") {
      const t = (item as Record<string, unknown>).text;
      if (typeof t === "string") s = t;
    }
    s = s.trim().slice(0, maxLen);
    if (s) out.push(s);
    if (out.length >= max) break;
  }
  return out;
}

function asString(v: unknown, maxLen: number): string {
  return typeof v === "string" ? v.trim().slice(0, maxLen) : "";
}

/** Validates and normalizes any AI vision JSON (including malformed/partial responses). */
export function normalizeVisionResponse(
  raw: unknown,
  options: VisionNormalizeOptions = {},
): VisionAnalysis {
  const obj: Record<string, unknown> =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const conf = asString(obj.confidence, 10).toLowerCase();
  const mode = asString(obj.mode, 40) || (typeof raw === "string" ? "fallback" : "fallback");
  return {
    boardCards: normalizeBoardCards(
      obj.boardCards ?? obj.board ?? obj.communityCards,
      options.lockedHoleCards ?? [],
    ),
    foldedPlayers: normalizeFoldedPlayers(
      obj.foldedPlayers ?? obj.folds,
      options.seatedNames ?? [],
    ),
    potEstimate: asString(obj.potEstimate, 40),
    actionLog: normalizeStringList(obj.actionLog ?? obj.actions, 5),
    confidence: conf === "high" || conf === "medium" ? conf : "low",
    visionNotes: asString(obj.visionNotes, 240),
    aiSummary: asString(obj.aiSummary, 400),
    mode,
    visionUsed: obj.visionUsed === true,
  };
}

export interface VisionShowdownPlayer {
  id?: string;
  name: string;
  university: CampusId;
  holeCards: PlayingCard[];
}

export interface VisionShowdownResult {
  outcome: HandShowdownOutcome | null;
  /** Locked players still in the hand after removing folded players. */
  contenders: VisionShowdownPlayer[];
  folded: VisionShowdownPlayer[];
  /** True when everyone but one player folded (wins without a showdown). */
  wonByFold: boolean;
  headline: string;
}

/**
 * Computes the winner over non-folded players using their locked hole cards
 * and the (AI-detected or host-edited) board.
 */
export function evaluateVisionShowdown(
  boardCards: PlayingCard[],
  players: VisionShowdownPlayer[],
  foldedPlayers: string[] = [],
): VisionShowdownResult {
  const foldedSet = new Set(foldedPlayers.map((n) => n.trim().toLowerCase()));
  const locked = players.filter((p) => p.holeCards.length === 2);
  let contenders = locked.filter((p) => !foldedSet.has(p.name.trim().toLowerCase()));
  const folded = locked.filter((p) => foldedSet.has(p.name.trim().toLowerCase()));
  // Safety: if folds removed everyone, ignore folds.
  if (contenders.length === 0) contenders = locked;

  if (contenders.length === 0) {
    return { outcome: null, contenders, folded, wonByFold: false, headline: "" };
  }

  if (contenders.length === 1 && folded.length > 0) {
    const w = contenders[0];
    return {
      outcome: null,
      contenders,
      folded,
      wonByFold: true,
      headline: `${w.name} (${w.university.toUpperCase()}) won — everyone else folded`,
    };
  }

  if (boardCards.length < 3) {
    return { outcome: null, contenders, folded, wonByFold: false, headline: "" };
  }

  const outcome = determineHandWinners(
    boardCards,
    contenders.map((p, i) => ({
      id: p.id ?? `${p.name}-${i}`,
      name: p.name,
      university: p.university,
      holeCards: p.holeCards,
    })),
  );
  return {
    outcome,
    contenders,
    folded,
    wonByFold: false,
    headline: outcome.headline,
  };
}

/** Short label for the AI Vision pill/banner. */
export function visionBadgeLabel(analysis: VisionAnalysis | null, liveConfigured: boolean): string {
  if (!analysis) return "";
  if (analysis.visionUsed) {
    const conf = analysis.confidence.charAt(0).toUpperCase() + analysis.confidence.slice(1);
    const engine =
      analysis.mode === "gemini-video"
        ? "Gemini video"
        : analysis.mode.endsWith("-frames")
          ? "frames"
          : "";
    return `AI Vision · ${conf} confidence${engine ? ` · ${engine}` : ""}`;
  }
  if (!liveConfigured || analysis.mode === "demo") {
    return "Demo Mode · Connect Supabase + Gemini key for live AI vision";
  }
  if (analysis.mode === "fallback") {
    return "AI Vision unavailable · Add GEMINI_API_KEY in Supabase secrets";
  }
  return "AI commentary only · No board detected, enter cards manually";
}
