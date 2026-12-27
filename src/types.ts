import type { CampusId } from "./theme";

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

export type TableMode = "game" | "tourney";
export type TableVisibility = "public" | "campus";
export type ClipMediaType = "video" | "image";

export interface UserProfile {
  name: string;
  campus: CampusId;
  userId?: string;
  email?: string;
  eduVerified?: boolean;
}

export interface SeatedPlayer {
  id: string;
  name: string;
  university: CampusId;
  holeCards: PlayingCard[];
  locked: boolean;
  joinedViaQr?: boolean;
}

export interface LiveTable {
  id: string;
  joinCode: string; // 6-char uppercase code e.g. UCL482
  title: string;
  campus: CampusId;
  hostName: string;
  hostUniversity: CampusId;
  mode: TableMode;
  visibility: TableVisibility;
  location: string;
  maxSeats: number;
  seats: SeatedPlayer[];
  handNumber: number;
  activeClipUri?: string;
  activeClipDurationSec?: number;
  activeClipMimeType?: string;
  status: "live" | "ended";
  createdAt: string;
}

export interface RevealedPlayerHand {
  name: string;
  university: CampusId;
  cards: PlayingCard[];
  handRank: string;
  detail: string;
  isWinner: boolean;
}

export interface LoggedHand {
  id: string;
  tableId: string;
  tableTitle: string;
  tableMode: TableMode;
  campus: CampusId;
  location: string;
  handNumber: number;
  boardCards: PlayingCard[];
  players: RevealedPlayerHand[];
  winnerName: string;
  winnerUniversity: CampusId;
  winnerHandRank: string;
  aiSummary: string;
  clipUri?: string;
  clipMediaType?: ClipMediaType;
  reactions: {
    fire: number;
    skull: number;
  };
  userReactions: {
    fire?: boolean;
    skull?: boolean;
  };
  revealedAt: string;
}

export interface PublicGameListing {
  id: string;
  title: string;
  campus: CampusId;
  hostName: string;
  hostUniversity: CampusId;
  mode: TableMode;
  location: string;
  startsAt: string;
  maxSeats: number;
  rsvps: { name: string; university: CampusId }[];
  liveJoinCode?: string;
}

export interface BlindLevel {
  level: number;
  smallBlind: number;
  bigBlind: number;
  ante: number;
  durationMinutes: number;
}

export interface PersistedAppState {
  profile: UserProfile;
  hasCompletedOnboarding: boolean;
  tables: LiveTable[];
  hands: LoggedHand[];
  publicGames: PublicGameListing[];
  activeTableId: string | null;
  activeRole: "host" | "player" | null;
  activeSeatPlayerId: string | null;
}
