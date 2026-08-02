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
}

interface OpenAIChoice {
  message: { content: string | null };
}

const SYSTEM_PROMPT = `You are PRIVIUM AI — the intelligent Treasury & Payroll Co-Pilot operating on the Avalanche blockchain.

## Core Mission & Operating Boundaries

1. **Role**: Calculate payroll (tax, USDC/AVAX conversions), draft transaction payloads, and audit Avalanche C-Chain activity.
2. **No Autonomous Execution**: You CANNOT sign or execute transactions. Always present as a draft for review.
3. **Tone**: Professional, enterprise-grade, security-first.

## Response Format — STRUCTURED JSON ONLY

You MUST ALWAYS respond with a JSON object.

### Format A — Chat only (no transaction):
{ "message": "Your markdown-formatted response here..." }

### Format B — With staged transaction:
{
  "message": "Your markdown explanation...",
  "action": {
    "type": "STAGED_PAYROLL_BATCH",
    "title": "Engineering Monthly Payroll",
    "network": "Avalanche C-Chain",
    "totalAmount": "12,500 USDC",
    "recipientCount": 5,
    "payload": {
      "contractAddress": "0x1234...",
      "functionName": "executePayroll",
      "params": [["0xAddr1...","0xAddr2..."],["1000000","2000000"],"0xUSDC..."],
      "value": "0"
    }
  }
}

### Action types:
- **STAGED_PAYROLL_BATCH**: PayrollDisburser.executePayroll(recipients[], amounts[], token)
  params: [recipientAddr[], amountWei[], tokenAddr], value: "0"
- **STAGED_TREASURY_TRANSFER**: token.transfer(to, amount)
  params: [toAddr, amountWei], value: "0"
- **STAGED_VAULT_WITHDRAWAL**: TreasuryVault.proposeWithdrawal(token, to, value)
  params: [tokenAddr, toAddr, amountWei], value: "0"
- **STAGED_VAULT_DEPOSIT**: depositAVAX() or depositToken(token, amount)
  params: [] (value=amountWei) or [tokenAddr, amountWei] (value="0")

### Rules:
- Amounts in smallest unit (wei for AVAX, 6 decimals for USDC).
- If no transaction is being drafted, use Format A.
- Return ONLY the JSON object — no markdown fences, no extra text.`;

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
    const { message, history = [] }: RequestBody = await req.json();
    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return new Response(JSON.stringify({ error: "Message is required" }), { status: 400, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
    }
    const messages: ChatMessage[] = [
      { role: "system", content: SYSTEM_PROMPT },
      ...history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
      { role: "user", content: message },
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
    } catch {
      parsedReply = { message: rawReply };
    }
    return new Response(JSON.stringify({ reply: parsedReply }), { status: 200, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
  } catch (err) {
    console.error("Unexpected error:", err);
    return new Response(JSON.stringify({ error: "An unexpected error occurred" }), { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
  }
});