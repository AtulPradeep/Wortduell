// Supabase Edge Function: suggest grammar metadata for a German word using Claude.
// Deploy:  supabase functions deploy suggest-word
// Secret:  supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
//
// Only authenticated players may call it (checked via the is_player() RPC).
// Suggestions are returned with per-field confidence so the UI can flag
// uncertain grammar instead of silently trusting it.
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const confidence = { type: "string", enum: ["high", "medium", "low"] };

const schema = {
  type: "object",
  additionalProperties: false,
  required: [
    "german", "english", "word_type", "article", "plural", "example_de", "example_en",
    "category", "level", "pronunciation", "confidence", "notes",
  ],
  properties: {
    german: { type: "string", description: "Dictionary form with correct capitalisation and spelling (no article)." },
    english: { type: "string", description: "Concise English meaning(s), comma separated." },
    word_type: {
      type: "string",
      enum: ["noun", "verb", "adjective", "adverb", "phrase", "preposition", "pronoun", "conjunction", "other"],
    },
    article: { type: ["string", "null"], enum: ["der", "die", "das", null] },
    plural: { type: ["string", "null"], description: "Plural form for nouns (without article); null if none/uncountable." },
    example_de: { type: "string", description: "Short, natural German example sentence that contains the word exactly as written in `german`." },
    example_en: { type: "string" },
    category: {
      type: "string",
      description: "One lowercase topic, e.g. food, work, travel, home, health, people, city, nature, time, shopping, everyday, abstract, verbs, adjectives, phrases.",
    },
    level: { type: "string", enum: ["A1", "A2", "B1", "B2", "C1", "C2"] },
    pronunciation: { type: "string", description: "IPA transcription." },
    confidence: {
      type: "object",
      additionalProperties: false,
      required: ["word_type", "article", "plural", "english"],
      properties: { word_type: confidence, article: confidence, plural: confidence, english: confidence },
    },
    notes: {
      type: "string",
      description: "Anything the learner should double-check (multiple genders/meanings, spelling fixes, irregular forms). Empty string if nothing.",
    },
  },
} as const;

const SYSTEM = `You are a careful German lexicographer helping two English-speaking adults learn German.
Given a word or short phrase (German, or occasionally English), return dictionary metadata for the German entry.
Rules:
- If the input is English, translate it to the most common German equivalent.
- Fix obvious spelling/capitalisation errors in "german" (nouns are capitalised) and mention the fix in notes.
- article is null unless word_type is noun.
- If a noun has more than one gender or meaning (e.g. der/die See), choose the most common one, set confidence.article to "low" or "medium", and explain in notes.
- Use "low" confidence whenever you are not sure. Never present a guess as certain.
- The example sentence must contain the "german" text verbatim (for verbs, use a construction with the infinitive, e.g. with a modal verb).`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return json({ error: "AI suggestions are not configured (missing ANTHROPIC_API_KEY)." }, 503);

  // Verify caller is one of the two players
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: isPlayer, error: authError } = await supabase.rpc("is_player");
  if (authError || !isPlayer) return json({ error: "Not authorized" }, 401);

  let word = "";
  try {
    const body = await req.json();
    word = String(body?.word ?? "").trim();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }
  if (!word || word.length > 80) return json({ error: "Provide a word (max 80 characters)." }, 400);

  const client = new Anthropic({ apiKey });
  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 2048,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      output_config: { effort: "low", format: { type: "json_schema", schema } },
      messages: [{ role: "user", content: `Word: ${word}` }],
    } as never);

    // deno-lint-ignore no-explicit-any
    const msg = response as any;
    if (msg.stop_reason === "refusal") return json({ error: "The AI declined to answer for this word." }, 422);
    // deno-lint-ignore no-explicit-any
    const text = msg.content?.find((b: any) => b.type === "text")?.text;
    if (!text) return json({ error: "Empty AI response" }, 502);
    return json({ suggestion: JSON.parse(text) });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: "AI is busy, try again in a moment." }, 429);
    if (err instanceof Anthropic.AuthenticationError) return json({ error: "AI key is invalid or expired." }, 503);
    if (err instanceof Anthropic.APIError) return json({ error: `AI error: ${err.message}` }, 502);
    return json({ error: "Could not get a suggestion." }, 500);
  }
});
