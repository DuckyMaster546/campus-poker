import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createClient,
  type Session,
  type SupabaseClient,
} from "@supabase/supabase-js";
import type { CampusId } from "../theme";
import type {
  LiveTable,
  LoggedHand,
  PlayingCard,
  PublicGameListing,
  SeatedPlayer,
} from "../types";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    SUPABASE_URL.startsWith("https://"),
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: AsyncStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export interface SupabaseProfileRow {
  id: string;
  display_name: string;
  email: string | null;
  university: CampusId;
  edu_verified: boolean;
}

export async function sendEduOtp(
  email: string,
  displayName?: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) {
    return {
      ok: false,
      error: "Supabase is not configured in .env (running in Local Demo mode).",
    };
  }
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      data: displayName ? { display_name: displayName } : undefined,
    },
  });
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function verifyEduOtp(
  email: string,
  token: string,
): Promise<{ ok: boolean; session?: Session | null; error?: string }> {
  if (!supabase) {
    return {
      ok: false,
      error: "Supabase is not configured in .env (running in Local Demo mode).",
    };
  }
  const cleanToken = token.replace(/\D/g, "").slice(0, 6);
  const { data, error } = await supabase.auth.verifyOtp({
    email,
    token: cleanToken,
    type: "email",
  });
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, session: data.session };
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.auth.signOut();
  } catch {
    // ignore offline sign out failure
  }
}

export async function fetchProfileFromSupabase(
  userId: string,
): Promise<SupabaseProfileRow | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name, email, university, edu_verified")
      .eq("id", userId)
      .maybeSingle();
    if (error || !data) return null;
    return data as SupabaseProfileRow;
  } catch {
    return null;
  }
}

export async function upsertProfileToSupabase(
  row: SupabaseProfileRow,
): Promise<SupabaseProfileRow | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from("profiles")
      .upsert(row, { onConflict: "id" })
      .select("id, display_name, email, university, edu_verified")
      .maybeSingle();
    if (error || !data) return null;
    return data as SupabaseProfileRow;
  } catch {
    return null;
  }
}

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

    if (table.seats.length > 0) {
      const seatRows = table.seats
        .filter((s) => isUuid(s.id))
        .map((s) => ({
          id: s.id,
          session_id: table.id,
          display_name: s.name,
          buy_ins: 1,
          total_buy_in: 100,
          final_stack: 100,
          joined_via_qr: Boolean(s.joinedViaQr),
        }));
      if (seatRows.length > 0) {
        await supabase
          .from("session_players")
          .upsert(seatRows, { onConflict: "id" });
      }
    }
  } catch {
    // Offline / local fallback
  }
}

export async function syncSeatToSupabase(
  tableId: string,
  seat: SeatedPlayer,
): Promise<void> {
  if (!supabase || !isUuid(tableId) || !isUuid(seat.id)) return;
  try {
    await supabase.from("session_players").upsert(
      {
        id: seat.id,
        session_id: tableId,
        display_name: seat.name,
        buy_ins: 1,
        total_buy_in: 100,
        final_stack: 100,
        joined_via_qr: Boolean(seat.joinedViaQr),
      },
      { onConflict: "id" },
    );
  } catch {
    // Offline / local fallback
  }
}

export async function syncInviteToSupabase(
  listing: PublicGameListing,
): Promise<void> {
  if (!supabase) return;
  try {
    const cleanId = listing.id.replace(/^pub-/, "");
    if (!isUuid(cleanId)) return;
    await supabase.from("invites").upsert(
      {
        id: cleanId,
        campus: listing.campus,
        title: listing.title,
        host_name: listing.hostName,
        location: listing.location,
        starts_at: new Date().toISOString(),
        max_seats: listing.maxSeats,
        rsvps_json: listing.rsvps.map((r) => r.name),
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

export async function updateHandClipUrlInSupabase(
  handId: string,
  clipUrl: string,
): Promise<void> {
  if (!supabase || !isUuid(handId)) return;
  try {
    await supabase
      .from("table_hands")
      .update({ clip_url: clipUrl })
      .eq("id", handId);
  } catch {
    // Offline / local fallback
  }
}

export interface AnalyzeHandPayload {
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
  winnerUniversity: CampusId | "";
  winnerHandRank: string;
  /** Public Supabase Storage URL of the table clip (Gemini native video path). */
  videoUrl?: string;
  /** Up to 6 base64 JPEG data URLs sampled from the clip. */
  frameImages?: string[];
  seatedPlayers?: string[];
  /** Ask the function to run video/frame vision. */
  vision?: boolean;
}

export interface AnalyzeHandResponse {
  aiSummary: string;
  source?: string;
  mode?: string;
  visionUsed?: boolean;
  boardCards?: unknown;
  foldedPlayers?: unknown;
  potEstimate?: unknown;
  actionLog?: unknown;
  confidence?: unknown;
  visionNotes?: unknown;
}

export async function invokeAnalyzeHandEdge(
  payload: AnalyzeHandPayload,
): Promise<AnalyzeHandResponse | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.functions.invoke("analyze-hand", {
      body: payload,
    });
    if (error || !data || typeof data !== "object") return null;
    return {
      ...(data as AnalyzeHandResponse),
      aiSummary: typeof data.aiSummary === "string" ? data.aiSummary : "",
      source: data.source,
    };
  } catch {
    return null;
  }
}
