# Status

**Product:** BlockAcre (customer-facing) on a PRIVIUM platform shell  
**Date:** 29 August 2026  
**Environment:** Avalanche Fuji C-Chain + local simulation  
**Verdict:** Investor IA is one product. Mint/escrow wait on a live Fuji deploy and edge secrets.

This file is a snapshot of what ships today. See [ROADMAP.md](./ROADMAP.md) for what to build next.

---

## Identity

Two products share this repo:

| | BlockAcre | PRIVIUM |
|---|---|---|
| **Intent** | Fractional coastal real estate + AI milestone escrow | Multi-org treasury, payroll, approvals |
| **Visible as** | Landing, Hub, README, brand copy | Database, most routes, AI backend, CSS tokens |
| **User** | Diaspora / retail investor | Finance admin inside an organization |

The landing, Hub, portfolio, property pages, and escrow assistant are BlockAcre. PRIVIUM org/payroll/admin stay in the repo but are hidden from investor nav (those routes redirect to the Hub).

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
| Buy (approve → escrow → mint) | Partial | Wallet-signed path is wired. Blocked until contracts are live and `avalanche` has `AVALANCHE_CHAIN_PRIVATE_KEY`. |
| Fractional deed tokens | Partial | ERC-20 share records, not a Kenyan title. |
| Portfolio | Done | On-chain balances, cost basis from recorded buys, implied value at listed $/share, ERC-20 transfer. |
| Hub balances | Done | Keys match contract symbols. Remaining shares from `totalSupply`. |
| Yield / distributions | Missing | Intentionally not advertised. |
| KYC / accreditation | Missing | Any signed-in user can enter the Hub. |

### Agentic escrow

| Area | Status | Notes |
|---|---|---|
| Escrow contract | Partial | Single `releaseMilestone` pool. 3% to owner on each release. |
| On-chain deploy | Demo | Placeholders until `deploy.py` runs with a funded key. |
| Python RAG auditor | Partial | Structured checklist; dry-run unless agent key is live. |
| Hub escrow widget | Done | Reads `totalDeposited` / `totalReleased`. Fake hashes hidden. |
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
| Organizations, payroll, admin | Hidden | Routes redirect to Hub. Code kept. |
| Settings | Partial | Profile / Fuji network / notifications / security / appearance. Org tab removed from investor settings. |
| Notifications | Done | Still org-typed under the hood. |

---

## Stack (as running)

| Layer | What |
|---|---|
| Frontend | React 18, Vite, Tailwind 4, React Query, Ethers v6 |
| Auth / data | Supabase (Auth + Postgres schema for orgs, treasury, payroll, audit) |
| Edge | Deno functions: `avalanche` (deploy/mint/deposit), `ai-assistant` (OpenAI JSON copilot) |
| Contracts | `OnChainDeedLog`, `AgenticMilestoneEscrow`, `MockUSDC` (Solidity 0.8.20) |
| Agent | Python + Chroma + Web3.py (`scripts/agent/auditor_agent.py`) |
| Network | Avalanche Fuji (`43113`) when keys exist; otherwise local simulation |

---

## Known gaps (priority)

1. **Two products in one shell** — investor copy on PRIVIUM routes.
2. **Landing is unfinished** — `#escrow` and `#properties` are dead.
3. **Demo presented as live rails** — M-Pesa, mint, escrow release, RAG audit.
4. **Fee copy ≠ contract** — README vs `releaseMilestone` fee timing.
5. **Four listings, two deed contracts** — commercial plot and second villa reuse the other token.
6. **AI assistant identity collision** — auditor UI, payroll brain.
7. **Yield advertised with no yield product.**
8. **Trust model inverted** — hot agent key + developer-written reports.

---

## How to read this in a demo

The intended happy path that *does* work as theater:

1. Sign up → Hub
2. Connect wallet
3. Simulate M-Pesa buy on a Malindi/Watamu listing
4. Trigger simulated audit
5. Watch escrow bar and agent logs

Call it a **Fuji / simulation demo**. Do not claim live M-Pesa, legal title, or independent physical verification.
