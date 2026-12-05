# Architecture

BlockAcre (investor app) and PRIVIUM (developer workspace) share one React SPA, one Supabase project and one set of Solidity contracts on Avalanche Fuji. The AI auditor agent runs off-chain in Python and can only *propose* a release; a human guardian can stop it; anyone can execute it after a waiting period.

Detailed diagrams (state machine, sequences, data model, routes) are in [BLUEPRINTS.md](BLUEPRINTS.md).

---

## System context

```mermaid
flowchart TB
    subgraph People
        INV([Investor])
        DEV([Developer company<br/>finance / admin])
        GUA([Guardian])
        OPS([Operator])
    end

    subgraph Browser["Browser — React SPA (BlockAcre + PRIVIUM)"]
        UI[Pages & components]
        WAL[Wallet provider<br/>Core / MetaMask via EIP-6963]
    end

    subgraph Supabase
        AUTH[Auth<br/>email · Web3]
        DB[(Postgres + RLS)]
        EF_AV[Edge: avalanche]
        EF_AI[Edge: ai-assistant]
        EF_WA[Edge: wallet-auth]
    end

    subgraph Fuji["Avalanche Fuji C-Chain (43113)"]
        USDC[MockUSDC]
        DEED[OnChainDeedLog ×4]
        ESC[AgenticMilestoneEscrow ×4]
    end

    subgraph Agent["Auditor agent (Python)"]
        RAG[Chroma RAG over<br/>progress reports]
        W3[web3.py signer]
    end

    OPENAI[(OpenAI API)]
    UNS[(Unsplash CDN)]

    INV --> UI
    DEV --> UI
    UI --> AUTH
    UI --> DB
    UI --> EF_AV
    UI --> EF_AI
    UI --> EF_WA
    UI -- "read (JSON-RPC)" --> Fuji
    WAL -- "approve / deposit / sign" --> Fuji
    UI -. photos .-> UNS
    EF_AV -- "verify deposit, mint, read paidTo" --> Fuji
    EF_AV --> DB
    EF_AI --> OPENAI
    RAG --> W3
    W3 -- "approveMilestone / finalizeMilestone" --> ESC
    GUA -- "veto / pause (Snowtrace or wallet)" --> ESC
    OPS -- "deploy.py" --> Fuji
```

---

## Components

### Frontend (`src/`)

| Area | Files | Responsibility |
|---|---|---|
| Entry & routing | `main.tsx`, `App.tsx` | Lazy-loaded routes; `ProtectedRoute` / `GuestRoute` guards |
| Providers | `providers/app-providers.tsx` → `ThemeProvider` → `AuthProvider` → `WalletProvider`; `OrganizationProvider` in `App.tsx` | Theme (light/dark, follows device), Supabase session with local wallet fallback, wallet discovery and Fuji switching, current organisation |
| Data fetching | `hooks/use-*.ts` (TanStack Query) | Supabase queries (`use-organization`, `use-payroll`, `use-treasury`, `use-developer` …) and chain reads (`use-fuji`) |
| Chain access | `lib/fuji.ts`, `lib/abis.ts`, `lib/wallet-tx.ts` | Read via `JsonRpcProvider` (public Fuji RPC or `VITE_FUJI_RPC_URL`); write via the wallet's `BrowserProvider` |
| Edge calls | `lib/avalanche.ts`, `lib/developer.ts`, `lib/wallet-auth.ts` | Typed wrappers around edge function actions; build the exact messages the server verifies |
| Domain config | `lib/properties.ts`, `shared/milestones.json`, `lib/addresses.json`, `lib/quote.ts` | Listings, photos, milestone schedule, deployed addresses, quote maths |
| Layout | `components/layout/*` | App shell with skip link, collapsible sidebar, accessible mobile drawer, header |
| UI kit | `components/ui/*` | Button, Card, Badge, Dialog, Input, Select, Table, Skeleton, Avatar (token-styled) |
| Feature components | `buy-panel.tsx`, `milestone-timeline.tsx`, `property-photo.tsx`, `organization/*` | Buy flow and quote, on-chain milestone timeline, photo with gradient fallback, org management dialogs |

### Supabase (`supabase/`)

| Piece | Responsibility |
|---|---|
| Auth | Email + password, Web3 (Ethereum) sign-in; `wallet-auth` function as fallback session issuer |
| Postgres | PRIVIUM org-finance tables (organisations, members, departments, payroll, treasury, transactions, approvals, audit logs, notifications) plus BlockAcre tables (`deed_purchases`, `deed_mint_claims`, `developer_projects`, `investor_verifications`). RLS on every table |
| `avalanche` function | The only holder of the deployer key. Verifies deposits and signatures before minting; links developer projects; books escrow releases through the `apply_escrow_release` RPC |
| `ai-assistant` function | Escrow explainer chat with a fixed system prompt; cannot call contracts |
| `wallet-auth` function | Issues a Supabase session for a verified wallet signature |

### Contracts (`contracts/`)

| Contract | Role |
|---|---|
| `MockUSDC` | 6-decimal test stablecoin; faucet mints through the edge function |
| `OnChainDeedLog` | ERC-20 deed shares per property with metadata (valuation, location, deed hash); minted by the deployer |
| `AgenticMilestoneEscrow` (v2) | Holds deposits per property; ordered milestones; agent approves, guardian vetoes/pauses, anyone finalizes after the window; 97% developer / 3% fee; `paidTo[id]` |

### Auditor agent (`scripts/agent/`)

`auditor_agent.py` reads the next open milestone from chain, queries Chroma for that milestone in the developer's documents, builds a structured checklist (complete, certified, no defects, inspector named, IPFS proof hash) and only then signs `approveMilestone(id, proofHash)`. `--finalize` releases after the window; `--dry-run` never broadcasts. Every step is logged to `public/agent_logs.json`.

---

## Trust model

| Actor | Can | Cannot |
|---|---|---|
| Investor | Deposit to an escrow, receive deed shares for their own verified deposit | Mint without depositing, mint twice from one deposit, mint to someone else's wallet |
| Agent key | Approve the **next** milestone with a proof hash; finalize after the window | Pay out immediately, skip milestones, change roles |
| Guardian | Veto during the window, pause, unpause, confirm role changes, hand over its own role | Approve or redirect funds |
| Owner (deployer) | Add milestones, reset vetoed milestones, propose new agent/developer, pause, set fee recipient | Unpause, change agent/developer without the guardian |
| Anyone | Call `finalizeMilestone` once the window has passed | Change who gets paid |
| Edge function | Mint deeds and test USDC with the deployer key under the checks below | Move escrow funds (it is not an escrow role) |
| Org admin/manager | Link a property to their org, after the developer wallet signs | Link a property whose on-chain developer is another wallet |
| Org finance | Sync releases into treasury | Book a release that wasn't paid to the linked wallet, or book it twice |

## Security controls

**On-chain**
- Two-step release (approve → window → finalize) with guardian veto; window capped at 30 days.
- Milestones release strictly in order; double release reverts; insufficient balance reverts.
- Two-party role changes (owner proposes, guardian confirms); only the guardian unpauses or transfers the guardian role.
- `paidTo[id]` is an immutable record of who was paid per milestone.

**Edge `mint-deed`** (in this order)
1. Receiving wallet signed `BlockAcre mint authorization` for this user, wallet and deed, issued < 30 min ago.
2. Investor is verified when `REQUIRE_KYC=true`.
3. The deposit transaction emitted `FundsDeposited` from this listing's escrow, by the receiving wallet, for at least the amount.
4. Total supply stays within the listing cap.
5. A `deed_mint_claims` row is inserted first (unique per deposit tx), so retries and races cannot double-mint; a pre-broadcast failure deletes the claim so the buyer can retry.

**Other**
- Operator-only actions are gated by `OPERATOR_USER_IDS` (403 otherwise). Faucet only mints the listed MockUSDC, capped.
- `link-project` checks org role, exact message text, a 10-minute signature age and the recovered signer against `escrow.developer()`.
- `sync-escrow-releases` books only milestones where `paidTo(i)` equals the linked wallet, with BigInt fee maths matching the contract; `apply_escrow_release` is `security definer`, revoked from `anon`/`authenticated`, and idempotent via a partial unique index.
- RLS everywhere; users can only read their own claims and verifications, and can only insert verification requests as `pending`.

---

## Shared configuration

One source of truth for property and milestone data, read by every layer:

```mermaid
flowchart LR
    M[shared/milestones.json] --> FE[Frontend<br/>lib/properties.ts]
    M --> DP[scripts/deploy.py]
    M --> AG[auditor_agent.py]
    F[shared/fuji.json] --> DP
    F --> AG
    DP --> A1[src/lib/addresses.json]
    DP --> A2[public/addresses.json]
    DP --> L[supabase/functions/avalanche/listings.json]
    A1 --> FE
    L --> EF[Edge: avalanche]
```

---

## Key decisions

| Decision | Why | Trade-off |
|---|---|---|
| Agent approves, guardian vetoes, anyone finalizes | An AI mistake or stolen agent key can't pay out instantly | Releases wait for the window (default 24 h) |
| One escrow per property | Funds and milestones of different projects never mix | One deployment per listing |
| Mint on the server after verifying the deposit | Deed ownership must match money actually in escrow | Requires the edge function and its key |
| Claims table before minting | Exactly-once minting under retries and concurrency | Extra DB write per buy |
| Dark-first, theme-aware colour scale | Existing pages work in both themes without per-class `dark:` pairs | New code must follow the rule ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)) |
| Hot-linked Unsplash photos with gradient fallback | No binary assets in the repo; licence allows free use | Photos need the CDN; offline shows gradients |
| Testnet MockUSDC | Free, controllable demos | Not real value; mainnet needs a real stablecoin |
