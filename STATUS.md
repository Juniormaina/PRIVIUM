# Status

**Product:** BlockAcre (customer-facing) on a PRIVIUM platform shell  
**Date:** 28 August 2026  
**Environment:** Avalanche Fuji C-Chain + local simulation  
**Verdict:** Convincing one-screen demo. Not yet one product.

This file is a snapshot of what ships today. See [ROADMAP.md](./ROADMAP.md) for what to build next.

---

## Identity

Two products share this repo:

| | BlockAcre | PRIVIUM |
|---|---|---|
| **Intent** | Fractional coastal real estate + AI milestone escrow | Multi-org treasury, payroll, approvals |
| **Visible as** | Landing, Hub, README, brand copy | Database, most routes, AI backend, CSS tokens |
| **User** | Diaspora / retail investor | Finance admin inside an organization |

The landing page and dashboard sell BlockAcre. Sidebar labels have been partially renamed (`Properties`, `My Portfolio`, `Agentic Escrow`) but the pages behind them are still PRIVIUM in several places.

---

## Feature status

Legend: **Done** = works as claimed · **Demo** = scripted / mocked · **Partial** = built for the other product · **Missing** = advertised or needed, not present

### Investor experience (BlockAcre)

| Area | Status | Notes |
|---|---|---|
| Landing / positioning | Partial | Hero + 6 feature cards. Nav targets `#escrow` and `#properties` do not exist. |
| Auth (email, Google, GitHub) | Done | Supabase auth. Guest / protected routes work. |
| Property catalog | Partial | 4 properties in `src/lib/properties.ts`. No dedicated property pages. Two properties share the same deed contract address. |
| Wallet connect (Core / MetaMask) | Demo | Connects and reads AVAX. Deed balance fetch falls back to `localStorage` if contracts are not live. |
| M-Pesa STK → USDC → mint | Demo | Timed UI steps. Edge function `mint-deed` is attempted; on failure a random `0x…` hash is shown and the buy still “succeeds.” |
| Fractional deed tokens | Partial | `OnChainDeedLog` is a mintable ERC-20 with property metadata. Not a legal deed. Owner can mint freely. |
| Portfolio (“My Portfolio”) | Partial | Route `/treasury` is still org treasury (operating / reserve / payroll accounts). Empty state talks about organization funds. |
| Hub token balances | Broken | Mint writes symbols like `BA-MAL-COVE`; stored balances use `BA-MAL` / `BA-WAT`. Can show `NaN` after a “successful” buy. |
| Yield / distributions | Missing | 14–16% APY is marketing copy only. No rent, NAV, or payout flow. |
| KYC / accreditation | Missing | Any signed-in user can enter the Hub. |

### Agentic escrow

| Area | Status | Notes |
|---|---|---|
| Escrow contract | Partial | `AgenticMilestoneEscrow` holds mock USDC; `releaseMilestone` is `onlyAgent`. Fees (1.5% + 1.0% + 0.5%) are taken **on every release**, not as the README fee schedule describes. |
| On-chain deploy | Done | Contracts deployed on Avalanche Fuji Testnet. The script `scripts/deploy.py` reads from `.env` and writes addresses to `addresses.json` with live contracts. |
| Python RAG auditor | Demo | Ingests `.txt` reports into Chroma, then keyword-matches `"100% complete"` / `"certified"` / `"no outstanding structural defects"`. |
| In-browser audit button | Demo | `setTimeout` log stream + hardcoded IPFS proof hash. Does not call the Python agent or the contract. |
| Agent logs in Hub | Demo | Polls `public/agent_logs.json` every 3s, or appends mock logs in the client. |
| Independent site verification | Missing | Documents are developer-supplied. Agent key can drain escrow if checks pass. Owner can rotate the agent. |

### AI assistant

| Area | Status | Notes |
|---|---|---|
| Chat UI | Partial | Branded as BlockAcre AI Auditor. Suggestions are real-estate. Footer still says PRIVIUM. |
| Backend copilot | Partial | `supabase/functions/ai-assistant` system prompt is PRIVIUM payroll/treasury. Stages `PayrollDisburser` / `TreasuryVault` payloads, not escrow releases. |
| Wallet-signed execution | Partial | Frontend can prompt a wallet signature for staged payroll/vault actions — the wrong domain for an investor auditor. |

### Platform shell (PRIVIUM leftover)

| Area | Status | Notes |
|---|---|---|
| Organizations, roles, invites, departments | Done | Unused by the investor story. Settings still include org profile. |
| Treasury accounts, transfers, approvals | Done | Linked from sidebar as “My Portfolio.” |
| Payroll cycles | Done | Hidden from sidebar; still routed at `/payroll`. `Ctrl+P` opens it. |
| Admin console | Done | Still in the sidebar. Org/user/audit-log admin, not property admin. |
| Notifications | Done | Types include transfer, payroll, approval, invite. |
| Keyboard shortcuts | Partial | `Ctrl+T` / `Ctrl+P` / `o` fight browser defaults and leak PRIVIUM routes. |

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
