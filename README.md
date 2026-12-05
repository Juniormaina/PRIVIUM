# BlockAcre × PRIVIUM

**Fractional coastal Kenyan property on Avalanche, with construction money released milestone by milestone by an AI auditor and a human guardian.**

| App | Who it's for | What it does |
|---|---|---|
| **BlockAcre** | Investors (local and diaspora) | Buy deed shares in Malindi and Watamu listings from ~KES 1,300 (min 10 mUSDC on Fuji). Shares mint to your wallet after your escrow deposit is verified on-chain. |
| **PRIVIUM** | Property developers | Link a property's escrow, watch milestones, sync each verified release into the company treasury and pay contractors through payroll. |

Both apps run from one React codebase, one Supabase project and one set of contracts on **Avalanche Fuji C-Chain (testnet, chain 43113)**.

> Testnet only. Deed shares are on-chain records, not a registered Kenyan land title, and there is no yield product.

---

## How money moves

```mermaid
flowchart LR
    I[Investor wallet] -- "1 deposit mUSDC" --> E[(Property escrow)]
    E -- "2 server verifies deposit,<br/>mints deed shares" --> D[Deed token<br/>to investor]
    A[AI auditor agent] -- "3 approve milestone<br/>(report checked by RAG)" --> E
    G[Human guardian] -. "4 veto or pause<br/>during window" .-> E
    E -- "5 after window: 97%" --> V[Developer wallet]
    E -- "5 after window: 3%" --> F[Platform fee]
    V -- "6 sync release" --> P[PRIVIUM treasury<br/>→ contractor payroll]
```

No single key can move escrow funds: the agent can only *approve*, the guardian can only *stop*, and the release itself is a public call that anyone can make once the window has passed.

---

## Features

**Investors (BlockAcre)**
- Listings with photos, valuation, share cap and the live milestone timeline with the guardian countdown
- Wallet sign-in (Core or MetaMask, auto-switches to Fuji) or email
- Buy panel quote: deposit, indicative KES, shares, % of listing, escrow address and who pays the fee
- Optional identity verification step before minting (`REQUIRE_KYC`)
- Escrow assistant chat that explains the process (it cannot move funds)

**Developers (PRIVIUM workspace at `/developer`)**
- Link a property after a wallet signature check against `escrow.developer()`
- Stats: scheduled, in guardian window, received, available to pay
- Sync verified releases into an "Escrow receipts" treasury account (idempotent)
- Payroll, team and admin pages from the PRIVIUM org-finance shell

**Platform**
- Escrow v2 contract: ordered milestones, guardian veto and pause, two-party role changes, `paidTo` audit trail
- Server-side mint protection: one verified deposit per mint, receiving wallet must sign, listing cap enforced
- Warm "Swahili coast" design in light and dark, WCAG 2.1 AA (axe-checked), from 320 px phones to wide desktops

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript 5.9, Vite 7, Tailwind CSS 4, React Router 7, TanStack Query 5, Recharts, Lucide icons, Inter + Fraunces fonts |
| Wallet / chain | ethers v6, Core or MetaMask, Avalanche Fuji C-Chain (43113) |
| Contracts | Solidity 0.8.20 (solc-js, pinned), Hardhat 2 + chai matchers for tests |
| Backend | Supabase: Auth (email, Web3), Postgres with RLS and security-definer RPC, Deno edge functions |
| AI | Auditor agent in Python (web3.py, Chroma vector store for RAG); escrow chat via OpenAI `gpt-4o-mini` in an edge function |
| Hosting | Any static host for `dist/` (Vercel and Netlify configs included), Supabase cloud for the backend |

---

## Quick start

```bash
git clone https://github.com/Juniormaina/PRIVIUM.git && cd PRIVIUM
npm install
cp .env.example .env          # Supabase URL + anon key are optional for a UI-only run
npm run dev                   # http://localhost:5173
```

Without Supabase you can still sign in with a wallet (local fallback session) and browse every screen; chain data shows as unreachable until contracts are deployed.

Full guides:

| Guide | What's inside |
|---|---|
| [docs/LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md) | Prerequisites, env, UI-only run, full local chain end-to-end, agent, tests, troubleshooting |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Contracts to Fuji, Supabase migrations / functions / secrets, frontend hosting, go-live checklist |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System context, components, trust model, security controls |
| [docs/BLUEPRINTS.md](docs/BLUEPRINTS.md) | Contract state machine, sequence diagrams, data model, route map, repo layout |
| [docs/CONFIGURATION.md](docs/CONFIGURATION.md) | Every environment variable and secret, where it is read |
| [docs/COMMANDS.md](docs/COMMANDS.md) | All npm, Python, Supabase and git commands in one place |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Colour tokens, typography, photos, accessibility and responsive rules |
| [docs/PRICING.md](docs/PRICING.md) | Listing valuations, milestone budgets, KES rate and the market data behind them |
| [STATUS.md](STATUS.md) · [ROADMAP.md](ROADMAP.md) | What works today and what's next |

---

## Common commands

| Command | Does |
|---|---|
| `npm run dev` | Start the app with hot reload |
| `npm run build` / `npm run preview` | Production build to `dist/` / serve it on :4173 |
| `npm run typecheck` | TypeScript check |
| `npm run test:contracts` | Compile contracts and run the 14 escrow tests |
| `npm test` | Typecheck + contract tests |
| `npm run chain` | Local EVM on :8545 with chain ID 43113 |
| `python scripts/deploy.py` | Deploy MockUSDC, deeds and escrows (Fuji, or local with `FUJI_RPC_URL`) |
| `python scripts/agent/auditor_agent.py --property malindi` | Audit the next milestone and approve it on-chain |

More in [docs/COMMANDS.md](docs/COMMANDS.md).

---

## Repository layout

```
contracts/            Solidity: OnChainDeedLog, AgenticMilestoneEscrow (v2), MockUSDC
test/                 Hardhat escrow tests
scripts/              compile.cjs, deploy.py, agent/ (auditor agent + documents)
shared/milestones.json  Property → deed/escrow keys and milestone schedule (used by app, deploy, agent)
src/                  React app: pages/, components/, hooks/, lib/, providers/
supabase/             functions/ (avalanche, ai-assistant, wallet-auth), migrations/, config.toml
public/               static assets, addresses.json, agent_logs.json, docs/
docs/                 the guides listed above
```

---

## Hackathon

- **Team 1 Kenya Mini Hack Cohort 3**, building agentic systems (problem statement 01: fractional real estate ownership)
- **Business model**: 3% platform fee on each finalized milestone release (`PLATFORM_FEE_BPS = 300`), 97% to the developer; no fee on investor deposits
- **Go-to-market**: Kenyan diaspora associations in the US, UK and Middle East, who already send remittances for property but face exit scams and opaque spending

Property photos are illustrative views of the Kenyan coast from [Unsplash](https://unsplash.com), credited on each property page; they are not the listed sites.
