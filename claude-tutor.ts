// ============================================================
//  claude-tutor  —  Supabase Edge Function (accounts version)
//  Holds your Anthropic API key server-side AND now requires the
//  caller to be a signed-in user, so only people with an account
//  can spend your Claude credits.
//
//  Deploy (dashboard, no CLI):
//   1. Edge Functions -> your claude-tutor function -> paste this over the code -> Deploy.
//   2. Keep "Verify JWT" OFF for this function. We validate the user INSIDE the
//      function instead — that keeps browser CORS preflight working.
//   3. Secrets already needed:  ANTHROPIC_API_KEY = sk-ant-...
//      (SUPABASE_URL and SUPABASE_ANON_KEY are injected automatically.)
//   4. Once hosted, set  ALLOWED_ORIGIN = https://your-site.netlify.app
// ============================================================

import { createClient } from "jsr:@supabase/supabase-js@2";

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const SUPABASE_URL       = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY  = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const ALLOWED_ORIGIN     = Deno.env.get("ALLOWED_ORIGIN") ?? "*";

// Cheap + fast, ideal for short hints. Swap to "claude-sonnet-5" for richer feedback.
const MODEL = "claude-haiku-4-5-20251001";

function cors(): HeadersInit {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };
}
function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status, headers: cors() });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";

  if (req.method === "OPTIONS") return new Response("ok", { headers: cors() });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  if (ALLOWED_ORIGIN !== "*" && origin && origin !== ALLOWED_ORIGIN) {
    return json({ error: "origin not allowed" }, 403);
  }
  if (!ANTHROPIC_API_KEY) return json({ error: "server missing ANTHROPIC_API_KEY" }, 500);

  // --- require a signed-in user -------------------------------------------
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) return json({ error: "AUTH_REQUIRED" }, 401);

  try {
    const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const { data: { user }, error: authErr } = await sb.auth.getUser(token);
    if (authErr || !user) return json({ error: "AUTH_REQUIRED" }, 401);
  } catch (_e) {
    return json({ error: "AUTH_REQUIRED" }, 401);
  }
  // ------------------------------------------------------------------------

  try {
    const { messages, max_tokens } = await req.json();
    if (!Array.isArray(messages) || messages.length === 0) {
      return json({ error: "messages[] required" }, 400);
    }

    const upstream = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: Math.min(Number(max_tokens) || 1000, 1500),
        messages,
      }),
    });

    const data = await upstream.json();
    if (data.error) return json({ error: data.error.message ?? "anthropic error" }, 502);

    const text = (data.content ?? [])
      .filter((b: { type: string }) => b.type === "text")
      .map((b: { text: string }) => b.text)
      .join("\n")
      .trim();

    return json({ text }, 200);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
