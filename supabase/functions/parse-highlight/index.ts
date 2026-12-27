import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type HighlightType = "crazy_hand" | "bad_beat" | "insane_bluff" | "table_quote";

interface ParsedCard {
  rank: string;
  suit: "spades" | "hearts" | "diamonds" | "clubs";
}

interface ParsedHighlight {
  playerName: string;
  type: HighlightType;
  cards: ParsedCard[];
  potSize?: number;
  caption: string;
  source: "llm" | "heuristic";
}

const RANK_WORDS: Record<string, string> = {
  ace: "A", aces: "A", a: "A",
  king: "K", kings: "K", k: "K",
  queen: "Q", queens: "Q", q: "Q",
  jack: "J", jacks: "J", j: "J",
  ten: "T", tens: "T", "10": "T", t: "T",
  nine: "9", nines: "9", "9": "9",
  eight: "8", eights: "8", "8": "8",
  seven: "7", sevens: "7", "7": "7",
  six: "6", sixes: "6", "6": "6",
  five: "5", fives: "5", "5": "5",
  four: "4", fours: "4", "4": "4",
  three: "3", threes: "3", "3": "3",
  two: "2", twos: "2", deuce: "2", deuces: "2", "2": "2",
};

function heuristicParse(transcript: string, knownPlayers: string[] = []): ParsedHighlight {
  const cleaned = transcript.trim().replace(/\s+/g, " ");
  const lower = cleaned.toLowerCase();

  // Type detection
  let type: HighlightType = "crazy_hand";
  if (/\b(bluff|bluffed|bluffing|air|nothing|triple barrel|jammed with air)\b/i.test(lower)) {
    type = "insane_bluff";
  } else if (/\b(bad beat|cooler|sucked out|suckout|one-outer|1-outer|rivered|cracked)\b/i.test(lower)) {
    type = "bad_beat";
  } else if (/\b(said|quote|quoted|yelled|screamed)\b|["“”]/.test(cleaned)) {
    type = "table_quote";
  }

  // Player detection
  let playerName = "";
  for (const p of knownPlayers) {
    if (p && new RegExp(`\\b${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(cleaned)) {
      playerName = p;
      break;
    }
  }
  if (!playerName) {
    const firstWordMatch = cleaned.match(/^([A-Z][a-zA-Z'’-]{1,20})\b/);
    if (firstWordMatch && !["The", "A", "An", "Just", "Someone", "Player"].includes(firstWordMatch[1])) {
      playerName = firstWordMatch[1];
    } else {
      playerName = knownPlayers[0] || "Player";
    }
  }

  // Pot size detection
  let potSize: number | undefined;
  const potMatch =
    cleaned.match(/(?:for\s+(?:a\s+)?|pot\s+(?:of\s+)?)(\d{1,6})\s*(?:chip|chips|pt|pts|points)?/i) ||
    cleaned.match(/(\d{1,6})\s*(?:-|\s)*(?:chip|chips)\b/i);
  if (potMatch) {
    const n = Number.parseInt(potMatch[1], 10);
    if (Number.isFinite(n) && n > 0) potSize = n;
  }

  // Cards detection
  const cards: ParsedCard[] = [];
  const pocketMatch = lower.match(/pocket\s+(aces|kings|queens|jacks|tens|nines|eights|sevens|sixes|fives|fours|threes|twos|deuces|[akqjt2-9]|10)/i);
  if (pocketMatch) {
    const rank = RANK_WORDS[pocketMatch[1].toLowerCase()];
    if (rank) {
      cards.push({ rank, suit: "spades" }, { rank, suit: "hearts" });
    }
  } else {
    const suitedHint = /\bsuited\b|\bs\b/i.test(lower);
    const pairMatch = lower.match(/\b(ace|king|queen|jack|ten|nine|eight|seven|six|five|four|three|two|deuce|10|[akqjt2-9])(?:\s*-\s*|\s+)(ace|king|queen|jack|ten|nine|eight|seven|six|five|four|three|two|deuce|10|[akqjt2-9])(?:\s+(suited|offsuit|off|os))?\b/i);
    if (pairMatch) {
      const r1 = RANK_WORDS[pairMatch[1].toLowerCase()];
      const r2 = RANK_WORDS[pairMatch[2].toLowerCase()];
      const isSuited = pairMatch[3] ? pairMatch[3].toLowerCase() === "suited" : suitedHint;
      if (r1 && r2) {
        cards.push(
          { rank: r1, suit: isSuited ? "spades" : "clubs" },
          { rank: r2, suit: isSuited ? "spades" : "diamonds" },
        );
      }
    }
  }

  return {
    playerName,
    type,
    cards,
    potSize,
    caption: cleaned,
    source: "heuristic",
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  try {
    const body = await req.json();
    const transcript = typeof body?.transcript === "string" ? body.transcript.trim() : "";
    const knownPlayers: string[] = Array.isArray(body?.players) ? body.players : [];

    if (!transcript) {
      return new Response(JSON.stringify({ error: "transcript is required" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const xaiKey = Deno.env.get("XAI_API_KEY");
    const openaiKey = Deno.env.get("OPENAI_API_KEY");

    if (xaiKey || openaiKey) {
      const endpoint = xaiKey
        ? "https://api.x.ai/v1/chat/completions"
        : "https://api.openai.com/v1/chat/completions";
      const apiKey = xaiKey ?? openaiKey!;
      const model = xaiKey ? "grok-3-mini" : "gpt-4o-mini";

      const llmRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'Extract structured college poker highlight JSON with keys: playerName (string), type ("crazy_hand"|"bad_beat"|"insane_bluff"|"table_quote"), cards (array of up to 2 objects {rank:"A"|"K"|"Q"|"J"|"T"|"9"|"8"|"7"|"6"|"5"|"4"|"3"|"2", suit:"spades"|"hearts"|"diamonds"|"clubs"}), potSize (integer or null), caption (string, punchy 1-sentence summary).',
            },
            {
              role: "user",
              content: `Known players at table: ${knownPlayers.join(", ") || "none"}. Transcript: "${transcript}"`,
            },
          ],
        }),
      });

      if (llmRes.ok) {
        const json = await llmRes.json();
        const raw = json?.choices?.[0]?.message?.content;
        if (raw) {
          const parsed = JSON.parse(raw);
          return new Response(
            JSON.stringify({
              playerName: parsed.playerName || knownPlayers[0] || "Player",
              type: ["crazy_hand", "bad_beat", "insane_bluff", "table_quote"].includes(parsed.type)
                ? parsed.type
                : "crazy_hand",
              cards: Array.isArray(parsed.cards) ? parsed.cards.slice(0, 2) : [],
              potSize: typeof parsed.potSize === "number" && parsed.potSize > 0 ? Math.round(parsed.potSize) : undefined,
              caption: typeof parsed.caption === "string" && parsed.caption.trim() ? parsed.caption.trim() : transcript,
              source: "llm",
            }),
            { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
          );
        }
      }
    }

    const fallback = heuristicParse(transcript, knownPlayers);
    return new Response(JSON.stringify(fallback), {
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Failed to parse highlight" }),
      {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  }
});
