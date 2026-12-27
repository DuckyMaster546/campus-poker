import "react-native-url-polyfill/auto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { CampusId } from "../theme";
import type { LiveTable, LoggedHand, PlayingCard } from "../types";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    SUPABASE_URL.startsWith("https://"),
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

export function normalizeJoinCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

export function formatJoinCode(code: string): string {
  const clean = normalizeJoinCode(code);
  if (clean.length <= 3) return clean;
  return `${clean.slice(0, 3)}-${clean.slice(3)}`;
}

export function generateJoinCode(campus: CampusId): string {
  const prefixMap: Record<CampusId, string> = {
    ucla: "UCL",
    usc: "USC",
    berkeley: "CAL",
    stanford: "STN",
  };
  const num = Math.floor(100 + Math.random() * 900);
  return `${prefixMap[campus]}${num}`;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function createUuid(): string {
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  if (g.crypto?.randomUUID) {
    return g.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function isUuid(id: string): boolean {
  return UUID_REGEX.test(id);
}

export async function syncTableToSupabase(table: LiveTable): Promise<void> {
  if (!supabase || !isUuid(table.id)) return;
  try {
    await supabase.from("sessions").upsert(
      {
        id: table.id,
        join_code: normalizeJoinCode(table.joinCode),
        title: table.title,
        campus: table.campus,
        location: table.location,
        mode: "play_chips",
        default_buy_in: 100,
        status: table.status === "live" ? "active" : "completed",
      },
      { onConflict: "id" },
    );
  } catch {
    // Offline / local fallback
  }
}

export async function syncHandRevealToSupabase(hand: LoggedHand): Promise<void> {
  if (!supabase || !isUuid(hand.tableId) || !isUuid(hand.id)) return;
  try {
    await supabase.from("table_hands").upsert(
      {
        id: hand.id,
        session_id: hand.tableId,
        hand_number: hand.handNumber,
        board_cards: hand.boardCards,
        winner_name: hand.winnerName,
        winner_university: hand.winnerUniversity,
        winner_hand_rank: hand.winnerHandRank,
        clip_url: hand.clipUri ?? null,
        ai_summary: hand.aiSummary,
        revealed_at: hand.revealedAt,
      },
      { onConflict: "id" },
    );

    if (hand.players.length > 0) {
      await supabase.from("hand_hole_cards").upsert(
        hand.players.map((p) => ({
          hand_id: hand.id,
          player_name: p.name,
          university: p.university,
          cards: p.cards,
        })),
        { onConflict: "hand_id,player_name" },
      );
    }
  } catch {
    // Offline / local fallback
  }
}

export async function invokeAnalyzeHandEdge(payload: {
  tableTitle: string;
  transcript?: string;
  boardCards: PlayingCard[];
  players: {
    name: string;
    university: CampusId;
    cards: PlayingCard[];
    handRank: string;
  }[];
  winnerName: string;
  winnerUniversity: CampusId;
  winnerHandRank: string;
}): Promise<{ aiSummary: string; source?: string } | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.functions.invoke("analyze-hand", {
      body: payload,
    });
    if (error || !data || typeof data.aiSummary !== "string") return null;
    return { aiSummary: data.aiSummary, source: data.source };
  } catch {
    return null;
  }
}
