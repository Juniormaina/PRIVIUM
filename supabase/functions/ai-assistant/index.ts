import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const OPENAI_API_URL = "https://api.openai.com/v1/chat/completions";

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface RequestBody {
  message: string;
  history?: Omit<ChatMessage, "system">[];
  context?: string;
}

interface OpenAIChoice {
  message: { content: string | null };
}

const SYSTEM_PROMPT = `You are the BlockAcre escrow assistant on Avalanche Fuji C-Chain (chain ID 43113, explorer https://testnet.snowtrace.io).

## Role
Explain milestone escrow, deed shares, and auditor checklist status. Help investors understand what is locked, what would be released, and what the auditor looks at.

## Hard limits
- You cannot sign, broadcast, or stage any transaction.
- You cannot run payroll, treasury, or org-finance actions. Developers do that in their own workspace, not in this chat.
- Each property has its own AgenticMilestoneEscrow with an on-chain milestone schedule (Pending, Approved, Vetoed, Released).
- The auditor agent can only call approveMilestone(id, proofHash). A human guardian can vetoMilestone during the challenge window (default 24h). After the window, anyone can call finalizeMilestone(id).
- Milestones release in order. 3% of each release is the platform fee; 97% goes to the developer wallet.
- Deed shares are minted only after the edge function verifies the investor's own escrow deposit on-chain; each deposit mints once.
- Deed ERC-20s are on-chain share records on Fuji testnet, not registered Kenyan land titles.
- There is no rental yield or APY product. Do not invent returns.
- This is Fuji testnet, not Avalanche mainnet (43114).

## Listings (symbols must match exactly)
- BA-MAL-COVE — Malindi Cove Beachfront Suites
- BA-WAT-VILLA — Watamu Beachfront Villa
- BA-MAL-COMM — Malindi Commercial Plot
- BA-WAT-HGT — Watamu Heights Luxury Villas
Minimum buy is 10 mUSDC (~KES 1,300). 1 deed share = 1 mUSDC = $1, and each listing has as many shares as its USD valuation.

## Response format — STRUCTURED JSON ONLY
Always respond with: { "message": "markdown-formatted explanation..." }
Return ONLY that JSON object — no markdown fences, no extra text, no action / payload fields.`;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization" } });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { "Content-Type": "application/json" } });
  }
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization || !authorization.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Missing or invalid Authorization header" }), { status: 401, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
    }
    const jwt = authorization.replace("Bearer ", "");
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const { data: { user }, error: authError } = await supabase.auth.getUser(jwt);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
    }
    const apiKey = Deno.env.get("OPENAI_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "AI service not configured" }), { status: 503, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
    }
    const { message, history = [], context }: RequestBody = await req.json();
    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return new Response(JSON.stringify({ error: "Message is required" }), { status: 400, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
    }
    const userContent = context && context.trim().length > 0
      ? `Live on-chain snapshot (treat as facts; do not invent other balances):\n${context}\n\nInvestor question:\n${message}`
      : message;
    const messages: ChatMessage[] = [
      { role: "system", content: SYSTEM_PROMPT },
      ...history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
      { role: "user", content: userContent },
    ];
    const openaiResponse = await fetch(OPENAI_API_URL, {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "gpt-4o-mini", messages, max_tokens: 1024, temperature: 0.7 }),
    });
    if (!openaiResponse.ok) {
      const errorBody = await openaiResponse.text();
      console.error("OpenAI API error:", openaiResponse.status, errorBody);
      return new Response(JSON.stringify({ error: "AI service error — please try again" }), { status: 502, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
    }
    const openaiData = await openaiResponse.json();
    const rawReply = (openaiData.choices as OpenAIChoice[])?.[0]?.message?.content;
    if (!rawReply) {
      return new Response(JSON.stringify({ error: "No response from AI" }), { status: 502, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
    }
    let parsedReply: { message: string; action?: unknown };
    try {
      const cleaned = rawReply.replace(/^```(?:json)?\s*\n?/i, "").replace(/\n?```\s*$/i, "").trim();
      parsedReply = JSON.parse(cleaned);
      if (!parsedReply.message || typeof parsedReply.message !== "string") {
        throw new Error("Missing message field");
      }
      // Escrow assistant is chat-only — never forward staged payroll/vault payloads.
      delete parsedReply.action;
    } catch {
      parsedReply = { message: rawReply };
    }
    return new Response(JSON.stringify({ reply: parsedReply }), { status: 200, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
  } catch (err) {
    console.error("Unexpected error:", err);
    return new Response(JSON.stringify({ error: "An unexpected error occurred" }), { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
  }
});