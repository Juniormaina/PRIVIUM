# BlockAcre — Fractional Real Estate & Autonomous AI Escrow Audits on Avalanche

BlockAcre is a Web3 fractional real estate ownership and autonomous milestone-based escrow platform built on the **Avalanche Fuji C-Chain**. It tokenizes high-yield properties in coastal hotspots (like Malindi and Watamu) into liquid, fractional deeds, allowing retail investors and the global Kenyan diaspora to participate in premium property yields starting from just KES 1,000.

To solve the trust deficit in property development, BlockAcre implements an **Autonomous Escrow Auditor Agent** that evaluates construction progress reports using a Vector RAG pipeline (Chroma DB) and executes on-chain release payloads autonomously upon verified milestone completion.

---

## 🚀 Key Innovation Highlights (Judging Criteria)

### 1. Technical Implementation
- **Solidity Smart Contracts**: Custom-built, lightweight, and self-contained contracts:
  - [`OnChainDeedLog.sol`](contracts/OnChainDeedLog.sol): Tokenizes property assets into ERC20-compliant fractional deeds representing legal ownership shares with property metadata (Valuation, Location, Annual Yield, IPFS Deed Hash).
  - [`AgenticMilestoneEscrow.sol`](contracts/AgenticMilestoneEscrow.sol) (v2): one escrow per property with an on-chain milestone schedule. The Auditor Agent can only **approve** the next milestone; a human **guardian** can veto during a challenge window or pause; after the window anyone can **finalize** the release. No single key can move funds. Tested with Hardhat (`npm run test:contracts`).
- **Autonomous RAG Agent**: A Python service [`auditor_agent.py`](scripts/agent/auditor_agent.py) integrating:
  - **Chroma DB**: Vector database used to ingest construction progress reports, engineering audits, and regulatory certificates.
  - **AI Reasoning**: Checks completion reports, extracts compliance milestones, and verifies structural sign-offs.
  - **Web3.py**: Signs `approveMilestone(id, proofHash)` on Avalanche Fuji when the report certifies the next open milestone; `--finalize` releases it after the guardian window.

### 2. Ecosystem Integration (Avalanche & Web3)
- **Avalanche Fuji C-Chain**: Leverages Avalanche's near-instant transaction finality and sub-penny gas fees to make micro-fractional investments viable.
- **Core Wallet / Web3 Connection**: Seamless browser-wallet connection using Ethers.js in the frontend to track deed balances and interact with the contracts.
- **Transparent checkout**: the buy panel quotes deposit, indicative KES value, shares, escrow destination and fees before you sign. Deeds mint only after the server verifies your own escrow deposit on-chain. (A real KES / M-Pesa on-ramp is not built yet.)
- **PRIVIUM developer workspace**: the developer company links its property escrow (wallet signature checked on Fuji), syncs verified milestone releases into its treasury, and pays contractors from that money in PRIVIUM payroll.

### 3. Business Model & Tokenomics
Monetization is in the escrow settlement layer, and the copy matches the contract:
- **3% platform fee** on each finalized milestone release (`PLATFORM_FEE_BPS = 300`), sent to the fee recipient.
- **97% to the developer**, which then flows into their PRIVIUM workspace to pay contractors.
- **No fee on investor deposits** today. Origination / management fees are Phase 3 ideas, not live.

### 4. Product-Market Fit & Go-To-Market (GTM)
- **The Problem**: Kenyan diaspora members send billions in remittances annually for real estate development but face high exit scams, misallocated funds, and lack of transparency.
- **Product-Market Fit**: BlockAcre replaces human trust with on-chain accountability. Investors know their funds are locked in escrow and only released when the independent AI auditor verifies physical progress.
- **Go-To-Market Strategy**: Partnering with **Kenyan Diaspora Associations** in the US, UK, and Middle East to market high-yield coastal properties (Watamu beach villas, Malindi resorts) as transparent, hands-off yield products.

---

## 🏗️ Technical Architecture

```mermaid
graph TD
    Investor[Kenyan/Diaspora Investor] -->|1. Connect Core Wallet| Frontend[React Dashboard]
    Investor -->|2. KES Deposit via M-Pesa| Mpesa[M-Pesa Bridge]
    Mpesa -->|3. Mint fractional deeds| DeedToken[OnChainDeedLog Contract]
    
    Developer[Coastal Developer] -->|4. Upload Progress Report| Docs[Report Repository]
    
    Agent[Autonomous AI Auditor] -->|5. Ingest Reports| Chroma[(Chroma Vector DB)]
    Agent -->|6. Perform RAG Audit| Query[RAG Analysis]
    
    Query -->|7. Verify 100% Completion| Escrow[AgenticMilestoneEscrow Contract]
    Escrow -->|8. Deduct Fees & Release Net Funds| DeveloperAddress[Developer Wallet]
```

---

## ⚙️ Quick Start & Setup

### Prerequisites
- Node.js (v18+)
- Python (v3.10+)
- Metamask or Avalanche Core Wallet extension configured to **Avalanche Fuji Testnet**.

### 1. Install Dependencies
```bash
# Install frontend and compiler dependencies
npm install

# Install python requirements for AI Auditor Agent
pip install web3 chromadb python-dotenv
```

### 2. Compile and Test Smart Contracts
Solidity contracts are compiled (pinned solc 0.8.20), generating JSON artifacts for Deno Edge Functions and Python Web3.py execution:
```bash
npm run compile
npm run test:contracts   # 11 escrow tests on an in-process Hardhat chain
```

### 3. Deploy/Mock Contracts
Initialize simulation addresses in the project configs:
```bash
python scripts/deploy.py
```
*Note: To run on-chain, configure `AVALANCHE_CHAIN_PRIVATE_KEY` in a `.env` file first.*

### 4. Run the Frontend Dashboard
```bash
npm run dev
```

### 5. Run the Autonomous AI Auditor Agent
Ingest developer documents, check the next open milestone, and approve it on-chain:
```bash
python scripts/agent/auditor_agent.py --property malindi
# RAG only (no broadcast):
python scripts/agent/auditor_agent.py --property malindi --dry-run
# After the guardian window, release (anyone can run this):
python scripts/agent/auditor_agent.py --property malindi --finalize
```
Property ids and milestone schedules live in [`shared/milestones.json`](shared/milestones.json).
Reasoning logs are written to `public/agent_logs.json` and stream live on the Web UI.

---

## Fuji runbook (Phase 1)

Network: **Avalanche Fuji C-Chain** — chain ID `43113` (`0xa869`), RPC `https://api.avax-test.network/ext/bc/C/rpc`, explorer [testnet Snowtrace](https://testnet.snowtrace.io). Do not use Mainnet (`43114`).

**Roles**

| Role | Env | Purpose |
|---|---|---|
| Deployer / minter | `AVALANCHE_CHAIN_PRIVATE_KEY` | `scripts/deploy.py` and edge `mint-deed` / `mint-usdc` (must own the deed and MockUSDC contracts) |
| Agent | `AGENT_PRIVATE_KEY` (optional; defaults to deployer) | Must match `AgenticMilestoneEscrow.agentAddress` |
| Developer | `DEVELOPER_ADDRESS` (optional; defaults to deployer) | Receives 97% of each finalized milestone; signs to link the property in `/developer` |
| Guardian | `GUARDIAN_ADDRESS` (optional; defaults to deployer) | Can veto an agent approval during the window and pause the escrow |
| Window | `CHALLENGE_WINDOW_SECONDS` (default 86400, max 30 days) | Time between agent approval and release |
| Operators | edge secret `OPERATOR_USER_IDS` (comma-separated Supabase user ids) | Only these users can call edge `deploy-*` / `deposit-escrow` |
| KYC | edge `REQUIRE_KYC=true` + `VITE_REQUIRE_KYC=true` | Mint only for investors an operator marked verified |

1. Copy `.env.example` to `.env`. Fund the deployer and agent with Fuji AVAX from the [Core faucet](https://core.app/tools/faucet/).
2. `node scripts/compile.cjs`
3. `python scripts/deploy.py` — deploys MockUSDC, a deed and an escrow (with its milestone schedule) per property, and writes `src/lib/addresses.json`, `public/addresses.json`, `public/deployments/fuji.json` and the edge's `supabase/functions/avalanche/listings.json`. Redeploy the `avalanche` function after this so it sees the new listings.
4. Deploy edge functions (project `mfxkgqrwwyvpdjvdtuwj`) with the **same** deployer key the contracts use:
   ```bash
   npx supabase login
   npx supabase link --project-ref mfxkgqrwwyvpdjvdtuwj
   npx supabase secrets set AVALANCHE_CHAIN_PRIVATE_KEY="$AVALANCHE_CHAIN_PRIVATE_KEY"
   npx supabase functions deploy avalanche
   npx supabase functions deploy ai-assistant
   npx supabase functions deploy wallet-auth
   ```
   Enable **Web3 (Ethereum)** under Authentication → Providers, or rely on `wallet-auth` after deploy. Wallet sign-in always switches the wallet to Fuji first.
5. Apply `supabase/migrations/20260829_deed_purchases.sql`, then `supabase/migrations/20261203_escrow_v2_developer_workspace.sql` (mint claims, developer projects, verified escrow inflows, investor verification). Set `OPERATOR_USER_IDS` as an edge secret.
6. Connect Core/MetaMask; the app will add/switch to Fuji.
7. Mint from the Hub (STK UI is demo; mint fails closed if contracts have no bytecode).
8. `python scripts/agent/auditor_agent.py --property malindi` — structured checklist, then `approveMilestone` on Fuji. The property page shows the guardian countdown.
9. After the window: `--finalize`. The developer opens `/developer`, links the property with the developer wallet, and clicks **Sync releases from Fuji**; the 97% lands in an "Escrow receipts" treasury account for contractor payroll.

Until step 3 succeeds, the Hub banner reads **Simulation — contracts not on Fuji** and will not invent `0x` hashes.

---

## 👥 Hackathon Team
- **Team 1 Kenya Mini Hack Cohort 3**
- Focus: Building Agentic Systems (Problem Statement 01: Fractional Real Estate Ownership)
