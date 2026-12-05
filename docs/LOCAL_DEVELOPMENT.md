# Local development

Three ways to run the project locally, from lightest to fullest:

| Level | You get | Needs |
|---|---|---|
| **A. UI only** | Every screen, wallet sign-in with a local fallback session, design and responsive work | Node 20+ |
| **B. UI + Supabase** | Real auth, organisations, payroll, treasury, developer workspace data | A Supabase project (cloud or `supabase start`) |
| **C. Full local chain** | Deploy → deposit → mint → agent approval → guardian window → release, all on your machine | Python 3.10+, levels A/B |

---

## Prerequisites

| Tool | Version | Check |
|---|---|---|
| Node.js | 20 or newer (22 LTS recommended) | `node -v` |
| npm | 10+ | `npm -v` |
| Python | 3.10+ (3.13 tested) | `python3 --version` |
| Git | any | `git --version` |
| Wallet | Core or MetaMask browser extension | optional for level A |
| Supabase CLI | via `npx supabase` | only for level B with a local stack or for deploying |
| Docker | recent | only for `supabase start` |

---

## A. UI only (5 minutes)

```bash
git clone https://github.com/Juniormaina/PRIVIUM.git
cd PRIVIUM
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173.

- Leave `VITE_SUPABASE_URL` empty. **Sign in with wallet** creates a local session (`blockacre_mock_session` in localStorage) when Supabase is unreachable, so you can open the dashboard, property pages, `/developer`, payroll, settings and the assistant.
- Chain reads go to the public Fuji RPC. Until contracts are deployed the app shows **Contracts not on Fuji** and never invents transaction hashes.
- Toggle light/dark from the moon/sun icon in the header. With no saved choice the app follows your device setting.

---

## B. With Supabase

1. Create a project at https://supabase.com (or run `npx supabase start` for a local Docker stack).
2. Put the project URL and anon key into `.env`:
   ```
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon key>
   ```
3. Apply the migrations in order (SQL editor, or `npx supabase db push` after `npx supabase link`):
   1. `supabase/migrations/20260829_deed_purchases.sql`
   2. `supabase/migrations/20261203_escrow_v2_developer_workspace.sql`

   > The base PRIVIUM tables (`organizations`, `organization_members`, `payroll_*`, `treasury_accounts`, `transactions`, `profiles`, …) live in the hosted project and are not yet captured as a migration. For a brand-new project, dump them from the existing one first: `npx supabase db dump --project-ref mfxkgqrwwyvpdjvdtuwj --schema public > supabase/migrations/20260101_baseline.sql`.
4. Restart `npm run dev`.
5. To exercise edge functions locally: `npx supabase functions serve --env-file .env` and point the app at the local stack.

Generate fresh DB types after schema changes:
```bash
npx supabase gen types typescript --project-id <ref> > src/lib/database.types.ts
```

---

## C. Full local chain, end to end

This mirrors Fuji on your machine. The local node uses chain ID **43113**, so the app, `deploy.py` and the agent treat it like Fuji when you point them at it.

### 1. Python environment

```bash
python3 -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r scripts/agent/requirements.txt
```

The first agent run downloads a small embedding model for Chroma; it needs internet once.

### 2. Start the chain

```bash
npm run chain
```

Hardhat prints 20 funded test accounts with private keys. These keys are public: never use them on Fuji or mainnet. Use account #0 as deployer and agent, and account #1 as guardian, so the guardian is a different key.

### 3. Compile and deploy (new terminal)

```bash
npm run compile
export FUJI_RPC_URL=http://127.0.0.1:8545
export AVALANCHE_CHAIN_PRIVATE_KEY=<account #0 private key>
export GUARDIAN_ADDRESS=<account #1 address>
export CHALLENGE_WINDOW_SECONDS=60          # short window for testing
python scripts/deploy.py
```

`deploy.py` deploys MockUSDC, one deed and one escrow per property in `shared/milestones.json`, adds each milestone, and writes:

- `src/lib/addresses.json` and `public/addresses.json` (app)
- `public/deployments/fuji.json` (record)
- `supabase/functions/avalanche/listings.json` (edge function allow-list)

These files are committed with placeholder addresses. **Don't commit your local addresses**; restore them afterwards with
`git checkout -- src/lib/addresses.json public/addresses.json public/deployments/fuji.json supabase/functions/avalanche/listings.json public/agent_logs.json`.

### 4. Point the app at the local chain

```bash
echo "VITE_FUJI_RPC_URL=http://127.0.0.1:8545" >> .env
npm run dev
```

In your wallet, add a network: RPC `http://127.0.0.1:8545`, chain ID `43113`, symbol `AVAX`. Import account #2 as an investor.

### 5. Audit and approve a milestone

```bash
python scripts/agent/auditor_agent.py --property malindi --dry-run   # RAG only, no transaction
python scripts/agent/auditor_agent.py --property malindi             # approveMilestone(0, proofHash)
```

The agent reads `scripts/agent/documents/` (falls back to `public/docs/`), checks the report certifies the **next open** milestone, and refuses otherwise. Reasoning steps go to `public/agent_logs.json`, which the dashboard terminal shows.

The property page now shows milestone 1 as **Approved** with the guardian countdown.

### 6. Release after the window

```bash
sleep 60
python scripts/agent/auditor_agent.py --property malindi --finalize
```

97% goes to the developer and 3% to the fee recipient; `paidTo(0)` records the developer address.

### 7. Book the release in PRIVIUM (needs level B)

Sign in, create an organisation, open `/developer`, link the property with the developer wallet (account #0 unless you set `DEVELOPER_ADDRESS`), then **Sync releases**. The 97% appears in the "Escrow receipts" treasury account.

---

## Tests and checks

```bash
npm run typecheck          # TypeScript
npm run test:contracts     # 14 escrow tests (in-process Hardhat chain)
npm test                   # both
npm run build              # production build must pass before a PR
```

Edge functions can be type-checked with Deno if installed: `deno check supabase/functions/avalanche/index.ts`.

Accessibility: the UI was audited with axe-core (WCAG 2.1 A/AA + best practice) on 14 pages, both themes, at 375 and 1280 px, with zero violations. Re-run after UI changes; see [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md#checking-your-work).

---

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| "Contracts not on Fuji" status | Addresses are placeholders. Run `deploy.py` (level C or [DEPLOYMENT.md](DEPLOYMENT.md)). |
| "Fuji RPC unreachable" badge | No network, the RPC is rate-limiting, or `VITE_FUJI_RPC_URL` points at a stopped node. |
| Wallet won't switch network | Add Fuji manually: chain `43113`, RPC `https://api.avax-test.network/ext/bc/C/rpc`. |
| Mint fails: "Deposit transaction not found or reverted" / "Deposit was made by a different wallet" | The mint needs your own successful `depositFunds` transaction into this listing's escrow, sent from the receiving wallet. |
| Mint fails: "This deposit has already been used to mint" | Each deposit transaction can mint once. Make a new deposit. |
| Agent: "Report certifies milestone N but the next open on-chain milestone…" | The document describes a later milestone than the next open one on-chain. Release earlier milestones first. |
| Agent: `finalize` reverts | The guardian window hasn't passed, the milestone was vetoed, or the escrow is paused. |
| `npm run test:contracts` downloads a compiler | It shouldn't: contracts compile with the bundled solc 0.8.20. Run `npm install` to restore the pinned version. |
| Photos don't show | The browser can't reach `images.unsplash.com` (offline or blocked); cards fall back to warm gradients by design. |
| Blank page after deploy on a sub-route | The host needs an SPA rewrite to `index.html` (`vercel.json` and `public/_redirects` are included). |
