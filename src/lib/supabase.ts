import "react-native-url-polyfill/auto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { CampusId } from "../theme";
import type {
  Highlight,
  HighlightType,
  LedgerMode,
  PlayerEntry,
  PlayingCard,
  PokerSession,
  ReactionCounts,
} from "../types";
import type { ChipCounts } from "./chipCounter";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : null;

const CAMPUS_PREFIX: Record<CampusId, string> = {
  ucla: "UCL",
  usc: "USC",
  berkeley: "CAL",
  stanford: "STN",
};

const CODE_CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function generateJoinCode(campus: CampusId): string {
  const prefix = CAMPUS_PREFIX[campus] ?? "PKR";
  let suffix = "";
  for (let i = 0; i < 3; i += 1) {
    suffix += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return `${prefix}${suffix}`;
}

export function normalizeJoinCode(input: string): string {
  return input.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 6);
}

export function formatJoinCode(code: string): string {
  const clean = normalizeJoinCode(code);
  if (clean.length <= 3) return clean;
  return `${clean.slice(0, 3)}-${clean.slice(3)}`;
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

export function createClientUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// Remote DB row types
interface RemoteSessionRow {
  id: string;
  join_code: string;
  title: string;
  campus: string;
  location: string;
  mode: string;
  default_buy_in: number;
  status: string;
  created_at: string;
}

interface RemotePlayerRow {
  id: string;
  session_id: string;
  display_name: string;
  buy_ins: number;
  total_buy_in: number;
  final_stack: number;
  joined_via_qr: boolean;
}

interface RemoteHighlightRow {
  id: string;
  session_id: string | null;
  campus: string;
  type: string;
  player_name: string;
  cards: PlayingCard[] | null;
  pot_size: number | null;
  caption: string;
  reactions_json: ReactionCounts | null;
  created_at: string;
}

function toCampusId(value: string): CampusId {
  if (value === "ucla" || value === "usc" || value === "berkeley" || value === "stanford") {
    return value;
  }
  return "ucla";
}

function mapRemotePlayer(row: RemotePlayerRow): PlayerEntry {
  return {
    id: row.id,
    name: row.display_name,
    buyInCount: row.buy_ins,
    totalBuyIn: row.total_buy_in,
    finalStack: row.final_stack,
    joinedViaQr: row.joined_via_qr,
  };
}

export function mapRemoteHighlight(row: RemoteHighlightRow): Highlight {
  return {
    id: row.id,
    sessionId: row.session_id ?? "",
    campus: toCampusId(row.campus),
    type: (row.type as HighlightType) || "crazy_hand",
    playerName: row.player_name,
    cards: Array.isArray(row.cards) ? row.cards : [],
    potSize: row.pot_size ?? undefined,
    caption: row.caption,
    createdAt: row.created_at,
    reactions: row.reactions_json ?? { fire: 0, skull: 0, clown: 0 },
  };
}

export async function fetchSessionByJoinCode(
  rawCode: string,
): Promise<{ session: PokerSession; highlights: Highlight[] } | null> {
  if (!supabase) return null;
  const code = normalizeJoinCode(rawCode);
  if (code.length !== 6) return null;

  const { data: sessionRow, error } = await supabase
    .from("sessions")
    .select("*")
    .eq("join_code", code)
    .maybeSingle<RemoteSessionRow>();

  if (error || !sessionRow) return null;

  const [playersRes, highlightsRes] = await Promise.all([
    supabase
      .from("session_players")
      .select("*")
      .eq("session_id", sessionRow.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("highlights")
      .select("*")
      .eq("session_id", sessionRow.id)
      .order("created_at", { ascending: false }),
  ]);

  const players = ((playersRes.data ?? []) as RemotePlayerRow[]).map(mapRemotePlayer);
  const highlights = ((highlightsRes.data ?? []) as RemoteHighlightRow[]).map(mapRemoteHighlight);

  return {
    session: {
      id: sessionRow.id,
      joinCode: sessionRow.join_code,
      title: sessionRow.title,
      campus: toCampusId(sessionRow.campus),
      location: sessionRow.location,
      mode: (sessionRow.mode as LedgerMode) === "friendly_ledger" ? "friendly_ledger" : "play_chips",
      defaultBuyIn: sessionRow.default_buy_in,
      status: sessionRow.status === "completed" ? "completed" : "active",
      createdAt: sessionRow.created_at,
      players,
    },
    highlights,
  };
}

export async function syncSessionToSupabase(session: PokerSession): Promise<void> {
  if (!supabase || !isUuid(session.id)) return;
  await supabase.from("sessions").upsert(
    {
      id: session.id,
      join_code: normalizeJoinCode(session.joinCode),
      title: session.title,
      campus: session.campus,
      location: session.location,
      mode: session.mode,
      default_buy_in: session.defaultBuyIn,
      status: session.status,
    },
    { onConflict: "id" },
  );

  if (session.players.length > 0) {
    const validPlayers = session.players.filter((p) => isUuid(p.id));
    if (validPlayers.length > 0) {
      await supabase.from("session_players").upsert(
        validPlayers.map((p) => ({
          id: p.id,
          session_id: session.id,
          display_name: p.name,
          buy_ins: p.buyInCount,
          total_buy_in: p.totalBuyIn,
          final_stack: p.finalStack,
          joined_via_qr: Boolean(p.joinedViaQr),
        })),
        { onConflict: "id" },
      );
    }
  }
}

export async function syncPlayerToSupabase(
  sessionId: string,
  player: PlayerEntry,
): Promise<void> {
  if (!supabase || !isUuid(sessionId) || !isUuid(player.id)) return;
  await supabase.from("session_players").upsert(
    {
      id: player.id,
      session_id: sessionId,
      display_name: player.name,
      buy_ins: player.buyInCount,
      total_buy_in: player.totalBuyIn,
      final_stack: player.finalStack,
      joined_via_qr: Boolean(player.joinedViaQr),
    },
    { onConflict: "id" },
  );
}

export async function deletePlayerFromSupabase(playerId: string): Promise<void> {
  if (!supabase || !isUuid(playerId)) return;
  await supabase.from("session_players").delete().eq("id", playerId);
}

export async function syncHighlightToSupabase(highlight: Highlight): Promise<void> {
  if (!supabase || !isUuid(highlight.id)) return;
  await supabase.from("highlights").upsert(
    {
      id: highlight.id,
      session_id: isUuid(highlight.sessionId) ? highlight.sessionId : null,
      campus: highlight.campus,
      type: highlight.type,
      player_name: highlight.playerName,
      cards: highlight.cards,
      pot_size: highlight.potSize ?? null,
      caption: highlight.caption,
      reactions_json: highlight.reactions,
    },
    { onConflict: "id" },
  );
}

export async function invokeParseHighlightEdge(
  transcript: string,
  players: string[],
): Promise<{
  playerName: string;
  type: HighlightType;
  cards: PlayingCard[];
  potSize?: number;
  caption: string;
  source?: string;
} | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.functions.invoke("parse-highlight", {
      body: { transcript, players },
    });
    if (error || !data) return null;
    return data;
  } catch {
    return null;
  }
}

export async function invokeCountChipsEdge(
  imageBase64: string,
  mimeType: string,
): Promise<{
  counts: ChipCounts | null;
  confidence: string;
  note: string;
} | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.functions.invoke("count-chips", {
      body: { imageBase64, mimeType },
    });
    if (error || !data) return null;
    return data;
  } catch {
    return null;
  }
}
