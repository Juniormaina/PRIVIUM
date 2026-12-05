# Roadmap

**Product decision:** BlockAcre is the customer-facing product. PRIVIUM is the unused org-finance platform underneath — keep the code, stop exposing it as the investor app.

**North star:** A diaspora investor can buy a fraction of a Kilifi coastal property from KES 1,300, see the deed in their wallet, and know construction funds move only when a milestone is actually verified.

See [STATUS.md](./STATUS.md) for what is true today.

---

## Principles

1. **One identity per screen.** If the sidebar says portfolio, the page is a portfolio.
2. **Label demo as demo** until the rail is real (M-Pesa, mint, audit, release).
3. **Do not advertise yield** until there is a distribution mechanism.
4. **PRIVIUM surfaces stay out of the investor IA.** They now live under `/developer` for developer organizations only.
5. **Fuji only until a disclosed mainnet pilot.** Chain ID `43113`. Never mix Mainnet C-Chain (`43114`) into wallet prompts, explorers, or contract addresses.

---

## Avalanche Fuji integration

BlockAcre’s chain is **Avalanche Fuji C-Chain**. This workstream is how mint, escrow, and the auditor stop being theater and become testnet transactions. It is the backbone of Phase 1; Phase 2 still runs here unless a mainnet pilot is explicitly scoped.

### Target network

| | Value |
|---|---|
| Network | Avalanche Fuji C-Chain |
| Chain ID | `43113` (`0xa869`) |
| RPC | `https://api.avax-test.network/ext/bc/C/rpc` |
| Explorer | `https://testnet.snowtrace.io` |
| Native gas | AVAX (faucet: [Core Fuji faucet](https://core.app/tools/faucet/)) |
| Stablecoin | Deployed `MockUSDC` (6 decimals) until an official Fuji USDC is pinned |
| Wallets | Avalanche Core, MetaMask with Fuji added |

Do **not** use Mainnet (`43114` / `0xa86a` / `https://snowtrace.io`). The AI assistant and Hub now pin Fuji (`0xa869` / testnet Snowtrace).

### Already in the repo

- Solidity: `OnChainDeedLog`, `AgenticMilestoneEscrow`, `MockUSDC`
- Compile: `node scripts/compile.cjs` → artifacts under `supabase/functions/avalanche/contracts/`
- Deploy script: `scripts/deploy.py` (writes **placeholder** addresses unless `AVALANCHE_CHAIN_PRIVATE_KEY` is set)
- Edge function: `supabase/functions/avalanche` — `deploy-usdc`, `deploy-deed`, `deploy-escrow`, `mint-deed`, `deposit-escrow`, `get-balance`, `get-status`
- Agent: `scripts/agent/auditor_agent.py` talks to the Fuji RPC
- Hub: wallet connect, Fuji subtitle, testnet Snowtrace links on release hashes

### 1. Network and wallet

- [x] Single shared config (`chainId`, RPC, explorer, faucet URL) imported by Hub, assistant, edge, and Python — no duplicated literals.
- [x] On connect: `wallet_switchEthereumChain` / `wallet_addEthereumChain` for Fuji (`0xa869`), not Mainnet.
- [x] Show network name + chain ID in the Hub header; block mint/audit if the wallet is on the wrong chain.
- [x] Deep-link / copy-paste instructions for Core Wallet and MetaMask (Fuji RPC, chain ID, explorer).
- [x] Fix AI assistant `AVALANCHE_CHAIN_ID` (`0xa86a` → `0xa869`) and explorer URLs (`snowtrace.io` → `testnet.snowtrace.io`).

### 2. Keys, env, and roles

- [x] Document three Fuji roles: **deployer** (compile + deploy), **minter** (edge `mint-deed`; deed `owner`), **agent** (escrow `agentAddress`).
- [x] `AVALANCHE_CHAIN_PRIVATE_KEY` for deployer/minter; optional separate `AGENT_PRIVATE_KEY` so the auditor cannot mint.
- [x] Edge secret + local `.env`; never commit keys. Fund deployer and agent from the Fuji faucet.
- [x] `get-status` on Hub load: RPC reachable, chain ID `43113`, deployer AVAX balance, contract code at each `addresses.json` entry.
- [x] Fail closed: if the key, RPC, or bytecode is missing, UI says **Simulation** and does not invent `0x…` hashes.

### 3. Contract deployment (Fuji)

- [x] `python scripts/deploy.py` with a funded key deploys `MockUSDC` + one `OnChainDeedLog` per listed property + `AgenticMilestoneEscrow`.
- [x] Write real checksummed addresses to both `public/addresses.json` and `src/lib/addresses.json`.
- [x] Constructor args: escrow `stablecoin` = MockUSDC, `developer` and `agentAddress` from env, not hardcoded placeholders.
- [x] Verify (or at least link) each contract on [testnet Snowtrace](https://testnet.snowtrace.io).
- [x] Record deploy tx hashes in a small `deployments/fuji.json` (addresses, block, txs, explorer URLs).
- [x] Optional: same deploy path via edge `deploy-*` actions for operators who should not run Python (now restricted to `OPERATOR_USER_IDS`).

### 4. Edge function (mint, deposit, balances)

- [ ] Confirm `avalanche` is deployed with Fuji RPC + `AVALANCHE_CHAIN_PRIVATE_KEY`.
- [x] Hub buy calls `mint-deed` only; surface the real `txHash` and link `https://testnet.snowtrace.io/tx/{hash}`.
- [x] After mint, `get-balance` for the investor wallet on that deed token (18 decimals) — stop using `localStorage` as source of truth when Fuji is live.
- [ ] Operator action: `deposit-escrow` to fund construction USDC; Hub escrow bar reads `totalDeposited` / `totalReleased` from the contract.
- [x] `get-status` exposed in Settings or Hub: chain, RPC, deployer, AVAX balance, contract addresses.

### 5. Hub and portfolio reads

- [x] `balanceOf` for every property deed the user might hold; map **contract symbol → listing** (fix `BA-MAL-COVE` vs `BA-MAL`).
- [x] Escrow widget: on-chain deposited / released / remaining; “Released” only after a Fuji receipt, not a timeout.
- [x] Native AVAX balance from Fuji provider (already partially done).
- [x] Portfolio page lists deed + USDC balances from chain, with Snowtrace token/account links.
- [x] Banner: **Avalanche Fuji (testnet) — not mainnet, not real KES settlement.**

### 6. Auditor agent on Fuji

- [x] Agent wallet = escrow `agentAddress`; funded with Fuji AVAX for gas.
- [x] On approved audit, `releaseMilestone(amount, proofHash)` is broadcast to Fuji; log the real tx hash (no dummy key path when live).
- [x] Hub tails `public/agent_logs.json` and treats `TX_SUCCESS` as confirmed only if the hash exists on testnet Snowtrace.
- [x] Remove or clearly gate the in-browser `setTimeout` audit when Fuji mode is on.
- [x] Dry-run flag: RAG only, no send, for demos without gas.

### 7. Observability and ops

- [x] One README “Fuji runbook”: faucet → env → compile → deploy → fund MockUSDC → deposit escrow → mint → agent release.
- [x] Health check: RPC, chain ID, bytecode at deed/escrow/USDC, agent AVAX, escrow USDC.
- [x] All in-app tx links use testnet Snowtrace.
- [x] If RPC is down, Hub stays in simulation and says so.

**Exit (Fuji integration):** With faucet AVAX and keys set, a wallet on Fuji can receive a minted deed and see an escrow release on [testnet Snowtrace](https://testnet.snowtrace.io). Wrong-chain wallets cannot complete the flow. No mainnet chain ID appears in the investor app.

---

## Phase 0 — Make it one product (hackathon / next demo)

Goal: a judge or first user can complete the Hub loop without hitting PRIVIUM.

- [x] Finish landing: add `#escrow` and `#properties` sections (or remove those nav links).
- [x] Hide `/payroll`, `/organization`, `/admin` from investor nav and keyboard shortcuts.
- [x] Relabel or replace `/treasury` so “My Portfolio” shows deed balances, cost basis, and property — not org treasury accounts.
- [x] Fix Hub balance keys (`BA-MAL-COVE` vs `BA-MAL` / `BA-WAT`) so a simulated buy never shows `NaN`.
- [x] Give each listed property its own deed contract address (or drop the two duplicate listings).
- [x] Align fee copy with the contract (today: 3% taken on each `releaseMilestone`, sent to `owner`).
- [x] Mark M-Pesa, in-browser audit, and mock tx hashes as **Demo** in the UI.
- [x] Point the AI assistant at escrow/audit (or disable staged payroll/vault payloads on that route).
- [x] Replace “PRIVIUM AI” footer / theme storage / settings placeholders with BlockAcre.

**Exit:** One IA, honest demo labels, Hub loop does not break.

---

## Phase 1 — Honest on-chain demo (Fuji)

Goal: the Hub loop from Phase 0, with mint and escrow release as real Fuji transactions. Execute the [Avalanche Fuji integration](#avalanche-fuji-integration) workstream, then:

- [x] Fuji config, wallet add/switch (`0xa869`), fail-closed mint, real `addresses.json` from `deploy.py`.
- [x] Hub mint → `avalanche` `mint-deed` only; escrow bar and balances read the chain.
- [x] `auditor_agent.py` releases on Fuji; Hub shows the Snowtrace receipt.
- [x] Replace keyword-only approval with a structured checklist (milestone id, certified flag, inspector name, proof hash) parsed from the report.
- [x] Property detail view (valuation, fractions left, yield *as estimate*, escrow status, documents).
- [x] Persist buys in Supabase (user, property, amount, Fuji tx hash) instead of only `localStorage`.

**Exit:** With `AVALANCHE_CHAIN_PRIVATE_KEY` set, a buy and a milestone release are visible on [testnet Snowtrace](https://testnet.snowtrace.io). Still required on the live project: apply `supabase/migrations/20260829_deed_purchases.sql` and deploy `avalanche` + `ai-assistant` with that same key (`mint-deed` / `mint-usdc`).

---

## Phase 2 — Investor product (testnet → controlled mainnet)

Goal: a real person can hold a fraction and understand what they own.

- [x] Property pages with photos (illustrative Unsplash, credited), location, developer, milestone schedule, document list.
- [x] Warm redesign, light/dark parity, WCAG 2.1 AA (axe-clean), responsive 320–1440 px, full docs in `docs/`.
- [ ] Real photos of each site from the developer (replace `photo` in `src/lib/properties.ts`).
- [ ] Baseline migration for the PRIVIUM core schema.
- [x] Portfolio: holdings, entry price, current implied value, escrow exposure, tx history.
- [ ] Payment: sandbox then real KES rail (M-Pesa STK or licensed partner). *Quote before confirm is done* (deposit, indicative KES, shares, % of listing, escrow destination, who pays the 3%, min ticket). The KES rail itself is not built.
- [x] Cap table: `availableFractions` decrements on mint; stop selling when sold out.
- [x] Investor KYC gate before mint: `investor_verifications` (submit = pending, only operators verify), enforced by edge `REQUIRE_KYC=true` and mirrored in the buy panel by `VITE_REQUIRE_KYC`. Mint only goes to the wallet that made the deposit. Real ID checks still need a provider (e.g. Smile ID).
- [x] Escrow milestones are on-chain (id, amount, status: Pending / Approved / Vetoed / Released), one escrow per property, released in order. Schedule lives in `shared/milestones.json`.
- [x] Human override: the agent can only *approve*; a guardian can veto during a challenge window (default 24h, max 30 days) and pause; anyone finalizes after the window. Contract tests: `npm run test:contracts`.
- [ ] Second signature above an amount threshold (guardian co-sign) — not built; the veto window covers it for now.
- [ ] AI assistant: RAG over *that* property’s docs; can explain status; cannot move funds by itself.
- [ ] Risk copy: construction, FX, liquidity, legal-wrapper status. Remove APY as a feature card until Phase 3.

**Exit:** Closed beta with a handful of wallets, one property, Fuji or a clearly disclosed mainnet pilot.

---

## Phase 3 — Legal wrapper, yield, GTM

Goal: the token is a claim on something a lawyer would recognize, and the business can charge fees without misleading.

- [ ] Legal structure for fractional ownership (SPV / nominee / regulated note — jurisdiction TBD). Token metadata points at that wrapper, not “this ERC-20 is the title.”
- [ ] Transfer restrictions if required (whitelist, lockup, secondary rules).
- [ ] Yield product: rental or development waterfall, on-chain or off-chain with attestations. Then restore APY to marketing.
- [ ] Fee model that matches ops: origination on buy, escrow settlement on release, management as a timed charge — not three cuts stacked on every release unless that is the real policy.
- [x] Developer org workspace (`/developer`): link a property by signing with the escrow's developer wallet, sync verified releases into an "Escrow receipts" treasury account, pay contractors from it in `/developer/payroll`. Investors without an org only see a "For developers" link.
- [ ] GTM: diaspora associations (US, UK, GCC) with one flagship Kilifi asset and published audit trail.

**Exit:** One live property, legal opinion on the wrapper, first real disbursement of yield or completed milestone to a known developer.

---

## Later / parking lot

- Secondary market for fractions (only after transfer rules exist).
- Multi-property baskets.
- County / inspector integrations (today: PDF/text in a folder).
- Avalanche **Mainnet** C-Chain (`43114`) — only after a disclosed pilot; do not mix into Fuji config.
- Core Wallet deep links and mobile Fuji connect.
- PRIVIUM as a standalone treasury SaaS — only if BlockAcre does not need the codebase.

---

## Cut list (do not build until Phase 0 is done)

- More landing animations or extra coastal listings.
- Expanding payroll, org invites, or admin metrics for investors.
- Advertising 14–16% yield as a product feature.
- Autonomous mainnet releases from a hot agent key.
- Pointing Core/MetaMask at Avalanche Mainnet (`43114`) while contracts live on Fuji.
- Claiming “legal deeds” or “physical verification” in UI copy.

---

## Suggested sequence of PRs

1. IA cleanup: nav, shortcuts, demo badges, landing sections, assistant copy.
2. Hub correctness: symbols, per-property contracts, fee copy, fail-closed mint.
3. **Fuji network layer:** shared chain config, wallet add/switch to `43113`, fix assistant mainnet chain ID, testnet Snowtrace links, Hub “Fuji / Simulation” banner.
4. **Fuji deploy:** funded key → `deploy.py` → real `addresses.json` + `deployments/fuji.json`; verify on testnet Snowtrace.
5. **Fuji app loop:** edge `mint-deed` / `get-balance` / `deposit-escrow`; Hub reads chain; agent `releaseMilestone` on Fuji.
6. Persistence: Supabase holdings + property detail page (store Fuji tx hashes).
7. ~~Payments + KYC spike~~ quote + KYC gate shipped; KES rail still needs a design partner.
8. ~~Milestone schedule + human override on the escrow contract~~ shipped (escrow v2 + developer workspace).
9. Legal wrapper + yield (separate workstream from the app).
