// Supabase Edge Function: analyze-hand
// AI video vision + broadcast commentary for Campus Poker Table Cam.
//
// Paths (in priority order):
//   1. GEMINI_API_KEY  -> native video + audio understanding of the table clip
//                         (falls back to sampled frame images if the video can't be fetched)
//   2. OPENAI_API_KEY / XAI_API_KEY -> vision over sampled frame images (gpt-4o-mini / grok vision)
//   3. Text-only commentary (any key) when neither video nor frames are provided
//   4. No key / provider error -> deterministic structured fallback (mode: "fallback")
//
// Strictly play-chips entertainment.

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type Rank = "A" | "K" | "Q" | "J" | "T" | "9" | "8" | "7" | "6" | "5" | "4" | "3" | "2";
type Suit = "spades" | "hearts" | "diamonds" | "clubs";

interface Card {
  rank: Rank;
  suit: Suit;
}

interface PlayerInput {
  name: string;
  university: string;
  cards: { rank: string; suit: string }[];
  handRank?: string;
}

interface VisionResult {
  boardCards: Card[];
  foldedPlayers: string[];
  potEstimate: string;
  actionLog: string[];
  confidence: "high" | "medium" | "low";
  visionNotes: string;
  aiSummary: string;
}

const SUIT_SYM: Record<string, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
};

const INLINE_VIDEO_LIMIT = 20 * 1024 * 1024; // inline base64 cap
const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // bucket limit
const MAX_FRAMES = 6;

function fmtCards(cards: { rank: string; suit: string }[]): string {
  return (cards || []).map((c) => `${c.rank}${SUIT_SYM[c.suit] ?? ""}`).join(" ");
}

function buildFallbackSummary(body: {
  transcript?: string;
  boardCards?: { rank: string; suit: string }[];
  players?: PlayerInput[];
  winnerName?: string;
  winnerUniversity?: string;
  winnerHandRank?: string;
}): string {
  const winner = body.winnerName || body.players?.[0]?.name || "Player";
  const uni = (body.winnerUniversity || "UCLA").toUpperCase();
  const rank = body.winnerHandRank || "best hand";
  const board = fmtCards(body.boardCards || []);
  const note = (body.transcript || "").trim();

  if (note) {
    return `${winner} (${uni}) takes it down with ${rank}${board ? ` on ${board}` : ""}. ${note}`;
  }
  const runnerUp = (body.players || []).find((p) => p.name !== winner);
  if (runnerUp) {
    return `${winner} (${uni}) scoops the pot with ${rank} over ${runnerUp.name} (${(runnerUp.university || "").toUpperCase()})${board ? ` as the board ran out ${board}` : ""}.`;
  }
  return `${winner} (${uni}) wins the hand with ${rank}${board ? ` on ${board}` : ""}.`;
}

// ---------------------------------------------------------------------------
// Sanitizers
// ---------------------------------------------------------------------------

const RANK_MAP: Record<string, Rank> = {
  A: "A", ACE: "A",
  K: "K", KING: "K",
  Q: "Q", QUEEN: "Q",
  J: "J", JACK: "J",
  "10": "T", T: "T", TEN: "T",
  "9": "9", "8": "8", "7": "7", "6": "6", "5": "5", "4": "4", "3": "3", "2": "2",
};

const SUIT_MAP: Record<string, Suit> = {
  S: "spades", SPADE: "spades", SPADES: "spades", "♠": "spades",
  H: "hearts", HEART: "hearts", HEARTS: "hearts", "♥": "hearts",
  D: "diamonds", DIAMOND: "diamonds", DIAMONDS: "diamonds", "♦": "diamonds",
  C: "clubs", CLUB: "clubs", CLUBS: "clubs", "♣": "clubs",
};

function normalizeCard(input: unknown): Card | null {
  if (!input) return null;
  let rankRaw = "";
  let suitRaw = "";
  if (typeof input === "string") {
    const s = input.trim();
    const m = s.match(/^(10|[2-9TJQKA]|ace|king|queen|jack|ten)\s*(?:of\s*)?([shdc♠♥♦♣]|spades?|hearts?|diamonds?|clubs?)$/i);
    if (!m) return null;
    rankRaw = m[1];
    suitRaw = m[2];
  } else if (typeof input === "object") {
    const o = input as Record<string, unknown>;
    rankRaw = String(o.rank ?? o.value ?? "");
    suitRaw = String(o.suit ?? "");
  }
  const rank = RANK_MAP[rankRaw.trim().toUpperCase()];
  const suit = SUIT_MAP[suitRaw.trim().toUpperCase()];
  if (!rank || !suit) return null;
  return { rank, suit };
}

const cardKey = (c: Card) => `${c.rank}-${c.suit}`;

function sanitizeBoard(raw: unknown, holeCards: Card[]): Card[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set(holeCards.map(cardKey));
  const out: Card[] = [];
  for (const item of raw) {
    const card = normalizeCard(item);
    if (!card) continue;
    const key = cardKey(card);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(card);
    if (out.length === 5) break;
  }
  return out;
}

function sanitizeFolded(raw: unknown, seated: string[]): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    const name = typeof item === "string"
      ? item
      : item && typeof item === "object"
      ? String((item as Record<string, unknown>).name ?? "")
      : "";
    const clean = name.trim();
    if (!clean) continue;
    const match = seated.find((s) => s.toLowerCase() === clean.toLowerCase()) ??
      seated.find((s) => clean.toLowerCase().includes(s.toLowerCase()) && s.length >= 3);
    if (match && !out.includes(match)) out.push(match);
  }
  // Never mark everyone folded.
  if (seated.length > 0 && out.length >= seated.length) return out.slice(0, seated.length - 1);
  return out;
}

function sanitizeStrings(raw: unknown, max: number, maxLen = 140): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => (typeof x === "string" ? x : x && typeof x === "object" ? String((x as Record<string, unknown>).text ?? "") : ""))
    .map((s) => s.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, max);
}

function sanitizeVision(parsed: Record<string, unknown>, holeCards: Card[], seated: string[]): VisionResult {
  const conf = String(parsed.confidence ?? "").toLowerCase();
  return {
    boardCards: sanitizeBoard(parsed.boardCards ?? parsed.board ?? parsed.communityCards, holeCards),
    foldedPlayers: sanitizeFolded(parsed.foldedPlayers ?? parsed.folds, seated),
    potEstimate: typeof parsed.potEstimate === "string" ? parsed.potEstimate.trim().slice(0, 40) : "",
    actionLog: sanitizeStrings(parsed.actionLog ?? parsed.actions, 5),
    confidence: conf === "high" || conf === "medium" ? conf : "low",
    visionNotes: typeof parsed.visionNotes === "string" ? parsed.visionNotes.trim().slice(0, 240) : "",
    aiSummary: typeof parsed.aiSummary === "string" ? parsed.aiSummary.trim().slice(0, 400) : "",
  };
}

function parseJsonLoose(text: string): Record<string, unknown> | null {
  if (!text) return null;
  const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    const v = JSON.parse(cleaned);
    return v && typeof v === "object" ? v as Record<string, unknown> : null;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        const v = JSON.parse(cleaned.slice(start, end + 1));
        return v && typeof v === "object" ? v as Record<string, unknown> : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

function buildVisionPrompt(ctx: {
  tableTitle: string;
  transcript: string;
  seated: string[];
  players: PlayerInput[];
  boardCards: { rank: string; suit: string }[];
  winnerName: string;
  winnerHandRank: string;
  source: string;
}): string {
  const locked = ctx.players
    .filter((p) => Array.isArray(p.cards) && p.cards.length > 0)
    .map((p) => `- ${p.name} (${(p.university || "").toUpperCase()}): ${fmtCards(p.cards)}`)
    .join("\n");
  return `You are the AI vision + broadcast desk for Campus Poker, a college dorm poker app (strictly play-chips entertainment, never real money).
You are given ${ctx.source} of a poker table filmed from a phone propped facing the table. Watch the footage and, if audio is present, listen to the table talk (e.g. "fold", "all in", "call", "raise").

Table: ${ctx.tableTitle}
Seated players: ${ctx.seated.join(", ") || "unknown"}
Players' privately locked hole cards (already known — do NOT try to read hole cards from the video):
${locked || "- none provided"}
${ctx.boardCards.length ? `Board cards the host already entered: ${fmtCards(ctx.boardCards)}` : ""}
${ctx.winnerName ? `Showdown winner computed from locked cards (if known): ${ctx.winnerName}${ctx.winnerHandRank ? ` with ${ctx.winnerHandRank}` : ""}` : ""}
Host note: ${ctx.transcript || "none"}

Extract ONLY what is clearly visible or audible:
- boardCards: the community cards dealt face-up in the CENTER of the table (flop, then turn, then river), in deal order, up to 5. Each is { "rank": "A"|"K"|"Q"|"J"|"10"|"9"|"8"|"7"|"6"|"5"|"4"|"3"|"2", "suit": "spades"|"hearts"|"diamonds"|"clubs" }. Never include players' hole cards, never guess a card you cannot clearly read, never invent cards. If the river was never dealt, return fewer than 5.
- foldedPlayers: names (exactly as in the seated list) of players who visibly mucked/folded or audibly said fold.
- potEstimate: short string like "~450 chips", or "" if unclear.
- actionLog: 2-5 short play-by-play strings, e.g. "Flop A♠ K♦ 7♣ — Maya bets big", "Jordan goes all-in on the river".
- confidence: "high" | "medium" | "low" based on how clearly the board cards are visible.
- visionNotes: 1 short sentence about visibility/lighting or what you saw.
- aiSummary: 1-2 energetic Hustler Casino Live-style sentences summarizing the hand and winner (play-chips entertainment only).

Return ONLY a JSON object with exactly these keys: boardCards, foldedPlayers, potEstimate, actionLog, confidence, visionNotes, aiSummary.`;
}

// ---------------------------------------------------------------------------
// Media helpers
// ---------------------------------------------------------------------------

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function isAllowedVideoUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const allowedHost = supabaseUrl ? new URL(supabaseUrl).host : null;
    if (allowedHost && u.host !== allowedHost) return false;
    if (!allowedHost && !u.host.endsWith(".supabase.co")) return false;
    return u.pathname.includes("/storage/v1/object/");
  } catch {
    return false;
  }
}

function guessVideoMime(url: string, header: string | null): string {
  const h = (header || "").split(";")[0].trim().toLowerCase();
  if (h.startsWith("video/")) return h === "video/mov" ? "video/quicktime" : h;
  const lower = url.toLowerCase().split("?")[0];
  if (lower.endsWith(".mov")) return "video/quicktime";
  if (lower.endsWith(".webm")) return "video/webm";
  if (lower.endsWith(".3gp")) return "video/3gpp";
  return "video/mp4";
}

async function fetchVideo(url: string): Promise<{ bytes: Uint8Array; mimeType: string } | null> {
  if (!isAllowedVideoUrl(url)) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const len = Number(res.headers.get("content-length") || "0");
    if (len > MAX_VIDEO_BYTES) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > MAX_VIDEO_BYTES) return null;
    return { bytes: buf, mimeType: guessVideoMime(url, res.headers.get("content-type")) };
  } catch {
    return null;
  }
}

interface FramePart {
  mimeType: string;
  data: string;
}

function parseFrameImages(raw: unknown): FramePart[] {
  if (!Array.isArray(raw)) return [];
  const out: FramePart[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const m = item.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/);
    if (m) {
      out.push({ mimeType: m[1] === "image/jpg" ? "image/jpeg" : m[1], data: m[2].replace(/\s/g, "") });
    } else if (/^[A-Za-z0-9+/=]+$/.test(item) && item.length > 100) {
      out.push({ mimeType: "image/jpeg", data: item });
    }
    if (out.length >= MAX_FRAMES) break;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Gemini
// ---------------------------------------------------------------------------

const GEMINI_MODELS = ["gemini-2.5-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"];

async function uploadGeminiFile(
  key: string,
  bytes: Uint8Array,
  mimeType: string,
): Promise<{ uri: string; mimeType: string; name: string } | null> {
  try {
    const start = await fetch(`https://generativelanguage.googleapis.com/upload/v1beta/files?key=${key}`, {
      method: "POST",
      headers: {
        "X-Goog-Upload-Protocol": "resumable",
        "X-Goog-Upload-Command": "start",
        "X-Goog-Upload-Header-Content-Length": String(bytes.byteLength),
        "X-Goog-Upload-Header-Content-Type": mimeType,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ file: { display_name: "campus-poker-table-clip" } }),
    });
    const uploadUrl = start.headers.get("x-goog-upload-url");
    if (!start.ok || !uploadUrl) return null;
    const up = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        "Content-Length": String(bytes.byteLength),
        "X-Goog-Upload-Offset": "0",
        "X-Goog-Upload-Command": "upload, finalize",
      },
      body: bytes as unknown as BodyInit,
    });
    if (!up.ok) return null;
    let file = (await up.json())?.file;
    for (let i = 0; i < 30 && file?.state === "PROCESSING"; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const poll = await fetch(`https://generativelanguage.googleapis.com/v1beta/${file.name}?key=${key}`);
      if (!poll.ok) break;
      file = await poll.json();
    }
    if (!file?.uri || file.state !== "ACTIVE") return null;
    return { uri: file.uri, mimeType: file.mimeType || mimeType, name: file.name };
  } catch {
    return null;
  }
}

async function callGemini(
  key: string,
  mediaParts: Record<string, unknown>[],
  prompt: string,
): Promise<Record<string, unknown> | null> {
  for (const model of GEMINI_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [...mediaParts, { text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
          }),
        },
      );
      if (res.status === 404 || res.status === 400) {
        // Model unavailable -> try next model in the list
        const errText = await res.text();
        if (res.status === 400 && !/model/i.test(errText)) return null;
        continue;
      }
      if (!res.ok) return null;
      const json = await res.json();
      const parts = json?.candidates?.[0]?.content?.parts;
      const text = Array.isArray(parts) ? parts.map((p: { text?: string }) => p?.text ?? "").join("") : "";
      const parsed = parseJsonLoose(text);
      if (parsed) return parsed;
      return null;
    } catch {
      return null;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// OpenAI / xAI (OpenAI-compatible chat completions with image_url parts)
// ---------------------------------------------------------------------------

async function callVisionChat(
  endpoint: string,
  key: string,
  models: string[],
  frames: FramePart[],
  prompt: string,
): Promise<Record<string, unknown> | null> {
  for (const model of models) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                ...frames.map((f) => ({
                  type: "image_url",
                  image_url: { url: `data:${f.mimeType};base64,${f.data}`, detail: "high" },
                })),
              ],
            },
          ],
        }),
      });
      if (res.status === 404 || res.status === 400) continue; // model may be retired; try next
      if (!res.ok) return null;
      const json = await res.json();
      const parsed = parseJsonLoose(String(json?.choices?.[0]?.message?.content ?? ""));
      if (parsed) return parsed;
      return null;
    } catch {
      return null;
    }
  }
  return null;
}

async function callTextCommentary(
  provider: { endpoint: string; key: string; model: string } | null,
  geminiKey: string | undefined,
  prompt: string,
): Promise<string | null> {
  try {
    if (geminiKey) {
      const parsed = await callGemini(geminiKey, [], prompt + '\nReturn ONLY JSON: { "aiSummary": string }');
      if (parsed && typeof parsed.aiSummary === "string" && parsed.aiSummary.trim()) return parsed.aiSummary.trim();
    }
    if (provider) {
      const res = await fetch(provider.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${provider.key}` },
        body: JSON.stringify({
          model: provider.model,
          temperature: 0.5,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "You are a punchy college poker broadcast commentator (think Hustler Casino Live for dorm rooms, strictly play-chips entertainment). Return JSON with one field: { \"aiSummary\": string } (1-2 short energetic sentences summarizing the hand reveal and winner).",
            },
            { role: "user", content: prompt },
          ],
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const parsed = parseJsonLoose(String(json?.choices?.[0]?.message?.content ?? ""));
        if (parsed && typeof parsed.aiSummary === "string" && parsed.aiSummary.trim()) return parsed.aiSummary.trim();
      }
    }
  } catch {
    // fall through
  }
  return null;
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const tableTitle = String(body?.tableTitle ?? "Dorm Table");
    const transcript = String(body?.transcript ?? "").trim();
    const boardCardsInput: { rank: string; suit: string }[] = Array.isArray(body?.boardCards) ? body.boardCards.slice(0, 5) : [];
    const players: PlayerInput[] = Array.isArray(body?.players)
      ? body.players.filter((p: unknown) => p && typeof p === "object").map((p: PlayerInput) => ({
        name: String(p.name ?? "Player"),
        university: String(p.university ?? ""),
        cards: Array.isArray(p.cards) ? p.cards : [],
        handRank: p.handRank ? String(p.handRank) : undefined,
      }))
      : [];
    const seated: string[] = Array.isArray(body?.seatedPlayers) && body.seatedPlayers.length
      ? body.seatedPlayers.map((s: unknown) => String(s)).filter(Boolean)
      : players.map((p) => p.name);
    const winnerName = String(body?.winnerName ?? "");
    const winnerUniversity = String(body?.winnerUniversity ?? "ucla");
    const winnerHandRank = String(body?.winnerHandRank ?? "");
    const videoUrl = typeof body?.videoUrl === "string" ? body.videoUrl.trim() : "";
    const frames = parseFrameImages(body?.frameImages);
    const wantsVision = Boolean(videoUrl) || frames.length > 0 || body?.vision === true;

    const holeCards: Card[] = players
      .flatMap((p) => p.cards)
      .map(normalizeCard)
      .filter((c): c is Card => Boolean(c));

    const geminiKey = Deno.env.get("GEMINI_API_KEY") || undefined;
    const openaiKey = Deno.env.get("OPENAI_API_KEY") || undefined;
    const xaiKey = Deno.env.get("XAI_API_KEY") || undefined;
    const textProvider = xaiKey
      ? { endpoint: "https://api.x.ai/v1/chat/completions", key: xaiKey, model: "grok-3-mini" }
      : openaiKey
      ? { endpoint: "https://api.openai.com/v1/chat/completions", key: openaiKey, model: "gpt-4o-mini" }
      : null;

    const base = { winnerName, winnerUniversity, winnerHandRank };
    const fallbackSummary = buildFallbackSummary({
      transcript,
      boardCards: boardCardsInput,
      players,
      winnerName,
      winnerUniversity,
      winnerHandRank,
    });

    const promptCtx = {
      tableTitle,
      transcript,
      seated,
      players,
      boardCards: boardCardsInput,
      winnerName,
      winnerHandRank,
    };

    let visionNotesFallback = "";

    if (wantsVision) {
      // 1) Gemini native video (+ audio)
      if (geminiKey) {
        let mediaParts: Record<string, unknown>[] = [];
        let mode = "";
        let uploadedName: string | null = null;

        if (videoUrl) {
          const video = await fetchVideo(videoUrl);
          if (video) {
            if (video.bytes.byteLength <= INLINE_VIDEO_LIMIT) {
              mediaParts = [{ inline_data: { mime_type: video.mimeType, data: bytesToBase64(video.bytes) } }];
              mode = "gemini-video";
            } else {
              const file = await uploadGeminiFile(geminiKey, video.bytes, video.mimeType);
              if (file) {
                mediaParts = [{ file_data: { mime_type: file.mimeType, file_uri: file.uri } }];
                uploadedName = file.name;
                mode = "gemini-video";
              }
            }
          }
          if (!mediaParts.length) visionNotesFallback = "Couldn't fetch the uploaded video; ";
        }

        if (!mediaParts.length && frames.length) {
          mediaParts = frames.map((f) => ({ inline_data: { mime_type: f.mimeType, data: f.data } }));
          mode = "gemini-frames";
        }

        if (mediaParts.length) {
          const prompt = buildVisionPrompt({
            ...promptCtx,
            source: mode === "gemini-video"
              ? "a video clip (with audio)"
              : `${frames.length} sampled still frames in chronological order`,
          });
          const parsed = await callGemini(geminiKey, mediaParts, prompt);
          if (uploadedName) {
            fetch(`https://generativelanguage.googleapis.com/v1beta/${uploadedName}?key=${geminiKey}`, { method: "DELETE" }).catch(() => {});
          }
          if (parsed) {
            const v = sanitizeVision(parsed, holeCards, seated);
            return json({
              ...v,
              aiSummary: v.aiSummary || fallbackSummary,
              visionNotes: v.visionNotes || (mode === "gemini-video" ? "Watched the table clip with Gemini." : "Read sampled frames from the table clip."),
              ...base,
              mode,
              visionUsed: true,
              source: "gemini",
            });
          }
          visionNotesFallback += "Gemini vision didn't return a usable result; ";
        }
      }

      // 2) OpenAI / xAI over sampled frames
      if (frames.length && (openaiKey || xaiKey)) {
        const useOpenAI = Boolean(openaiKey);
        const prompt = buildVisionPrompt({
          ...promptCtx,
          source: `${frames.length} sampled still frames in chronological order`,
        });
        const parsed = useOpenAI
          ? await callVisionChat("https://api.openai.com/v1/chat/completions", openaiKey!, ["gpt-4o-mini", "gpt-4o"], frames, prompt)
          : await callVisionChat("https://api.x.ai/v1/chat/completions", xaiKey!, ["grok-2-vision-1212", "grok-4", "grok-2-vision"], frames, prompt);
        if (parsed) {
          const v = sanitizeVision(parsed, holeCards, seated);
          return json({
            ...v,
            aiSummary: v.aiSummary || fallbackSummary,
            visionNotes: v.visionNotes || "Read sampled frames from the table clip.",
            ...base,
            mode: useOpenAI ? "openai-frames" : "xai-frames",
            visionUsed: true,
            source: useOpenAI ? "openai" : "xai",
          });
        }
        visionNotesFallback += "Frame vision didn't return a usable result; ";
      }
    }

    // 3) Text-only commentary
    const anyKey = Boolean(geminiKey || openaiKey || xaiKey);
    const playerLines = players
      .map((p) => `- ${p.name} (${(p.university || "").toUpperCase()}): ${fmtCards(p.cards)}${p.handRank ? ` -> ${p.handRank}` : ""}`)
      .join("\n");
    const textPrompt = `Table: ${tableTitle}\nBoard: ${fmtCards(boardCardsInput)}\nPlayers:\n${playerLines}\nWinner: ${winnerName} (${winnerUniversity.toUpperCase()}) with ${winnerHandRank}\nTable cam note: ${transcript || "none"}`;

    if (anyKey) {
      const summary = await callTextCommentary(textProvider, geminiKey, textPrompt);
      if (summary) {
        return json({
          aiSummary: summary,
          boardCards: [],
          foldedPlayers: [],
          potEstimate: "",
          actionLog: [],
          confidence: "low",
          visionNotes: wantsVision
            ? `${visionNotesFallback}used text commentary instead. Enter the board manually if needed.`
            : "",
          ...base,
          mode: "text",
          visionUsed: false,
          source: "llm",
        });
      }
    }

    // 4) Fallback (no key or providers failed)
    return json({
      aiSummary: fallbackSummary,
      boardCards: [],
      foldedPlayers: [],
      potEstimate: "",
      actionLog: [],
      confidence: "low",
      visionNotes: wantsVision
        ? anyKey
          ? `${visionNotesFallback}AI vision unavailable right now — enter the board manually.`
          : "No AI key configured — add GEMINI_API_KEY (or OPENAI_API_KEY / XAI_API_KEY) in Supabase Edge Function Secrets for live AI vision."
        : "",
      ...base,
      mode: "fallback",
      visionUsed: false,
      source: "fallback",
    });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Failed to analyze hand" }, 500);
  }
});
