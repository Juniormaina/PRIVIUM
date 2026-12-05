# Deployment

The order matters because each step writes configuration the next one reads:

```mermaid
flowchart LR
    K[1 Keys & roles] --> C[2 Contracts on Fuji<br/>deploy.py]
    C --> DB[3 Supabase database<br/>migrations]
    DB --> S[4 Edge secrets]
    S --> F[5 Edge functions<br/>avalanche · ai-assistant · wallet-auth]
    C --> W[6 Frontend build<br/>addresses.json baked in]
    F --> W
    W --> V[7 Smoke test]
```

Target network: **Avalanche Fuji C-Chain**, chain ID `43113` (`0xa869`), RPC `https://api.avax-test.network/ext/bc/C/rpc`, explorer https://testnet.snowtrace.io. Do not deploy to mainnet (`43114`); see [Mainnet readiness](#mainnet-readiness).

---

## 1. Keys and roles

| Role | Variable | Holds | Notes |
|---|---|---|---|
| Deployer / minter | `AVALANCHE_CHAIN_PRIVATE_KEY` | Owns MockUSDC and deed contracts; edge function mints with it | Same key in `.env` (for `deploy.py`) and in the edge secrets |
| Agent | `AGENT_PRIVATE_KEY` | Can only `approveMilestone` / `finalizeMilestone` | Defaults to deployer; use a separate hot key in practice |
| Developer | `DEVELOPER_ADDRESS` | Receives 97% of each release; signs to link the property in `/developer` | Address only; defaults to deployer |
| Guardian | `GUARDIAN_ADDRESS` | Can veto during the window, pause, unpause, confirm role changes | **Use a different wallet from the deployer** (ideally a multisig). `deploy.py` warns if they match |
| Operators | `OPERATOR_USER_IDS` (edge secret) | Supabase user ids allowed to call `deploy-*` / `deposit-escrow` | Comma-separated |

Fund the deployer and agent with Fuji AVAX from the Core faucet: https://core.app/tools/faucet/

---

## 2. Contracts on Fuji

```bash
cp .env.example .env            # fill AVALANCHE_CHAIN_PRIVATE_KEY, GUARDIAN_ADDRESS, optionally AGENT_PRIVATE_KEY, DEVELOPER_ADDRESS
pip install -r scripts/agent/requirements.txt
npm run compile                 # writes ABI/bytecode JSON to supabase/functions/avalanche/contracts/
python scripts/deploy.py
```

`deploy.py`:
1. Deploys `MockUSDC` (6 decimals).
2. For each property in `shared/milestones.json`: deploys an `OnChainDeedLog` deed and an `AgenticMilestoneEscrow` with `(stablecoin, developer, agent, guardian, CHALLENGE_WINDOW_SECONDS)`, then calls `addMilestone` for every scheduled milestone.
3. Writes `src/lib/addresses.json`, `public/addresses.json`, `public/deployments/fuji.json` and `supabase/functions/avalanche/listings.json`.

Commit those four files on a release branch; the frontend and edge function read them at build/deploy time.

`CHALLENGE_WINDOW_SECONDS` defaults to `86400` (24 h), maximum 30 days. Use `0` only for demos.

To change a property's schedule, edit `shared/milestones.json` and redeploy that escrow. Deployed milestones cannot be edited, only added by the owner.

---

## 3. Supabase database

```bash
npx supabase login
npx supabase link --project-ref mfxkgqrwwyvpdjvdtuwj     # or your own project ref
npx supabase db push                                        # applies supabase/migrations in order
```

Or paste each file into the SQL editor, oldest first:

| Migration | Adds |
|---|---|
| `20260829_deed_purchases.sql` | `deed_purchases` record of buys |
| `20261203_escrow_v2_developer_workspace.sql` | `deed_mint_claims` (one mint per deposit), `developer_projects`, `investor_verifications`, `apply_escrow_release()` RPC (service role only, idempotent), `escrow_release` transaction type |

Both migrations re-run cleanly. For a **new** project you also need the base PRIVIUM schema; see [LOCAL_DEVELOPMENT.md § B](LOCAL_DEVELOPMENT.md#b-with-supabase).

Auth settings (Dashboard → Authentication):
- **Providers**: Email on; Web3 (Ethereum) on, or rely on the `wallet-auth` function.
- **URL configuration**: Site URL = your production URL; add `https://<your-domain>/update-password` and preview URLs to Redirect URLs.

---

## 4. Edge secrets

`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically. Set the rest:

```bash
npx supabase secrets set \
  AVALANCHE_CHAIN_PRIVATE_KEY="$AVALANCHE_CHAIN_PRIVATE_KEY" \
  OPERATOR_USER_IDS="<uuid>,<uuid>" \
  REQUIRE_KYC=false \
  OPENAI_API_KEY="sk-..."
npx supabase secrets list
```

Full list in [CONFIGURATION.md](CONFIGURATION.md#edge-function-secrets).

---

## 5. Edge functions

Deploy after `deploy.py`, so the `avalanche` function bundles the new `listings.json` and contract JSON:

```bash
npx supabase functions deploy avalanche
npx supabase functions deploy ai-assistant
npx supabase functions deploy wallet-auth
```

`supabase/config.toml` sets `verify_jwt = true` for `avalanche` and `ai-assistant`, and `false` for `wallet-auth` (it issues the session).

| Function | Actions |
|---|---|
| `avalanche` | `get-status`, `get-balance`, `mint-usdc` (faucet, listed token only, capped), `mint-deed` (verified deposit + wallet signature + cap), `link-project`, `sync-escrow-releases`, operator-only `deploy-usdc` / `deploy-deed` / `deploy-escrow` / `deposit-escrow` |
| `ai-assistant` | Escrow explainer chat (OpenAI `gpt-4o-mini`), no write access |
| `wallet-auth` | Sign-in-with-wallet session for Supabase |

---

## 6. Frontend

The app is a static SPA. `VITE_*` variables are read **at build time**.

```bash
VITE_SUPABASE_URL=https://<ref>.supabase.co \
VITE_SUPABASE_ANON_KEY=<anon key> \
VITE_REQUIRE_KYC=false \
npm run build          # outputs dist/
```

### Vercel
`vercel.json` is included (build command, `dist` output, SPA rewrite). Import the repo, set the `VITE_*` variables under Project → Settings → Environment Variables, deploy.

### Netlify
`public/_redirects` is included. Build command `npm run build`, publish directory `dist`, add the `VITE_*` variables.

### Any static host / CDN
Upload `dist/` and route every unknown path to `/index.html` (SPA fallback). Serve `index.html` with `Cache-Control: no-cache`; files under `/assets/` are content-hashed and can be cached for a year.

Images: property photos load from `images.unsplash.com`. If you add a Content-Security-Policy, allow `img-src 'self' data: https://images.unsplash.com` and `connect-src 'self' https://<ref>.supabase.co https://api.avax-test.network`. OpenAI is never called from the browser (the chat goes through the edge function).

---

## 7. Smoke test (go-live checklist)

- [ ] Home page loads in light and dark; photos appear; no console errors
- [ ] Email sign-up and wallet sign-in both work; wallet switches to Fuji
- [ ] Dashboard status shows **Fuji live** (not "Contracts not on Fuji")
- [ ] Property page shows the milestone timeline read from chain
- [ ] Faucet → buy 10 mUSDC: approve, deposit, sign, mint; deed balance updates; a `deed_mint_claims` row exists
- [ ] Re-submitting the same deposit hash is rejected
- [ ] `python scripts/agent/auditor_agent.py --property malindi` approves milestone 1; the guardian countdown appears
- [ ] Guardian can veto from Snowtrace "Write contract" during the window (test on a throwaway listing)
- [ ] After the window `--finalize` releases 97/3; `/developer` → Sync releases books it once (re-sync adds nothing)
- [ ] A non-operator calling `deploy-escrow` gets 403

---

## Operations

| Task | How |
|---|---|
| Emergency stop | Owner or guardian calls `setPaused(true)` on the escrow. Only the guardian can call `setPaused(false)`. |
| Bad approval | Guardian calls `vetoMilestone(id)` inside the window; owner then `resetMilestone(id)` so the agent can re-approve. |
| Rotate agent key | Owner `proposeAgent(new)`, guardian `confirmAgent()`. Update `AGENT_PRIVATE_KEY`. |
| Change developer payout wallet | Owner `proposeDeveloper(new)`, guardian `confirmDeveloper()`. Re-link in `/developer`. |
| Hand over guardian | Current guardian calls `transferGuardian(new)`. |
| Change fee recipient | Owner `setFeeRecipient(addr)`. |
| Rotate deployer key | Deploy new contracts (ownership of deeds/MockUSDC is the deployer), update addresses, redeploy functions and frontend. |
| Add a property | Add it to `src/lib/properties.ts` and `shared/milestones.json`, run `deploy.py`, redeploy `avalanche` and the frontend. |

## Rollback

- **Frontend**: redeploy the previous build (Vercel/Netlify keep history).
- **Edge functions**: `git checkout <previous tag> -- supabase/functions && npx supabase functions deploy <name>`.
- **Database**: migrations are additive; write a forward fix rather than dropping tables that hold claims or releases.
- **Contracts**: immutable. Pause the affected escrow and deploy a replacement; point `addresses.json` at it.

## Mainnet readiness

Not ready. Before mainnet: independent contract audit, a real stablecoin instead of MockUSDC, a multisig guardian, legal structure for deed shares in Kenya, KYC/AML provider behind `REQUIRE_KYC`, monitoring/alerts on approvals, and a captured baseline database migration.
