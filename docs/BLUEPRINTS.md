# Blueprints

Detailed technical drawings of how BlockAcre and PRIVIUM work. For the big picture and trust model see [ARCHITECTURE.md](ARCHITECTURE.md).

1. [Milestone state machine](#1-milestone-state-machine)
2. [Buying deed shares](#2-buying-deed-shares)
3. [Milestone approval and release](#3-milestone-approval-and-release)
4. [Developer linking and treasury sync](#4-developer-linking-and-treasury-sync)
5. [Escrow role changes](#5-escrow-role-changes)
6. [Data model](#6-data-model)
7. [Route map](#7-route-map)
8. [Repository layout](#8-repository-layout)
9. [Fee maths](#9-fee-maths)

---

## 1. Milestone state machine

Each property escrow holds an ordered list of milestones. Only the next open one can move.

```mermaid
stateDiagram-v2
    [*] --> Pending: owner addMilestone(amount)
    Pending --> Approved: agent approveMilestone(id, proofHash)\nprevious milestone Released, not paused
    Approved --> Vetoed: guardian vetoMilestone(id)\nonly inside the window
    Vetoed --> Pending: owner resetMilestone(id)
    Approved --> Released: anyone finalizeMilestone(id)\nafter approvedAt + challengeWindow, not paused,\nbalance ≥ amount
    Released --> [*]: 97% → developer, 3% → fee recipient\npaidTo[id] = developer
```

`getMilestone(id)` returns `(amount, status, approvedAt, finalizableAt, proofHash)`. `nextOpenMilestone()` returns the first milestone that is not Released.

---

## 2. Buying deed shares

```mermaid
sequenceDiagram
    autonumber
    actor I as Investor
    participant UI as Buy panel
    participant W as Wallet
    participant USDC as MockUSDC
    participant E as Property escrow
    participant AV as Edge: avalanche
    participant DB as Postgres
    participant D as Deed token

    I->>UI: Enter amount, review quote
    opt REQUIRE_KYC on
        UI->>DB: investor_verifications status = verified?
    end
    UI->>W: personal_sign(mintAuthMessage: user, wallet, deed, issued)
    W-->>UI: signature
    opt balance too low
        UI->>AV: mint-usdc (listed token only, capped)
    end
    UI->>W: USDC.approve(escrow, amount)
    UI->>W: escrow.depositFunds(amount)
    W->>E: FundsDeposited(depositor, amount)
    UI->>AV: mint-deed {deed, to, amount, depositTxHash, message, signature}
    AV->>AV: verify signature (< 30 min, same user/wallet/deed)
    AV->>E: receipt has FundsDeposited from this escrow, by `to`, ≥ amount
    AV->>D: totalSupply + shares ≤ listing cap
    AV->>DB: insert deed_mint_claims (PK deposit_tx_hash)
    alt duplicate deposit
        DB-->>AV: 23505 → "already used to mint"
    else new
        AV->>D: mint(to, shares)
        AV->>DB: store mint_tx_hash
        AV-->>UI: mint hash
        UI->>DB: insert deed_purchases
    end
```

---

## 3. Milestone approval and release

```mermaid
sequenceDiagram
    autonumber
    participant DEVCO as Developer
    participant AG as Auditor agent
    participant CH as Chroma
    participant E as Property escrow
    actor G as Guardian
    actor ANY as Anyone (agent --finalize)

    DEVCO->>AG: progress report in scripts/agent/documents/
    AG->>E: nextOpenMilestone(), getMilestone(id)
    AG->>CH: ingest documents, query "Is milestone N complete and certified?"
    CH-->>AG: relevant passages
    AG->>AG: checklist: complete · certified · no defects · inspector · ipfs:// proof
    alt report certifies a different milestone or a check fails
        AG-->>AG: refuse, log reason
    else all checks pass
        AG->>E: approveMilestone(id, proofHash)
        Note over E: status Approved, finalizableAt = now + window
    end
    opt guardian disagrees (inside window)
        G->>E: vetoMilestone(id)
        Note over E: Vetoed → owner resetMilestone(id) → Pending
    end
    ANY->>E: finalizeMilestone(id) after window
    E-->>DEVCO: 97% of amount
    E-->>E: 3% to fee recipient, paidTo[id] = developer
```

---

## 4. Developer linking and treasury sync

```mermaid
sequenceDiagram
    autonumber
    actor F as Org admin / manager
    participant UI as /developer
    participant W as Developer wallet
    participant AV as Edge: avalanche
    participant E as Property escrow
    participant DB as Postgres

    F->>UI: Link property
    UI->>W: sign linkMessage(org, property, wallet, issued)
    UI->>AV: link-project {org, property, wallet, message, signature}
    AV->>DB: caller is admin/manager of org?
    AV->>AV: exact message, < 10 min, recover signer == wallet
    AV->>E: developer() == wallet (if contract is live)
    AV->>DB: upsert developer_projects (unique property_id)

    Note over F,DB: later, after releases
    F->>UI: Sync releases
    UI->>AV: sync-escrow-releases {org}
    AV->>DB: caller is admin/manager/finance?
    loop each milestone i
        AV->>E: getMilestone(i), paidTo(i)
        alt Released and paidTo(i) == linked wallet
            AV->>DB: rpc apply_escrow_release(org, property, i, net, tx)
            Note over DB: creates "Escrow receipts · property" account if needed,<br/>insert transaction ON CONFLICT DO NOTHING,<br/>balance += net only if inserted
        end
    end
    AV-->>UI: booked count
```

---

## 5. Escrow role changes

```mermaid
sequenceDiagram
    participant O as Owner
    participant E as Escrow
    participant G as Guardian
    O->>E: proposeAgent(newAgent) / proposeDeveloper(newDev)
    Note over E: pendingAgent / pendingDeveloper set
    G->>E: confirmAgent() / confirmDeveloper()
    Note over E: role changes only now
    G->>E: transferGuardian(newGuardian)
    O->>E: setPaused(true)
    G->>E: setPaused(false)  (guardian only)
```

---

## 6. Data model

BlockAcre tables (created by the migrations in this repo) and the PRIVIUM tables they connect to.

```mermaid
erDiagram
    AUTH_USERS ||--o{ DEED_PURCHASES : buys
    AUTH_USERS ||--o{ DEED_MINT_CLAIMS : claims
    AUTH_USERS ||--o| INVESTOR_VERIFICATIONS : submits
    AUTH_USERS ||--o{ ORGANIZATION_MEMBERS : "is member"
    ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : has
    ORGANIZATIONS ||--o{ DEVELOPER_PROJECTS : links
    ORGANIZATIONS ||--o{ TREASURY_ACCOUNTS : owns
    ORGANIZATIONS ||--o{ PAYROLL_EMPLOYEES : employs
    ORGANIZATIONS ||--o{ PAYROLL_CYCLES : runs
    PAYROLL_CYCLES ||--o{ PAYROLL_CYCLE_ITEMS : contains
    PAYROLL_EMPLOYEES ||--o{ PAYROLL_CYCLE_ITEMS : "paid in"
    DEVELOPER_PROJECTS }o--o| TREASURY_ACCOUNTS : "receipts into"
    TREASURY_ACCOUNTS ||--o{ TRANSACTIONS : records

    DEED_MINT_CLAIMS {
        text deposit_tx_hash PK
        uuid user_id FK
        text deed_address
        text wallet_address
        numeric shares
        text mint_tx_hash
    }
    DEED_PURCHASES {
        uuid id PK
        uuid user_id FK
        text property_id
        text deed_address
        text wallet_address
        numeric shares
        text tx_hash
    }
    INVESTOR_VERIFICATIONS {
        uuid user_id PK
        text full_name
        text country
        text status "pending | verified | rejected"
    }
    DEVELOPER_PROJECTS {
        uuid id PK
        uuid organization_id FK
        text property_id UK
        text escrow_address
        text developer_wallet
        uuid treasury_account_id FK
        bool verified_on_chain
    }
    TREASURY_ACCOUNTS {
        uuid id PK
        uuid organization_id FK
        text name
        text type
        numeric balance
    }
    TRANSACTIONS {
        uuid id PK
        uuid organization_id FK
        text type "incl. escrow_release"
        numeric amount
        text tx_hash
        jsonb metadata
    }
```

`transactions_escrow_release_once` (partial unique index on escrow-release transactions) makes treasury inflows idempotent.

---

## 7. Route map

| Route | Page | Access | Audience |
|---|---|---|---|
| `/` | Landing | guests (signed-in users go to `/dashboard`) | Everyone |
| `/login`, `/signup`, `/forgot-password` | Auth | guests | Everyone |
| `/update-password` | Password reset | link from email | Everyone |
| `/dashboard` | Listings hub, holdings, featured escrow, agent log | signed in | Investors |
| `/properties/:id` | Photo, facts, buy panel, milestone timeline | signed in | Investors |
| `/treasury` | Org treasury accounts and transactions | signed in | Developers |
| `/developer` | Workspace: link projects, stats, sync releases | signed in (org member for data) | Developers |
| `/developer/payroll` | Payroll cycles and employees | signed in | Developers |
| `/developer/team` | Members, departments, invitations | signed in | Developers |
| `/developer/admin` | Platform admin overview | signed in (admin) | Operators |
| `/settings` | Profile, wallet & network, notifications | signed in | Everyone |
| `/ai-assistant` | Escrow explainer chat | signed in | Everyone |
| `/payroll`, `/organization`, `/admin` | Redirect to `/dashboard` (legacy) | — | — |
| `*` | 404 | — | — |

---

## 8. Repository layout

```
PRIVIUM/
├── contracts/
│   ├── AgenticMilestoneEscrow.sol   escrow v2 (milestones, guardian, 97/3)
│   ├── OnChainDeedLog.sol           ERC-20 deed shares + metadata
│   └── MockUSDC.sol                 6-decimal test stablecoin
├── test/escrow.test.cjs             14 Hardhat tests
├── hardhat.config.cjs               in-process chain (chain 43113) for tests and `npm run chain`
├── scripts/
│   ├── compile.cjs                  solc 0.8.20 → supabase/functions/avalanche/contracts/*.json
│   ├── deploy.py                    deploys everything, writes address files
│   └── agent/
│       ├── auditor_agent.py         RAG audit → approve / finalize
│       ├── requirements.txt
│       └── documents/               developer progress reports
├── shared/
│   ├── fuji.json                    chain constants
│   └── milestones.json              properties → deed/escrow keys, milestone schedule
├── src/
│   ├── App.tsx, main.tsx, index.css design tokens (see DESIGN_SYSTEM.md)
│   ├── pages/                       landing, dashboard, property, developer, treasury, payroll,
│   │                                organization, admin, settings, ai-assistant, auth pages, 404
│   ├── components/                  layout/, ui/, organization/, guards/, buy-panel,
│   │                                milestone-timeline, property-photo, wallet-*
│   ├── hooks/                       use-fuji, use-buy, use-developer, use-payroll, use-treasury …
│   ├── lib/                         fuji, abis, avalanche, developer, properties, quote,
│   │                                supabase, database.types, addresses.json
│   └── providers/                   theme, auth, wallet, organization
├── supabase/
│   ├── config.toml                  project + JWT settings per function
│   ├── functions/avalanche/         index.ts, listings.json, contracts/*.json
│   ├── functions/ai-assistant/
│   ├── functions/wallet-auth/
│   └── migrations/
├── public/                          favicon, addresses.json, agent_logs.json, deployments/, docs/, _redirects
├── docs/                            these guides
├── vercel.json                      static hosting + SPA rewrite
└── README.md · STATUS.md · ROADMAP.md
```

---

## 9. Fee maths

All amounts are MockUSDC base units (6 decimals). The contract and the sync function use the same integer maths, so the treasury always matches the chain:

```
fee = amount × 300 / 10_000        (PLATFORM_FEE_BPS = 300, integer division)
net = amount − fee                  → developer
```

Example: the 150,000 mUSDC Malindi Cove foundation milestone releases 145,500 to the developer and 4,500 to the fee recipient.

Buy quote (display only): `shares = deposit` (1 mUSDC = 1 share), `KES ≈ deposit × VITE_KES_PER_USD` (default 130).
