import type { CampusId } from "./theme";

export type LedgerMode = "play_chips" | "friendly_ledger";

export type CardRank =
  | "A"
  | "K"
  | "Q"
  | "J"
  | "T"
  | "9"
  | "8"
  | "7"
  | "6"
  | "5"
  | "4"
  | "3"
  | "2";

export type CardSuit = "spades" | "hearts" | "diamonds" | "clubs";

export interface PlayingCard {
  rank: CardRank;
  suit: CardSuit;
}

export type HighlightType =
  | "crazy_hand"
  | "bad_beat"
  | "insane_bluff"
  | "table_quote";

export type ReactionKey = "fire" | "skull" | "clown";

export interface ReactionCounts {
  fire: number;
  skull: number;
  clown: number;
}

export interface PlayerEntry {
  id: string;
  name: string;
  buyInCount: number;
  /** Total chips/points put in (buyInCount * defaultBuyIn + any custom adjustment) */
  totalBuyIn: number;
  /** Final stack at cashout or current stack count */
  finalStack: number;
  /** True when the player joined via Table QR / Join Code */
  joinedViaQr?: boolean;
}

export interface Highlight {
  id: string;
  sessionId: string;
  campus: CampusId;
  type: HighlightType;
  playerName: string;
  cards: PlayingCard[];
  potSize?: number;
  caption: string;
  createdAt: string;
  reactions: ReactionCounts;
  userReacted?: Partial<Record<ReactionKey, boolean>>;
}

export interface PokerSession {
  id: string;
  joinCode: string;
  title: string;
  campus: CampusId;
  location: string;
  mode: LedgerMode;
  defaultBuyIn: number;
  status: "active" | "completed";
  createdAt: string;
  players: PlayerEntry[];
}

export interface GameInvite {
  id: string;
  title: string;
  campus: CampusId;
  location: string;
  dateTimeLabel: string;
  maxSeats: number;
  mode: LedgerMode;
  hostName: string;
  startingChips: number;
  notes: string;
  rsvps: string[];
  waitlist: string[];
  userStatus: "none" | "going" | "waitlist";
}

export interface BlindLevel {
  id: string;
  level: number;
  smallBlind: number;
  bigBlind: number;
  ante: number;
  durationMinutes: number;
}

export interface TournamentState {
  name: string;
  startingStack: number;
  totalEntrants: number;
  playersRemaining: number;
  currentLevelIndex: number;
  secondsRemaining: number;
  isRunning: boolean;
  levels: BlindLevel[];
}

export type TipTab = "game" | "host" | "campus";

export interface DismissedTips {
  game?: boolean;
  host?: boolean;
  campus?: boolean;
}

export interface AppData {
  sessions: PokerSession[];
  highlights: Highlight[];
  invites: GameInvite[];
  tournament: TournamentState;
  selectedCampus: CampusId;
  activeSessionId: string;
  userDisplayName: string;
  /** False on first launch and after Reset Demo Data, so onboarding shows. */
  onboardingCompleted: boolean;
  /** Per-tab Quick Tip banners the user has dismissed. */
  dismissedTips: DismissedTips;
}
