# Command reference

## npm

| Command | What it does |
|---|---|
| `npm install` | Install JS dependencies (Node 20+) |
| `npm run dev` | Vite dev server on http://localhost:5173 (`--force` re-bundles deps) |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Serve `dist/` on http://localhost:4173 |
| `npm run typecheck` | `tsc --noEmit` over the app |
| `npm run compile` | Compile Solidity with bundled solc 0.8.20 → `supabase/functions/avalanche/contracts/*.json` |
| `npm run test:contracts` | Compile, then run the 14 escrow tests on Hardhat's in-process chain |
| `npm test` | `typecheck` + `test:contracts` (run before every PR) |
| `npm run chain` | Local EVM node on `127.0.0.1:8545`, chain ID 43113, 20 funded test accounts |

## Python

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r scripts/agent/requirements.txt
```

| Command | What it does |
|---|---|
| `python scripts/deploy.py` | Deploy MockUSDC, deeds, escrows + milestones; write address files. Placeholders if no key |
| `python scripts/agent/auditor_agent.py --property <id>` | Audit the next open milestone and approve it on-chain |
| `… --dry-run` | Run the audit, never broadcast |
| `… --finalize` | Release the approved milestone after the guardian window |
| `… --docs-prefix <prefix>` | Only read documents whose file names start with `<prefix>` |

Property ids: `malindi`, `watamu_villa`, `malindi_comm`, `watamu` (see `shared/milestones.json`).

Useful environment overrides: `FUJI_RPC_URL=http://127.0.0.1:8545`, `CHALLENGE_WINDOW_SECONDS=60`, `DRY_RUN=1`.

## Supabase CLI

| Command | What it does |
|---|---|
| `npx supabase login` | Authenticate the CLI |
| `npx supabase link --project-ref <ref>` | Link this folder to a project (`mfxkgqrwwyvpdjvdtuwj` for the team project) |
| `npx supabase db push` | Apply `supabase/migrations/*` to the linked project |
| `npx supabase db dump --schema public > file.sql` | Snapshot the schema (use for a baseline migration) |
| `npx supabase gen types typescript --project-id <ref> > src/lib/database.types.ts` | Regenerate DB types |
| `npx supabase secrets set NAME=value …` / `secrets list` | Manage edge secrets |
| `npx supabase functions deploy avalanche` | Deploy one function (also `ai-assistant`, `wallet-auth`) |
| `npx supabase functions serve --env-file .env` | Run functions locally |
| `npx supabase start` / `stop` | Local Docker Supabase stack |

## Deno (optional)

| Command | What it does |
|---|---|
| `deno check supabase/functions/avalanche/index.ts` | Type-check an edge function |

## Housekeeping

```bash
# Undo local deploy/agent output before committing
git checkout -- src/lib/addresses.json public/addresses.json public/deployments/fuji.json \
  supabase/functions/avalanche/listings.json public/agent_logs.json

# Typical feature flow
git checkout -b feat/<name> origin/main
npm test && npm run build
git push -u origin feat/<name>     # then open a PR against main
```
