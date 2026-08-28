import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { ethers } from "npm:ethers@6.13.5";

const CHAIN_ID = 43113;
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

function walletEmail(address: string) {
  return `${address.toLowerCase()}@wallet.blockacre.app`;
}

function shortAddress(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

async function hmacHex(secret: string, data: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function adminClient() {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!url || !serviceKey) throw new Error("Supabase admin credentials are not configured");
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!serviceKey) return json({ error: "Wallet auth is not configured" }, 503);

    const body = await req.json();
    const action = body?.action as string;

    if (action === "challenge") {
      const raw = String(body.address || "");
      if (!ethers.isAddress(raw)) return json({ error: "Valid wallet address required" }, 400);
      const address = ethers.getAddress(raw);
      const exp = Date.now() + 5 * 60 * 1000;
      const nonce = crypto.randomUUID().replaceAll("-", "");
      const payload = `${address.toLowerCase()}.${exp}.${nonce}`;
      const ticket = `${payload}.${await hmacHex(serviceKey, payload)}`;
      const domain = new URL(req.url).hostname;
      const origin = Deno.env.get("SUPABASE_URL") ?? `https://${domain}`;
      const message = [
        `${domain} wants you to sign in with your Ethereum account:`,
        address,
        "",
        "Sign in to BlockAcre on Avalanche Fuji. This does not spend funds.",
        "",
        `URI: ${origin}`,
        "Version: 1",
        `Chain ID: ${CHAIN_ID}`,
        `Nonce: ${nonce}`,
        `Issued At: ${new Date().toISOString()}`,
        `Expiration Time: ${new Date(exp).toISOString()}`,
      ].join("\n");
      return json({ message, ticket, address });
    }

    if (action === "verify") {
      const raw = String(body.address || "");
      const message = String(body.message || "");
      const signature = String(body.signature || "");
      const ticket = String(body.ticket || "");
      if (!ethers.isAddress(raw) || !message || !signature || !ticket) {
        return json({ error: "address, message, signature, and ticket are required" }, 400);
      }

      const address = ethers.getAddress(raw);
      const [addr, expStr, nonce, mac] = ticket.split(".");
      if (!addr || !expStr || !nonce || !mac) return json({ error: "Invalid ticket" }, 400);
      if (addr !== address.toLowerCase()) return json({ error: "Ticket address mismatch" }, 401);
      if (Date.now() > Number(expStr)) return json({ error: "Sign-in challenge expired" }, 401);
      const expectedMac = await hmacHex(serviceKey, `${addr}.${expStr}.${nonce}`);
      if (expectedMac !== mac) return json({ error: "Invalid ticket" }, 401);

      if (!message.includes(address) || !message.includes(`Chain ID: ${CHAIN_ID}`) || !message.includes(`Nonce: ${nonce}`)) {
        return json({ error: "Signed message does not match this challenge" }, 401);
      }

      const recovered = ethers.verifyMessage(message, signature);
      if (ethers.getAddress(recovered) !== address) {
        return json({ error: "Signature does not match wallet" }, 401);
      }

      const admin = adminClient();
      const email = walletEmail(address);
      const created = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: {
          wallet_address: address,
          full_name: shortAddress(address),
          auth_method: "wallet",
        },
      });
      if (created.error && !/already|registered|exists/i.test(created.error.message)) {
        return json({ error: created.error.message }, 500);
      }

      const link = await admin.auth.admin.generateLink({
        type: "magiclink",
        email,
      });
      if (link.error || !link.data.properties?.hashed_token) {
        return json({ error: link.error?.message || "Could not issue session" }, 500);
      }

      return json({
        token_hash: link.data.properties.hashed_token,
        type: link.data.properties.verification_type || "magiclink",
        email,
      });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (err) {
    console.error("wallet-auth error:", err);
    const message = err instanceof Error ? err.message : "Wallet sign-in failed";
    return json({ error: message }, 500);
  }
});
