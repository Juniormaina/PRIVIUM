# Configuration

Copy `.env.example` to `.env` for local work. Never commit `.env` or any private key.

## Frontend (build time)

Read by Vite when you run `npm run dev` or `npm run build`. They end up in the public JavaScript bundle, so **never put secrets here**.

| Variable | Default | Used in | Purpose |
|---|---|---|---|
| `VITE_SUPABASE_URL` | empty | `src/lib/supabase.ts` | Supabase project URL. Empty = local wallet fallback session only |
| `VITE_SUPABASE_ANON_KEY` | empty | `src/lib/supabase.ts` | Public anon key (RLS protects data) |
| `VITE_FUJI_RPC_URL` | public Fuji RPC | `src/lib/fuji.ts` | Read-only chain calls; set to `http://127.0.0.1:8545` for `npm run chain`. Wallet transactions always go through the wallet |
| `VITE_KES_PER_USD` | `129` | `src/lib/quote.ts` | Display-only KES estimate in the buy quote |
| `VITE_REQUIRE_KYC` | `false` | `src/lib/quote.ts` | Show the verification step and block buys until verified. Set together with the edge `REQUIRE_KYC` |

## Scripts (`deploy.py`, `auditor_agent.py`)

| Variable | Default | Used by | Purpose |
|---|---|---|---|
| `AVALANCHE_CHAIN_PRIVATE_KEY` | — (required to broadcast) | deploy, agent fallback | Deployer key; owns MockUSDC and deeds |
| `AGENT_PRIVATE_KEY` | deployer key | deploy (sets agent), agent | Key that approves/finalizes milestones |
| `DEVELOPER_ADDRESS` | deployer address | deploy | Receives 97% of releases |
| `GUARDIAN_ADDRESS` | deployer address (warns) | deploy | Can veto, pause/unpause, confirm role changes |
| `CHALLENGE_WINDOW_SECONDS` | `86400` | deploy | Approval → release delay, max 2,592,000 (30 days) |
| `FUJI_RPC_URL` | public Fuji RPC | deploy, agent | Override for a local chain that also uses chain ID 43113 |
| `DRY_RUN` | `0` | agent | `1` = never broadcast (same as `--dry-run`); also implied when no key is set |

Without a private key `deploy.py` writes placeholder ("mock") addresses so the UI still works.

## Edge function secrets

Set with `npx supabase secrets set NAME=value`.

| Secret | Required | Function | Purpose |
|---|---|---|---|
| `SUPABASE_URL` | auto | all | Injected by Supabase |
| `SUPABASE_ANON_KEY` | auto | all | Injected by Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | auto | avalanche, wallet-auth | Injected; used for claims, project links, release booking |
| `AVALANCHE_CHAIN_PRIVATE_KEY` | yes | avalanche | Same deployer key as the contracts; mints deeds and test USDC |
| `OPERATOR_USER_IDS` | for operator actions | avalanche | Comma-separated Supabase user ids allowed to `deploy-*` / `deposit-escrow` |
| `REQUIRE_KYC` | no (`false`) | avalanche | `true` = mint only for users with a `verified` row in `investor_verifications` |
| `OPENAI_API_KEY` | for chat | ai-assistant | Escrow explainer chat (`gpt-4o-mini`) |

## Generated / committed config

| File | Written by | Read by |
|---|---|---|
| `shared/milestones.json` | you (hand-edited) | frontend, deploy, agent |
| `shared/fuji.json` | you | deploy, agent |
| `src/lib/addresses.json`, `public/addresses.json` | `deploy.py` | frontend |
| `public/deployments/fuji.json` | `deploy.py` | humans / audit trail |
| `supabase/functions/avalanche/listings.json` | `deploy.py` | avalanche function (allow-list of deeds, escrows, USDC) |
| `supabase/functions/avalanche/contracts/*.json` | `npm run compile` | avalanche function, deploy, agent |
| `public/agent_logs.json` | agent | dashboard terminal |

## Limits and constants

| Constant | Value | Where |
|---|---|---|
| Platform fee | 3% (`PLATFORM_FEE_BPS = 300`) | contract, sync function |
| Max challenge window | 30 days | contract |
| Mint authorization age | 30 minutes | avalanche `mint-deed` |
| Project link signature age | 10 minutes | avalanche `link-project` |
| Faucet cap | 10,000 mUSDC per call | avalanche `mint-usdc` |
| Share price | 1 mUSDC = 1 deed share | mint, quote |
