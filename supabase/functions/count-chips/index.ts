import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface ChipCounts {
  white: number;
  red: number;
  blue: number;
  green: number;
  black: number;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  try {
    const body = await req.json();
    const imageBase64 = typeof body?.imageBase64 === "string" ? body.imageBase64 : "";
    const mimeType = typeof body?.mimeType === "string" ? body.mimeType : "image/jpeg";

    if (!imageBase64) {
      return new Response(JSON.stringify({ error: "imageBase64 is required" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const xaiKey = Deno.env.get("XAI_API_KEY");
    const openaiKey = Deno.env.get("OPENAI_API_KEY");

    if (!xaiKey && !openaiKey) {
      return new Response(
        JSON.stringify({
          counts: null,
          confidence: "manual",
          note: "No Vision API key configured (set XAI_API_KEY or OPENAI_API_KEY in Supabase secrets). Use the quick color steppers below to verify your stack.",
        }),
        { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }

    const endpoint = xaiKey
      ? "https://api.x.ai/v1/chat/completions"
      : "https://api.openai.com/v1/chat/completions";
    const apiKey = xaiKey ?? openaiKey!;
    const model = xaiKey ? "grok-2-vision-latest" : "gpt-4o-mini";
    const dataUrl = imageBase64.startsWith("data:")
      ? imageBase64
      : `data:${mimeType};base64,${imageBase64}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'Count the poker chips visible in this stack photo by color. Return JSON with keys: counts ({ white: int, red: int, blue: int, green: int, black: int }), confidence ("high"|"medium"|"low"), note (short string). Use 0 for any color not present.',
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Count each color of poker chip in this stack photo." },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
      }),
    });

    if (!res.ok) {
      return new Response(
        JSON.stringify({
          counts: null,
          confidence: "manual",
          note: "Vision model request failed; adjust chip counts manually below.",
        }),
        { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }

    const json = await res.json();
    const raw = json?.choices?.[0]?.message?.content;
    const parsed = raw ? JSON.parse(raw) : {};
    const c = parsed.counts ?? {};
    const counts: ChipCounts = {
      white: Math.max(0, Math.round(Number(c.white) || 0)),
      red: Math.max(0, Math.round(Number(c.red) || 0)),
      blue: Math.max(0, Math.round(Number(c.blue) || 0)),
      green: Math.max(0, Math.round(Number(c.green) || 0)),
      black: Math.max(0, Math.round(Number(c.black) || 0)),
    };

    return new Response(
      JSON.stringify({
        counts,
        confidence: parsed.confidence || "medium",
        note: parsed.note || "AI estimate ready — tap steppers to fine-tune.",
      }),
      { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Failed to count chips" }),
      {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  }
});
