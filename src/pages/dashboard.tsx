import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatUnits } from 'ethers';
import { toast } from 'sonner';
import { useAuth } from '../providers/auth-provider';
import { AppShell } from '../components/layout/app-shell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { mintDeed } from '../lib/avalanche';
import {
  FUJI,
  addressExplorerUrl,
  connectFujiWallet,
  getFujiRpcProvider,
  isFakeTxHash,
  shortAddress,
  txExplorerUrl,
} from '../lib/fuji';
import { recordDeedPurchase } from '../lib/holdings';
import { PROPERTY_DATA, PROPERTIES_LIST } from '../lib/properties';
import { emptyBalances, readDeedBalances, readEscrow, useFujiLive, type EscrowSnapshot } from '../hooks/use-fuji';
import addresses from '../lib/addresses.json';
import {
  TrendingUp,
  Wallet,
  Loader2,
  ShieldCheck,
  CheckCircle,
  FileText,
  AlertTriangle,
  Smartphone,
  Check,
  Play,
  RotateCcw,
  ExternalLink,
} from 'lucide-react';

const KES_TO_USD = 0.0077;
const ESCROW_FEE_BPS = 300; // 3% taken on each releaseMilestone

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

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function DashboardPage() {
  const { session, user } = useAuth();
  const escrowAddress = addresses.AgenticMilestoneEscrow;
  const { live, rpcOk, checking, refresh: refreshLive } = useFujiLive(escrowAddress);

  const [walletConnected, setWalletConnected] = useState(false);
  const [userAddress, setUserAddress] = useState('');
  const [wrongNetwork, setWrongNetwork] = useState(false);
  const [avaxBalance, setAvaxBalance] = useState('0.00');
  const [tokenBalances, setTokenBalances] = useState<Record<string, string>>(emptyBalances);

  const [selectedProperty, setSelectedProperty] = useState<keyof typeof PROPERTY_DATA>('malindi');
  const [phoneNumber, setPhoneNumber] = useState('0712345678');
  const [kesAmount, setKesAmount] = useState('5000');
  const [paymentStep, setPaymentStep] = useState<'idle' | 'sending_stk' | 'waiting_pin' | 'minting' | 'success' | 'error'>('idle');
  const [paymentError, setPaymentError] = useState('');
  const [stkTxHash, setStkTxHash] = useState('');
  const [mintedAmount, setMintedAmount] = useState('0');

  const [escrow, setEscrow] = useState<EscrowSnapshot | null>(null);
  const [escrowStatus, setEscrowStatus] = useState<'locked' | 'releasing' | 'released'>('locked');
  const [releaseTxHash, setReleaseTxHash] = useState('');
  const [releaseProof, setReleaseProof] = useState('');
  const [agentLogs, setAgentLogs] = useState<AgentLog[]>([]);
  const [isAuditing, setIsAuditing] = useState(false);

  const refreshChain = useCallback(async (wallet?: string) => {
    const addr = wallet ?? userAddress;
    if (addr) {
      try {
        const provider = getFujiRpcProvider();
        const bal = await provider.getBalance(addr);
        setAvaxBalance(Number(formatUnits(bal, 18)).toFixed(4));
        setTokenBalances(await readDeedBalances(addr));
      } catch {
        /* RPC unavailable */
      }
    }
    try {
      const snap = await readEscrow(escrowAddress);
      setEscrow(snap);
      if (snap && Number(snap.released) > 0) {
        setEscrowStatus('released');
      }
    } catch {
      setEscrow(null);
    }
  }, [escrowAddress, userAddress]);

  const fetchAgentLogs = useCallback(async () => {
    try {
      const res = await fetch('/agent_logs.json', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as AgentLog[];
      const newestFirst = [...data].reverse();
      setAgentLogs(newestFirst);

      const successLog = [...data].reverse().find(
        (l) => l.type === 'TX_SUCCESS' && !isFakeTxHash(l.details?.tx_hash),
      );
      if (successLog?.details?.tx_hash) {
        setEscrowStatus('released');
        setReleaseTxHash(successLog.details.tx_hash);
        setReleaseProof(successLog.details.proof_hash || '');
      }
    } catch {
      /* no logs yet */
    }
  }, []);

  useEffect(() => {
    void fetchAgentLogs();
    const interval = setInterval(() => void fetchAgentLogs(), 3000);
    return () => clearInterval(interval);
  }, [fetchAgentLogs]);

  useEffect(() => {
    void refreshChain();
  }, [refreshChain, live]);

  const handleConnectWallet = async () => {
    try {
      setWrongNetwork(false);
      const { provider, address } = await connectFujiWallet();
      setUserAddress(address);
      setWalletConnected(true);
      const balance = await provider.getBalance(address);
      setAvaxBalance(Number(formatUnits(balance, 18)).toFixed(4));
      await refreshChain(address);
      toast.success('Connected on Avalanche Fuji');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to connect wallet.';
      setWrongNetwork(message.toLowerCase().includes('fuji') || message.toLowerCase().includes('chain'));
      toast.error(message);
    }
  };

  const handleMpesaDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletConnected) {
      toast.error('Connect a Fuji wallet first.');
      return;
    }
    const amountKes = parseFloat(kesAmount);
    if (Number.isNaN(amountKes) || amountKes <= 0) {
      toast.error('Enter a valid KES amount.');
      return;
    }
    const property = PROPERTY_DATA[selectedProperty];
    if (amountKes < property.minDeposit) {
      toast.error(`Minimum deposit is KES ${property.minDeposit.toLocaleString()}`);
      return;
    }
    if (!session?.access_token) {
      toast.error('Sign in is required to mint on Fuji.');
      return;
    }
    if (!live) {
      toast.error('Fuji contracts are not live. Deploy with AVALANCHE_CHAIN_PRIVATE_KEY, then mint.');
      return;
    }

    const usdEquivalent = amountKes * KES_TO_USD;
    setMintedAmount(usdEquivalent.toFixed(2));
    setPaymentError('');
    setPaymentStep('sending_stk');

    try {
      await delay(1600);
      setPaymentStep('waiting_pin');
      await delay(1800);
      setPaymentStep('minting');

      const result = await mintDeed(
        session.access_token,
        property.address,
        userAddress,
        usdEquivalent.toFixed(2),
      );
      if (!result.txHash || isFakeTxHash(result.txHash)) {
        throw new Error('Mint did not return a Fuji transaction hash.');
      }

      setStkTxHash(result.txHash);
      await recordDeedPurchase({
        user_id: user?.id || session.user.id,
        property_id: property.id,
        symbol: property.symbol,
        deed_address: property.address,
        wallet_address: userAddress,
        kes_amount: amountKes,
        shares: usdEquivalent.toFixed(2),
        tx_hash: result.txHash,
      });
      await refreshChain(userAddress);
      setPaymentStep('success');
      toast.success('Deed minted on Fuji');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Mint failed.';
      setPaymentError(message);
      setPaymentStep('error');
      toast.error(message);
    }
  };

  const handleTriggerAudit = async () => {
    if (isAuditing) return;
    if (live) {
      toast.message('Run the auditor on Fuji', {
        description: 'python scripts/agent/auditor_agent.py — this Hub tails public/agent_logs.json.',
      });
      setIsAuditing(true);
      setEscrowStatus('releasing');
      await fetchAgentLogs();
      setTimeout(() => setIsAuditing(false), 4000);
      return;
    }

    toast.error('Escrow is not deployed on Fuji. Simulation audit will not invent a transaction hash.');
  };

  const handleResetSimulation = () => {
    setTokenBalances(emptyBalances());
    setEscrowStatus('locked');
    setReleaseTxHash('');
    setReleaseProof('');
    setPaymentStep('idle');
    setPaymentError('');
    setAgentLogs([]);
    void refreshLive();
    void refreshChain();
  };

  const currentProperty = PROPERTY_DATA[selectedProperty];
  const calculatedUsd = parseFloat(kesAmount) * KES_TO_USD || 0;
  const deposited = escrow?.deposited ?? '0.00';
  const released = escrow?.released ?? '0.00';
  const feeOnRelease = ((parseFloat(released) * ESCROW_FEE_BPS) / 10000).toFixed(2);
  const modeLabel = checking ? 'Checking Fuji…' : live ? 'Fuji live' : rpcOk ? 'Simulation — contracts not on Fuji' : 'Fuji RPC unreachable';

  return (
    <AppShell>
      <div className="space-y-8 p-6 pb-12">
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <span>
            <strong>Avalanche Fuji (testnet)</strong> — chain ID {FUJI.chainId}. Not mainnet. M-Pesa STK is demo UX; mint only succeeds on live Fuji contracts.
          </span>
          <a href={FUJI.faucetUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-amber-100 underline underline-offset-2 shrink-0">
            Fuji faucet <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">BlockAcre Hub</h1>
            <p className="text-sm text-surface-400">
              Fractional deeds & agentic escrow on {FUJI.name}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Badge variant={live ? 'success' : 'warning'} className="border-none font-mono text-[10px]">
              {modeLabel}
            </Badge>
            {walletConnected ? (
              <div className="flex items-center gap-2 rounded-xl bg-surface-900 border border-privium-500/30 px-4 py-2 text-sm text-surface-200">
                <div className="h-2.5 w-2.5 rounded-full bg-success animate-pulse" />
                <span className="font-mono text-xs">{shortAddress(userAddress)}</span>
                <span className="ml-2 font-semibold text-privium-400">{avaxBalance} AVAX</span>
              </div>
            ) : (
              <Button onClick={handleConnectWallet} size="sm">
                <Wallet className="mr-2 h-4 w-4" />
                Connect Core Wallet
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={handleResetSimulation} className="text-surface-400 hover:text-white border-surface-800">
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        </div>

        {wrongNetwork && (
          <p className="text-sm text-amber-400 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Add {FUJI.name} (RPC {FUJI.rpcUrl}, chain ID {FUJI.chainId}) then connect again.
          </p>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          {PROPERTIES_LIST.map((prop) => (
            <Link key={prop.id} to={`/properties/${prop.id}`} className="block">
              <Card className="overflow-hidden border border-surface-800/80 bg-surface-900/50 hover:border-privium-500/40 transition-all duration-300 h-full">
                <div className="h-28 flex flex-col justify-end p-4 relative" style={{ background: prop.image }}>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  <div className="relative z-10">
                    <Badge className="bg-white/20 text-white backdrop-blur-md hover:bg-white/30 mb-2 border-none">
                      {prop.symbol}
                    </Badge>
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
                      <span className="text-surface-500 text-xs uppercase font-medium">Estimated yield</span>
                      <p className="font-semibold text-emerald-400 flex items-center gap-1">
                        <TrendingUp className="h-4 w-4" /> {prop.yield}% APR (estimate)
                      </p>
                    </div>
                    <div>
                      <span className="text-surface-500 text-xs uppercase font-medium">Total valuation</span>
                      <p className="font-semibold text-surface-200">${prop.valuation.toLocaleString()}</p>
                    </div>
                    <div>
                      <span className="text-surface-500 text-xs uppercase font-medium">My deed shares</span>
                      <p className="font-bold text-privium-400 text-base">
                        {tokenBalances[prop.symbol] || '0.00'} shares
                      </p>
                    </div>
                  </div>
                  <div className="border-t border-surface-800/80 pt-3 flex items-center justify-between text-xs text-surface-500">
                    <span className="truncate">
                      Deed:{' '}
                      <span className="font-mono text-surface-400">{shortAddress(prop.address)}</span>
                    </span>
                    <span className="text-privium-400">Details →</span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="border border-surface-800 bg-surface-900/40 lg:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white">
                <Smartphone className="h-5 w-5 text-emerald-400" />
                M-Pesa → Fuji mint
              </CardTitle>
              <CardDescription className="text-surface-400">
                STK steps are demo. The mint calls the Avalanche edge function and fails if Fuji is not live.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {paymentStep === 'idle' || paymentStep === 'error' ? (
                <form onSubmit={handleMpesaDeposit} className="space-y-4">
                  {paymentStep === 'error' && (
                    <p className="text-xs text-danger bg-danger/10 border border-danger/20 rounded-lg p-2">{paymentError}</p>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-surface-400 uppercase mb-1">Target property</label>
                    <select
                      value={selectedProperty}
                      onChange={(e) => setSelectedProperty(e.target.value as keyof typeof PROPERTY_DATA)}
                      className="w-full bg-surface-800 border border-surface-700 text-white rounded-lg p-2.5 text-sm focus:border-privium-500 outline-none"
                    >
                      {PROPERTIES_LIST.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.symbol})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-surface-400 uppercase mb-1">Phone (demo STK)</label>
                    <input
                      type="text"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      className="w-full bg-surface-800 border border-surface-700 text-white rounded-lg p-2.5 text-sm focus:border-privium-500 outline-none font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-surface-400 uppercase mb-1">KES amount</label>
                    <input
                      type="number"
                      value={kesAmount}
                      onChange={(e) => setKesAmount(e.target.value)}
                      className="w-full bg-surface-800 border border-surface-700 text-white rounded-lg p-2.5 text-sm focus:border-privium-500 outline-none font-mono"
                      required
                    />
                    <p className="text-[10px] text-surface-500 mt-1">
                      Min: KES {currentProperty.minDeposit.toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-surface-800/50 p-3 rounded-lg border border-surface-700/50 space-y-1.5 text-xs text-surface-300">
                    <div className="flex justify-between">
                      <span>USDC equivalent</span>
                      <span className="font-semibold text-white">${calculatedUsd.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Shares to mint</span>
                      <span className="font-semibold text-privium-400">{calculatedUsd.toFixed(2)} {currentProperty.symbol}</span>
                    </div>
                  </div>
                  <Button type="submit" disabled={!walletConnected || !live} className="w-full py-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold">
                    Mint on Fuji
                  </Button>
                  {!live && (
                    <p className="text-[10px] text-center text-amber-500 flex items-center justify-center gap-1">
                      <AlertTriangle className="h-3 w-3" /> Deploy contracts on Fuji to enable mint
                    </p>
                  )}
                </form>
              ) : (
                <div className="py-6 flex flex-col items-center justify-center text-center space-y-4">
                  {paymentStep === 'sending_stk' && (
                    <>
                      <Loader2 className="h-8 w-8 text-emerald-400 animate-spin" />
                      <div>
                        <h4 className="font-semibold text-white">Demo STK push</h4>
                        <p className="text-xs text-surface-400 mt-1">Not a real M-Pesa charge. Prompting {phoneNumber}…</p>
                      </div>
                    </>
                  )}
                  {paymentStep === 'waiting_pin' && (
                    <>
                      <Smartphone className="h-8 w-8 text-emerald-400" />
                      <div>
                        <h4 className="font-semibold text-white">Demo PIN</h4>
                        <p className="text-xs text-surface-400 mt-1">Then minting {calculatedUsd.toFixed(2)} {currentProperty.symbol} on Fuji.</p>
                      </div>
                    </>
                  )}
                  {paymentStep === 'minting' && (
                    <>
                      <Loader2 className="h-8 w-8 text-privium-400 animate-spin" />
                      <div>
                        <h4 className="font-semibold text-white">Minting on Fuji</h4>
                        <p className="text-xs text-surface-400 mt-1">Calling mint-deed — no fake hash if this fails.</p>
                      </div>
                    </>
                  )}
                  {paymentStep === 'success' && (
                    <>
                      <div className="h-12 w-12 bg-success/20 rounded-full flex items-center justify-center text-success">
                        <Check className="h-6 w-6" />
                      </div>
                      <div className="space-y-2">
                        <h4 className="font-semibold text-white">Minted on Fuji</h4>
                        <p className="text-xs text-surface-400">
                          {mintedAmount} {currentProperty.symbol} → {shortAddress(userAddress)}
                        </p>
                        <a
                          href={txExplorerUrl(stkTxHash)}
                          target="_blank"
                          rel="noreferrer"
                          className="block bg-surface-800/80 p-2 rounded border border-surface-700 font-mono text-[10px] text-privium-400 truncate max-w-xs mx-auto"
                        >
                          {stkTxHash}
                        </a>
                        <Button size="sm" onClick={() => setPaymentStep('idle')} className="mt-2 bg-surface-800 text-white hover:bg-surface-700">
                          Mint another
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border border-surface-800 bg-surface-900/40 lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white">
                <ShieldCheck className="h-5 w-5 text-privium-400" />
                Agentic escrow
              </CardTitle>
              <CardDescription className="text-surface-400">
                Reads <code className="text-surface-300">totalDeposited</code> / <code className="text-surface-300">totalReleased</code> on Fuji. Fees: 3% of each <code className="text-surface-300">releaseMilestone</code> to contract owner.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-surface-800/40 border border-surface-800 p-4 rounded-xl space-y-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-semibold text-white text-sm">Milestone 1: Foundation slab & columns</h4>
                    <p className="text-xs text-surface-400 mt-0.5">Malindi Cove — auditor must broadcast releaseMilestone</p>
                  </div>
                  <Badge variant={escrowStatus === 'released' ? 'success' : escrowStatus === 'releasing' ? 'warning' : 'default'} className="border-none py-1">
                    {escrowStatus === 'released' ? 'Released on Fuji' : escrowStatus === 'releasing' ? 'Awaiting agent…' : 'Escrow locked'}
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
                    className={`h-full transition-all duration-1000 ${
                      escrowStatus === 'released' ? 'w-full bg-success' : escrowStatus === 'releasing' ? 'w-2/3 bg-warning animate-pulse' : 'w-1/3 bg-privium-500'
                    }`}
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
                    <span className="text-surface-500 text-[10px] uppercase font-semibold">Fee on release</span>
                    <p className="font-bold text-privium-400 mt-0.5">
                      {escrowStatus === 'released' ? `$${feeOnRelease} (3%)` : '$0'}
                    </p>
                  </div>
                </div>
                {escrowStatus === 'released' && releaseTxHash && !isFakeTxHash(releaseTxHash) && (
                  <div className="border border-success/10 bg-success/5 p-3 rounded-lg text-xs text-success space-y-1">
                    <div className="flex items-center gap-1.5 font-medium">
                      <CheckCircle className="h-4 w-4" /> Verified release on Fuji
                    </div>
                    {releaseProof && (
                      <p className="text-[11px] text-surface-400">
                        Proof: <span className="font-mono text-surface-300">{releaseProof}</span>
                      </p>
                    )}
                    <a href={txExplorerUrl(releaseTxHash)} target="_blank" rel="noreferrer" className="text-[11px] font-mono text-privium-400 underline">
                      {releaseTxHash}
                    </a>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-surface-900/20 border border-surface-800 p-4 rounded-xl">
                <div className="space-y-1">
                  <h4 className="font-medium text-white text-sm">Fuji auditor agent</h4>
                  <p className="text-xs text-surface-400">
                    {live
                      ? 'Does not simulate a tx in the browser. Run python scripts/agent/auditor_agent.py; this panel tails the log.'
                      : 'In-browser fake releases are disabled. Deploy escrow on Fuji first.'}
                  </p>
                </div>
                <Button
                  onClick={handleTriggerAudit}
                  disabled={escrowStatus === 'released' || isAuditing || !live}
                  className="bg-privium-500 hover:bg-privium-600 text-white font-semibold"
                >
                  {isAuditing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Watching logs…
                    </>
                  ) : (
                    <>
                      <Play className="mr-2 h-4 w-4 fill-white" />
                      Watch auditor
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="border border-surface-800 bg-surface-950">
          <CardHeader className="flex flex-row items-center justify-between border-b border-surface-800 px-6 py-4">
            <div>
              <CardTitle className="text-white text-base font-bold flex items-center gap-2 font-mono">
                <span className="h-2 w-2 bg-emerald-500 rounded-full animate-ping" />
                autonomous_auditor_agent_log.sh
              </CardTitle>
              <CardDescription className="text-surface-500 text-xs">
                Tails public/agent_logs.json — TX_SUCCESS is shown as released only when the hash is a real Fuji tx
              </CardDescription>
            </div>
            <Badge variant="outline" className="border-surface-800 text-surface-400 font-mono text-[10px]">
              {FUJI.name} · {FUJI.chainId}
            </Badge>
          </CardHeader>
          <CardContent className="p-0 font-mono text-xs text-surface-300">
            <div className="bg-[#0b0f19] p-5 h-72 overflow-y-auto space-y-3.5">
              {agentLogs.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-surface-600 space-y-1.5">
                  <FileText className="h-8 w-8 text-surface-700" />
                  <p>No agent logs yet. Run the Python auditor against Fuji.</p>
                </div>
              ) : (
                agentLogs.map((log, index) => {
                  const date = new Date(log.timestamp).toLocaleTimeString();
                  const isErr = log.status === 'ERROR' || log.status === 'FAILED';
                  const isSucc = log.status === 'SUCCESS';
                  const fake = isFakeTxHash(log.details?.tx_hash) && Boolean(log.details?.tx_hash);
                  return (
                    <div key={`${log.timestamp}-${index}`} className="space-y-1 border-l-2 border-surface-800 pl-3.5 py-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-surface-500 text-[10px]">{date}</span>
                        <Badge
                          className={`text-[9px] px-1.5 border-none font-bold ${
                            isErr ? 'bg-danger/20 text-danger' : isSucc ? 'bg-success/20 text-success' : 'bg-surface-800 text-surface-400'
                          }`}
                        >
                          {log.type}
                        </Badge>
                        <span className={`font-semibold ${isErr ? 'text-red-400' : isSucc ? 'text-green-400' : 'text-surface-100'}`}>
                          {log.message}
                        </span>
                      </div>
                      {log.details && Object.keys(log.details).length > 0 && (
                        <div className="text-[11px] text-surface-400 bg-surface-900/50 p-2.5 rounded-lg border border-surface-800/40 space-y-1 max-w-4xl">
                          {log.details.milestone_id && <div>Milestone: {log.details.milestone_id}</div>}
                          {log.details.inspector && <div>Inspector: {log.details.inspector}</div>}
                          {log.details.source && <div>Indexed doc: {log.details.source}</div>}
                          {log.details.snippet && (
                            <div>
                              RAG: <span className="italic text-surface-300">"{log.details.snippet}"</span>
                            </div>
                          )}
                          {log.details.proof_hash && <div>Proof: {log.details.proof_hash}</div>}
                          {log.details.tx_hash && (
                            <div>
                              Tx:{' '}
                              {fake ? (
                                <span className="text-amber-400">ignored fake hash</span>
                              ) : (
                                <a href={txExplorerUrl(log.details.tx_hash)} target="_blank" rel="noreferrer" className="text-emerald-400 font-mono text-[10px] underline">
                                  {log.details.tx_hash}
                                </a>
                              )}
                            </div>
                          )}
                        </div>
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
