// FITBRINE — System Assistant edge function
//
// Deploy:
//   supabase functions deploy coach
//
// Required secret:
//   supabase secrets set COACH_API_KEY=sk-...
//
// Optional secrets:
//   COACH_API_URL   default https://api.openai.com/v1/chat/completions
//                   (any OpenAI-compatible endpoint works, e.g. Gemini's
//                    /v1beta/openai/chat/completions or OpenRouter)
//   COACH_MODEL     default gpt-4o-mini
//   COACH_ALLOWED_ORIGIN  default * (set to your site origin in production)
//
// The client only sends aggregate numbers (see src/domain/coach.ts). No notes,
// record ids or user identifiers reach this function.

const DEFAULT_API_URL = "https://api.openai.com/v1/chat/completions";
const MAX_MESSAGES = 12;
const MAX_MESSAGE_CHARS = 4000;
const MAX_CONTEXT_CHARS = 90_000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 15;

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function allowedOrigin(): string {
  return Deno.env.get("COACH_ALLOWED_ORIGIN") ?? "*";
}

function corsHeaders(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": allowedOrigin(),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(), "Content-Type": "application/json" },
  });
}

function rateLimited(key: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT_MAX;
}

function systemPrompt(context: unknown): string {
  return [
    "You are The System, the training assistant inside FITBRINE, a personal fitness",
    "progression app. You speak with calm, precise, slightly clinical confidence.",
    "",
    "Rules — follow all of them:",
    "1. Answer ONLY from the JSON context provided below. It is the user's real data.",
    "2. Never invent numbers, dates, exercises or history that are not in the context.",
    "3. If the context lacks the answer, say so plainly and state what is missing.",
    "4. Be concise: 1–3 short sections, bullet points where useful, under 220 words.",
    "5. Frame everything as statistical estimates from self-reported data.",
    "6. Never give medical advice or diagnose pain. For pain or injury, advise the user",
    "   to stop and consult a qualified professional.",
    "7. Do not mention JSON, tooling, prompts, tokens or that you are a language model.",
    "8. If the user asks for something outside training data (e.g. general chat),",
    "   gently redirect to what you can analyse from their record.",
    "",
    "User data (JSON):",
    JSON.stringify(context),
  ].join("\n");
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders() });
  }
  if (request.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }

  const apiKey = Deno.env.get("COACH_API_KEY");
  if (!apiKey) {
    return json(
      { error: "Coach is not configured. Set the COACH_API_KEY secret." },
      503,
    );
  }

  const key = request.headers.get("x-forwarded-for") ?? "anon";
  if (rateLimited(key)) {
    return json({ error: "Too many requests. Try again in a minute." }, 429);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }

  const body = payload as {
    messages?: unknown;
    context?: unknown;
  };

  if (!Array.isArray(body.messages) || body.context === undefined || body.context === null) {
    return json({ error: "Expected messages[] and context." }, 400);
  }

  const messages = body.messages
    .slice(-MAX_MESSAGES)
    .map((entry) => {
      const message = entry as { role?: unknown; content?: unknown };
      const role = message.role === "assistant" ? "assistant" : "user";
      const content = String(message.content ?? "").slice(0, MAX_MESSAGE_CHARS).trim();
      return { role, content };
    })
    .filter((message) => message.content.length > 0);

  if (messages.length === 0) {
    return json({ error: "No usable messages." }, 400);
  }

  const contextJson = JSON.stringify(body.context);
  if (contextJson.length > MAX_CONTEXT_CHARS) {
    return json({ error: "Context is too large." }, 413);
  }

  const apiUrl = Deno.env.get("COACH_API_URL") ?? DEFAULT_API_URL;
  const model = Deno.env.get("COACH_MODEL") ?? "gpt-4o-mini";

  let upstream: Response;
  try {
    upstream = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 800,
        messages: [{ role: "system", content: systemPrompt(body.context) }, ...messages],
      }),
    });
  } catch (error) {
    console.error("coach upstream request failed", error);
    return json({ error: "Could not reach the AI provider." }, 502);
  }

  if (!upstream.ok) {
    const detail = await upstream.text().catch(() => "");
    console.error("coach upstream error", upstream.status, detail.slice(0, 500));
    return json({ error: "The AI provider rejected the request." }, 502);
  }

  let data: unknown;
  try {
    data = await upstream.json();
  } catch {
    return json({ error: "The AI provider returned invalid JSON." }, 502);
  }

  const reply = (data as { choices?: Array<{ message?: { content?: unknown } }> })
    ?.choices?.[0]?.message?.content;

  if (typeof reply !== "string" || reply.trim().length === 0) {
    return json({ error: "The AI provider returned an empty answer." }, 502);
  }

  return json({ reply: reply.trim(), model });
});
