import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useWallet } from '../providers/wallet-provider';
import { AppShell } from '../components/layout/app-shell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import {
  FUJI,
  addressExplorerUrl,
  isFakeTxHash,
  shortAddress,
  txExplorerUrl,
} from '../lib/fuji';
import { PROPERTIES_LIST, isSoldOut, remainingShares } from '../lib/properties';
import { emptyBalances, readAllDeedSupplies, readDeedBalances, readEscrow, useFujiLive, type EscrowSnapshot } from '../hooks/use-fuji';
import addresses from '../lib/addresses.json';
import {
  ShieldCheck,
  CheckCircle,
  FileText,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  Bot,
} from 'lucide-react';

const ESCROW_FEE_BPS = 300;

interface AgentLog {
  timestamp: string;
  type: string;
  status: string;
  message: string;
  details?: {
    contract_address?: string;
    amount_usdc?: string;
    proof_hash?: string;
    tx_hash?: string;
    source?: string;
    snippet?: string;
    milestone_id?: string;
    inspector?: string;
    certified?: boolean;
  };
}

export default function DashboardPage() {
  const { address, isFuji, refreshBalance } = useWallet();
  const escrowAddress = addresses.AgenticMilestoneEscrow;
  const { live, rpcOk, checking, refresh: refreshLive } = useFujiLive(escrowAddress);

  const [tokenBalances, setTokenBalances] = useState<Record<string, string>>(emptyBalances);
  const [supplies, setSupplies] = useState<Record<string, number | null>>({});
  const [escrow, setEscrow] = useState<EscrowSnapshot | null>(null);
  const [releaseTxHash, setReleaseTxHash] = useState('');
  const [releaseProof, setReleaseProof] = useState('');
  const [agentLogs, setAgentLogs] = useState<AgentLog[]>([]);

  const refreshChain = useCallback(async (wallet?: string) => {
    const addr = wallet ?? address;
    if (addr) {
      try {
        setTokenBalances(await readDeedBalances(addr));
        await refreshBalance(addr);
      } catch {
        /* RPC unavailable */
      }
    }
    try {
      setEscrow(await readEscrow(escrowAddress));
      setSupplies(await readAllDeedSupplies());
    } catch {
      setEscrow(null);
    }
  }, [address, escrowAddress, refreshBalance]);

  const fetchAgentLogs = useCallback(async () => {
    try {
      const res = await fetch('/agent_logs.json', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as AgentLog[];
      const real = data.filter((l) => !l.details?.tx_hash || !isFakeTxHash(l.details.tx_hash));
      setAgentLogs([...real].reverse());
      const successLog = [...real].reverse().find((l) => l.type === 'TX_SUCCESS');
      if (successLog?.details?.tx_hash) {
        setReleaseTxHash(successLog.details.tx_hash);
        setReleaseProof(successLog.details.proof_hash || '');
      }
    } catch {
      /* no logs */
    }
  }, []);

  useEffect(() => {
    void fetchAgentLogs();
    const interval = setInterval(() => void fetchAgentLogs(), 4000);
    return () => clearInterval(interval);
  }, [fetchAgentLogs]);

  useEffect(() => {
    void refreshChain();
  }, [refreshChain, live, address]);

  const deposited = escrow?.deposited ?? '0.00';
  const released = escrow?.released ?? '0.00';
  const remaining = escrow?.remaining ?? '0.00';
  const feeOnRelease = ((parseFloat(released) * ESCROW_FEE_BPS) / 10000).toFixed(2);
  const releasedOnChain = parseFloat(released) > 0;
  const modeLabel = checking ? 'Checking Fuji…' : live ? 'Fuji live' : rpcOk ? 'Contracts not on Fuji' : 'Fuji RPC unreachable';

  return (
    <AppShell>
      <div className="space-y-8 p-6 pb-12">
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <span>
            <strong>{FUJI.name}</strong> — chain {FUJI.chainId}. Buys are wallet-signed (approve + escrow deposit) then a deed mint. Not mainnet.
          </span>
          <a href={FUJI.faucetUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-amber-100 underline underline-offset-2 shrink-0">
            AVAX faucet <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">Listings</h1>
            <p className="text-sm text-surface-400">Open a listing to buy. Escrow below is read-only.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant={live ? 'success' : 'warning'} className="border-none font-mono text-[10px]">
              {modeLabel}
            </Badge>
            <Button variant="outline" size="sm" onClick={() => { void refreshLive(); void refreshChain(); }} className="border-surface-800">
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Refresh chain
            </Button>
          </div>
        </div>

        {!isFuji && address && (
          <p className="text-sm text-amber-400 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Wallet is not on Fuji. Connect again to add chain {FUJI.chainId} ({FUJI.rpcUrl}).
          </p>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          {PROPERTIES_LIST.map((prop) => {
            const left = remainingShares(prop, supplies[prop.id] ?? null);
            const sold = isSoldOut(prop, supplies[prop.id] ?? null);
            return (
              <Card key={prop.id} className="overflow-hidden border border-surface-800/80 bg-surface-900/50 h-full">
                <div className="h-28 flex flex-col justify-end p-4 relative" style={{ background: prop.image }}>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  <div className="relative z-10">
                    <Badge className="bg-white/20 text-white mb-2 border-none">{prop.symbol}</Badge>
                    <h3 className="text-lg font-bold text-white leading-tight">{prop.name}</h3>
                  </div>
                </div>
                <CardContent className="p-5 space-y-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-surface-500 text-xs uppercase font-medium">Location</span>
                      <p className="font-semibold text-surface-200">{prop.location}</p>
                    </div>
                    <div>
                      <span className="text-surface-500 text-xs uppercase font-medium">Listed left</span>
                      <p className="font-semibold text-surface-200">
                        {left === null ? '—' : left.toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <span className="text-surface-500 text-xs uppercase font-medium">Valuation</span>
                      <p className="font-semibold text-surface-200">${prop.valuation.toLocaleString()}</p>
                    </div>
                    <div>
                      <span className="text-surface-500 text-xs uppercase font-medium">Wallet shares</span>
                      <p className="font-bold text-privium-400 text-base">{tokenBalances[prop.symbol] || '0.00'}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Link to={`/properties/${prop.id}`} className="flex-1">
                      <Button variant="outline" className="w-full border-surface-700">Details</Button>
                    </Link>
                    {sold ? (
                      <Button className="flex-1" disabled>Sold out</Button>
                    ) : (
                      <Link to={`/properties/${prop.id}#buy`} className="flex-1">
                        <Button className="w-full bg-emerald-500 hover:bg-emerald-600 text-white">Buy</Button>
                      </Link>
                    )}
                  </div>
                  <a
                    href={addressExplorerUrl(prop.address)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-mono text-surface-400 hover:text-privium-400"
                  >
                    Deed on Snowtrace <ExternalLink className="h-3 w-3" />
                  </a>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card className="border border-surface-800 bg-surface-900/40">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-white">
                  <ShieldCheck className="h-5 w-5 text-privium-400" />
                  Escrow (on-chain)
                </CardTitle>
                <CardDescription className="text-surface-400">
                  Live <code className="text-surface-300">totalDeposited</code> / <code className="text-surface-300">totalReleased</code>. 3% of each release goes to the contract owner.
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href={addressExplorerUrl(escrowAddress)} target="_blank" rel="noreferrer">
                  <Button variant="outline" size="sm" className="border-surface-700">
                    Snowtrace <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </a>
                <Link to={`/ai-assistant?q=${encodeURIComponent('What is locked vs released for Malindi Cove?')}`}>
                  <Button variant="outline" size="sm" className="border-surface-700">
                    <Bot className="h-3.5 w-3.5" />
                    Ask assistant
                  </Button>
                </Link>
                <Button variant="outline" size="sm" className="border-surface-700" onClick={() => void refreshChain()}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-surface-800/40 border border-surface-800 p-4 rounded-xl space-y-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-semibold text-white text-sm">Milestone 1 — Foundation</h4>
                    <p className="text-xs text-surface-400 mt-0.5">Release only via auditor wallet on Fuji</p>
                  </div>
                  <Badge variant={releasedOnChain ? 'success' : 'default'} className="border-none">
                    {releasedOnChain ? 'Partial/full release' : escrow ? 'Locked' : 'Not deployed'}
                  </Badge>
                </div>
                <div className="flex justify-between text-xs text-surface-400">
                  <span>Developer: {escrow ? shortAddress(escrow.developer) : '—'}</span>
                  <a href={addressExplorerUrl(escrowAddress)} target="_blank" rel="noreferrer" className="font-mono hover:text-privium-400">
                    {shortAddress(escrowAddress)}
                  </a>
                </div>
                <div className="h-2 w-full bg-surface-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-privium-500"
                    style={{
                      width: `${Math.min(100, parseFloat(deposited) > 0 ? (parseFloat(released) / parseFloat(deposited)) * 100 : 0)}%`,
                    }}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="bg-surface-900/50 p-2.5 rounded-lg border border-surface-800">
                    <span className="text-surface-500 text-[10px] uppercase font-semibold">Deposited</span>
                    <p className="font-bold text-white mt-0.5">${parseFloat(deposited).toLocaleString()}</p>
                  </div>
                  <div className="bg-surface-900/50 p-2.5 rounded-lg border border-surface-800">
                    <span className="text-surface-500 text-[10px] uppercase font-semibold">Released</span>
                    <p className="font-bold text-emerald-400 mt-0.5">${parseFloat(released).toLocaleString()}</p>
                  </div>
                  <div className="bg-surface-900/50 p-2.5 rounded-lg border border-surface-800">
                    <span className="text-surface-500 text-[10px] uppercase font-semibold">Remaining / fees</span>
                    <p className="font-bold text-privium-400 mt-0.5">${parseFloat(remaining).toLocaleString()} / ${feeOnRelease}</p>
                  </div>
                </div>
                {releaseTxHash && !isFakeTxHash(releaseTxHash) && (
                  <div className="border border-success/10 bg-success/5 p-3 rounded-lg text-xs text-success space-y-1">
                    <div className="flex items-center gap-1.5 font-medium">
                      <CheckCircle className="h-4 w-4" /> Last auditor release
                    </div>
                    {releaseProof && <p className="text-[11px] text-surface-400 font-mono">{releaseProof}</p>}
                    <a href={txExplorerUrl(releaseTxHash)} target="_blank" rel="noreferrer" className="text-[11px] font-mono text-privium-400 underline">
                      {releaseTxHash}
                    </a>
                  </div>
                )}
              </div>
              <p className="text-xs text-surface-500">
                To release funds run <code className="text-surface-300">python scripts/agent/auditor_agent.py</code> with a funded agent key. This page only reads the chain and agent logs.
              </p>
            </CardContent>
          </Card>

        <Card className="border border-surface-800 bg-surface-950">
          <CardHeader className="flex flex-row items-center justify-between border-b border-surface-800 px-6 py-4">
            <div>
              <CardTitle className="text-white text-base font-bold flex items-center gap-2 font-mono">
                <span className="h-2 w-2 bg-emerald-500 rounded-full animate-ping" />
                auditor_agent.log
              </CardTitle>
              <CardDescription className="text-surface-500 text-xs">
                Real log file only — fake hashes are hidden
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="border-surface-800" onClick={() => void fetchAgentLogs()}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                Refresh logs
              </Button>
              <Badge variant="outline" className="border-surface-800 text-surface-400 font-mono text-[10px]">
                {FUJI.chainId}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0 font-mono text-xs text-surface-300">
            <div className="bg-[#0b0f19] p-5 h-64 overflow-y-auto space-y-3">
              {agentLogs.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-surface-600 space-y-1.5">
                  <FileText className="h-8 w-8 text-surface-700" />
                  <p>No auditor logs yet.</p>
                </div>
              ) : (
                agentLogs.map((log, index) => {
                  const isErr = log.status === 'ERROR' || log.status === 'FAILED';
                  const isSucc = log.status === 'SUCCESS';
                  return (
                    <div key={`${log.timestamp}-${index}`} className="space-y-1 border-l-2 border-surface-800 pl-3 py-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-surface-500 text-[10px]">{new Date(log.timestamp).toLocaleTimeString()}</span>
                        <Badge className={`text-[9px] px-1.5 border-none ${isErr ? 'bg-danger/20 text-danger' : isSucc ? 'bg-success/20 text-success' : 'bg-surface-800 text-surface-400'}`}>
                          {log.type}
                        </Badge>
                        <span className={isErr ? 'text-red-400' : isSucc ? 'text-green-400' : 'text-surface-100'}>{log.message}</span>
                      </div>
                      {log.details?.tx_hash && (
                        <a href={txExplorerUrl(log.details.tx_hash)} target="_blank" rel="noreferrer" className="text-[10px] text-emerald-400 font-mono underline">
                          {log.details.tx_hash}
                        </a>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
