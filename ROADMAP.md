# Roadmap

**Product decision:** BlockAcre is the customer-facing product. PRIVIUM is the unused org-finance platform underneath — keep the code, stop exposing it as the investor app.

**North star:** A diaspora investor can buy a fraction of a Kilifi coastal property from KES 1,000, see the deed in their wallet, and know construction funds move only when a milestone is actually verified.

See [STATUS.md](./STATUS.md) for what is true today.

---

## Principles

1. **One identity per screen.** If the sidebar says portfolio, the page is a portfolio.
2. **Label demo as demo** until the rail is real (M-Pesa, mint, audit, release).
3. **Do not advertise yield** until there is a distribution mechanism.
4. **PRIVIUM surfaces stay out of the investor IA** until a developer-org story needs them.

---

## Phase 0 — Make it one product (hackathon / next demo)

Goal: a judge or first user can complete the Hub loop without hitting PRIVIUM.

- [ ] Finish landing: add `#escrow` and `#properties` sections (or remove those nav links).
- [ ] Hide `/payroll`, `/organization`, `/admin` from investor nav and keyboard shortcuts.
- [ ] Relabel or replace `/treasury` so “My Portfolio” shows deed balances, cost basis, and property — not org treasury accounts.
- [ ] Fix Hub balance keys (`BA-MAL-COVE` vs `BA-MAL` / `BA-WAT`) so a simulated buy never shows `NaN`.
- [ ] Give each listed property its own deed contract address (or drop the two duplicate listings).
- [ ] Align fee copy with the contract (today: 3% taken on each `releaseMilestone`, sent to `owner`).
- [ ] Mark M-Pesa, in-browser audit, and mock tx hashes as **Demo** in the UI.
- [ ] Point the AI assistant at escrow/audit (or disable staged payroll/vault payloads on that route).
- [ ] Replace “PRIVIUM AI” footer / theme storage / settings placeholders with BlockAcre.

**Exit:** One IA, honest demo labels, Hub loop does not break.

---

## Phase 1 — Honest on-chain demo (Fuji)

Goal: the same loop, but mint and escrow release are real Fuji transactions when a key is configured.

- [ ] Deploy `MockUSDC`, two (or four) `OnChainDeedLog`s, and `AgenticMilestoneEscrow` from `scripts/deploy.py`; stop shipping placeholder addresses as if live.
- [ ] Wire Hub mint to `avalanche` `mint-deed` only; fail visibly if the function or key is missing.
- [ ] Deposit construction USDC into escrow on-chain; Hub escrow bar reads `totalDeposited` / `totalReleased`.
- [ ] Run `auditor_agent.py` against the live escrow; Hub tails `agent_logs.json` instead of `setTimeout` fiction.
- [ ] Replace keyword-only approval with a structured checklist (milestone id, certified flag, inspector name, proof hash) parsed from the report.
- [ ] Add a single property detail view (valuation, fractions left, yield *as estimate*, escrow status, documents).
- [ ] Persist buys in Supabase (user, property, amount, tx hash) instead of only `localStorage`.

**Exit:** With `AVALANCHE_CHAIN_PRIVATE_KEY` set, a buy and a milestone release are visible on Snowtrace Fuji.

---

## Phase 2 — Investor product (testnet → controlled mainnet)

Goal: a real person can hold a fraction and understand what they own.

- [ ] Property pages with photos, location, developer, milestone schedule, document list.
- [ ] Portfolio: holdings, entry price, current implied value, escrow exposure, tx history.
- [ ] Payment: sandbox then real KES rail (M-Pesa STK or licensed partner). Show FX, fees, and min ticket before confirm.
- [ ] Cap table: `availableFractions` decrements on mint; stop selling when sold out.
- [ ] Investor KYC / wallet binding before mint.
- [ ] Escrow milestones are on-chain (id, amount, status), not a single `releaseMilestone(amount)`.
- [ ] Human override: pause agent, require second signature above a threshold, dispute window.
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
- [ ] Developer org workspace: reuse PRIVIUM treasury/payroll/approvals so the *developer* pays contractors from released escrow. Investors never see that shell.
- [ ] GTM: diaspora associations (US, UK, GCC) with one flagship Kilifi asset and published audit trail.

**Exit:** One live property, legal opinion on the wrapper, first real disbursement of yield or completed milestone to a known developer.

---

## Later / parking lot

- Secondary market for fractions (only after transfer rules exist).
- Multi-property baskets.
- County / inspector integrations (today: PDF/text in a folder).
- Mainnet Avalanche C-Chain, Core wallet deep links, mobile.
- PRIVIUM as a standalone treasury SaaS — only if BlockAcre does not need the codebase.

---

## Cut list (do not build until Phase 0 is done)

- More landing animations or extra coastal listings.
- Expanding payroll, org invites, or admin metrics for investors.
- Advertising 14–16% yield as a product feature.
- Autonomous mainnet releases from a hot agent key.
- Claiming “legal deeds” or “physical verification” in UI copy.

---

## Suggested sequence of PRs

1. IA cleanup: nav, shortcuts, demo badges, landing sections, assistant copy.
2. Hub correctness: symbols, per-property contracts, fee copy, fail-closed mint.
3. Fuji deploy path: real addresses, escrow reads, agent-driven release.
4. Persistence: Supabase holdings + property detail page.
5. Payments + KYC spike (design partner, not full rail).
6. Milestone schedule + human override on the escrow contract.
7. Legal wrapper + yield (separate workstream from the app).
