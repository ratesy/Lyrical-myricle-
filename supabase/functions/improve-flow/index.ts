// Edge function: rewrite lyrics to improve flow/rhyme density
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM = `You are a hip-hop ghostwriter. Rewrite the user's bars to improve rhyme density, internal rhymes, and cadence while preserving the meaning, slang, voice, and the original line breaks. Keep the same number of lines. Return ONLY the rewritten lyrics with no commentary, no quotes, no markdown.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { lyrics } = await req.json();
    if (typeof lyrics !== "string" || !lyrics.trim()) {
      return new Response(JSON.stringify({ error: "lyrics required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (lyrics.length > 4000) {
      return new Response(JSON.stringify({ error: "Lyrics too long (max 4000 chars)" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) throw new Error("LOVABLE_API_KEY missing");

    const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: lyrics },
        ],
      }),
    });

    if (r.status === 429) return new Response(JSON.stringify({ error: "Rate limit, try again in a sec." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    if (r.status === 402) return new Response(JSON.stringify({ error: "AI credits required. Add funds in workspace settings." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    if (!r.ok) {
      const txt = await r.text();
      return new Response(JSON.stringify({ error: `AI gateway error: ${txt.slice(0, 200)}` }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const data = await r.json();
    const rewritten: string = data?.choices?.[0]?.message?.content ?? "";
    return new Response(JSON.stringify({ rewritten: rewritten.trim() }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "err" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});