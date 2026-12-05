# Status

**Product:** BlockAcre (customer-facing) on a PRIVIUM platform shell  
**Date:** 5 December 2026  
**Environment:** Avalanche Fuji C-Chain + local simulation  
**Verdict:** Two linked products: BlockAcre for investors, PRIVIUM as the developer workspace fed by escrow releases. Mint/escrow still wait on a live Fuji deploy, edge secrets and the new migration.

This file is a snapshot of what ships today. See [ROADMAP.md](./ROADMAP.md) for what to build next.

---

## Identity

Two products share this repo:

| | BlockAcre | PRIVIUM |
|---|---|---|
| **Intent** | Fractional coastal real estate + AI milestone escrow | Multi-org treasury, payroll, approvals |
| **Visible as** | Landing, Hub, property pages, portfolio | `/developer` workspace, contractor payroll, team |
| **User** | Diaspora / retail investor | Developer company paying contractors |

The link: each property escrow pays a developer wallet. A developer org links that property (wallet signature checked against `escrow.developer()` on Fuji), and verified releases land in its treasury, where payroll pays contractors. Investors without an org see only a "For developers" link.

---

## Feature status

Legend: **Done** = works as claimed · **Demo** = scripted / mocked · **Partial** = built for the other product · **Missing** = advertised or needed, not present

### Investor experience (BlockAcre)

| Area | Status | Notes |
|---|---|---|
| Landing | Done | Features, `#escrow`, `#properties`. Wallet sign-in. Listings link into property pages. No APY ads. |
| Auth | Partial | Email / Google / GitHub work. Wallet sign-in is in the UI; needs Web3 provider or `wallet-auth` deployed. |
| Property catalog | Done | 4 listings, unique deed addresses, developer, milestone schedule, documents. Cap remaining from on-chain supply. |
| Property page | Done | Buy on Fuji (same path as Hub), schedule vs escrow pool, openable Malindi report. Sold-out when mint hits the cap. |
| Wallet connect | Done | Fuji add/switch. Header + Hub. Fail-closed if wrong chain. |
| Buy (approve → escrow → mint) | Partial | Wallet-signed path is wired. Mint now requires the investor's own deposit tx, verified on-chain and single-use. Blocked until contracts are live and edge secrets are set. |
| Buy quote | Done | Deposit, indicative KES, shares, % of listing, escrow address, fee explanation, min ticket, remaining shares. |
| Fractional deed tokens | Partial | ERC-20 share records, not a Kenyan title. |
| Portfolio | Done | On-chain balances, cost basis from recorded buys, implied value at listed $/share, ERC-20 transfer. |
| Hub balances | Done | Keys match contract symbols. Remaining shares from `totalSupply`. |
| Yield / distributions | Missing | Intentionally not advertised. |
| KYC gate | Partial | Submit → pending → operator verifies. Enforced at mint with `REQUIRE_KYC=true`. No ID-provider integration yet. |

### Agentic escrow

| Area | Status | Notes |
|---|---|---|
| Escrow contract | Done (v2) | One per property, on-chain milestone schedule, agent approves, guardian veto window + pause, anyone finalizes. 97% developer / 3% fee. 14 Hardhat tests. |
| On-chain deploy | Demo | Placeholders until `deploy.py` runs with a funded key. |
| Python RAG auditor | Partial | `--property` picks the escrow; approves the next open milestone only if the report certifies that milestone; `--finalize` releases after the window. Verified end to end on a local 43113 chain. |
| Milestone timeline | Done | Hub, property page and developer workspace show per-milestone status and the guardian countdown. |
| Agent logs in Hub | Done | Tails `public/agent_logs.json`; fake hashes filtered. |
| Independent site verification | Missing | Documents are developer-supplied. |

### AI assistant

| Area | Status | Notes |
|---|---|---|
| Chat UI | Done | Escrow-only. No staged payroll/vault txs. |
| Backend | Partial | Escrow system prompt. Needs `ai-assistant` redeploy. Chat now sends a live Fuji snapshot (deposited/released/supply). |
| Releases | Done | Chat cannot move funds. Auditor agent signs on Fuji. |

### Platform shell (PRIVIUM leftover)

| Area | Status | Notes |
|---|---|---|
| Developer workspace | Done | `/developer`: link project, sync verified releases, escrow receipts, available-to-pay. Needs the 20261203 migration. |

### Design, accessibility, docs

| Area | Status | Notes |
|---|---|---|
| Visual design | Done | Warm "Swahili coast" palette, light + dark (light mode was unreadable before), Fraunces headings. See `docs/DESIGN_SYSTEM.md`. |
| Property photos | Done | Illustrative Unsplash coastal photos with credits and gradient fallback. Not photos of the actual sites. |
| Accessibility | Done | axe-core: 0 WCAG 2.1 AA violations on 14 routes, both themes, mobile + desktop. Skip link, landmarks, focus-trapped mobile menu, labelled controls. |
| Responsiveness | Done | No horizontal overflow at 320 / 375 / 768 / 1024 / 1440 px. |
| Documentation | Done | `docs/`: architecture, blueprints, local development, deployment, configuration, commands, design system. |
| Base schema migration | Missing | PRIVIUM core tables exist only in the hosted project; dump a baseline before standing up a new environment. |
| Share price vs valuation | Done | `totalFractions` now equals the USD valuation, so 1 share = 1 mUSDC = $1 everywhere. Listing prices, milestone budgets and the KES rate (130) are benchmarked to Dec 2026 market data in [docs/PRICING.md](docs/PRICING.md). |
| Contractor payroll, team, admin | Done | `/developer/payroll`, `/developer/team`, `/developer/admin` (existing PRIVIUM pages). |
| Settings | Partial | Profile / Fuji network / notifications / security / appearance. Org tab removed from investor settings. |
| Notifications | Done | Still org-typed under the hood. |

---

## Stack (as running)

| Layer | What |
|---|---|
| Frontend | React 18, Vite, Tailwind 4, React Query, Ethers v6 |
| Auth / data | Supabase (Auth + Postgres schema for orgs, treasury, payroll, audit) |
| Edge | Deno functions: `avalanche` (deploy/mint/deposit, link-project, sync-escrow-releases; operator actions allowlisted), `ai-assistant` |
| Contracts | `OnChainDeedLog`, `AgenticMilestoneEscrow`, `MockUSDC` (Solidity 0.8.20) |
| Agent | Python + Chroma + Web3.py (`scripts/agent/auditor_agent.py`) |
| Network | Avalanche Fuji (`43113`) when keys exist; otherwise local simulation |

---

## Known gaps (priority)

1. **Not live on Fuji yet** — run `deploy.py` with funded keys, apply the migrations, deploy both edge functions.
2. **No KES rail** — the quote is honest, the M-Pesa / partner on-ramp is not built.
3. **KYC is manual** — operators flip status; no ID provider.
4. **Reports are developer-supplied** — the guardian window limits the damage but is not independent verification.
5. **Escrow inflow balances are app-side** — PRIVIUM payroll still debits treasury from the client (pre-existing pattern).

---

## How to read this in a demo

1. Investor: sign up → Hub → connect wallet on Fuji → open a property → check the quote → buy (deposit into that property's escrow, then mint)
2. Agent: `python scripts/agent/auditor_agent.py --property malindi` approves milestone 1
3. Guardian: watch the countdown on the property page; veto if needed
4. Anyone: `--finalize` after the window → 97% to the developer
5. Developer: `/developer` → link Malindi Cove with the developer wallet → Sync releases → pay contractors in `/developer/payroll`

Call it a **Fuji testnet demo**. Do not claim live M-Pesa, legal title, or independent physical verification.
