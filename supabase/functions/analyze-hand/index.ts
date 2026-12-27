// Supabase Edge Function: analyze-hand
// Combines table cam clip notes/transcript with players' locked private hole cards
// to produce a punchy Hustler Casino Live-style broadcast summary.

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CardInput {
  rank: string;
  suit: string;
}

interface PlayerInput {
  name: string;
  university: string;
  cards: CardInput[];
  handRank?: string;
}

const SUIT_SYM: Record<string, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
};

function fmtCards(cards: CardInput[]): string {
  return (cards || []).map((c) => `${c.rank}${SUIT_SYM[c.suit] ?? ""}`).join(" ");
}

function buildFallbackSummary(body: {
  tableTitle?: string;
  transcript?: string;
  boardCards?: CardInput[];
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
    return `${winner} (${uni}) scoops the pot with ${rank} over ${runnerUp.name} (${runnerUp.university.toUpperCase()})${board ? ` as the board ran out ${board}` : ""}.`;
  }
  return `${winner} (${uni}) wins the hand with ${rank}${board ? ` on ${board}` : ""}.`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  try {
    const body = await req.json();
    const tableTitle = String(body?.tableTitle ?? "Dorm Table");
    const transcript = String(body?.transcript ?? "").trim();
    const boardCards: CardInput[] = Array.isArray(body?.boardCards) ? body.boardCards.slice(0, 5) : [];
    const players: PlayerInput[] = Array.isArray(body?.players) ? body.players : [];
    const winnerName = String(body?.winnerName ?? "");
    const winnerUniversity = String(body?.winnerUniversity ?? "ucla");
    const winnerHandRank = String(body?.winnerHandRank ?? "");

    const xaiKey = Deno.env.get("XAI_API_KEY");
    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    const apiKey = xaiKey || openaiKey;
    const endpoint = xaiKey
      ? "https://api.x.ai/v1/chat/completions"
      : "https://api.openai.com/v1/chat/completions";
    const model = xaiKey ? "grok-3-mini" : "gpt-4o-mini";

    if (apiKey) {
      const playerLines = players
        .map(
          (p) =>
            `- ${p.name} (${p.university.toUpperCase()}): ${fmtCards(p.cards)}${p.handRank ? ` -> ${p.handRank}` : ""}`,
        )
        .join("\n");

      const llmRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.5,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "You are a punchy college poker broadcast commentator (think Hustler Casino Live for dorm rooms, strictly play-chips entertainment). Return JSON with one field: { \"aiSummary\": string } (1-2 short energetic sentences summarizing the hand reveal and winner).",
            },
            {
              role: "user",
              content: `Table: ${tableTitle}\nBoard: ${fmtCards(boardCards)}\nPlayers:\n${playerLines}\nWinner: ${winnerName} (${winnerUniversity.toUpperCase()}) with ${winnerHandRank}\nTable cam note: ${transcript || "none"}`,
            },
          ],
        }),
      });

      if (llmRes.ok) {
        const json = await llmRes.json();
        const raw = json?.choices?.[0]?.message?.content;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed?.aiSummary === "string" && parsed.aiSummary.trim()) {
            return new Response(
              JSON.stringify({
                aiSummary: parsed.aiSummary.trim(),
                winnerName,
                winnerUniversity,
                winnerHandRank,
                source: "llm",
              }),
              { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
            );
          }
        }
      }
    }

    const aiSummary = buildFallbackSummary({
      tableTitle,
      transcript,
      boardCards,
      players,
      winnerName,
      winnerUniversity,
      winnerHandRank,
    });

    return new Response(
      JSON.stringify({
        aiSummary,
        winnerName,
        winnerUniversity,
        winnerHandRank,
        source: "fallback",
      }),
      { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : "Failed to analyze hand",
      }),
      {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  }
});
