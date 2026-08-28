import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { isAddress } from 'ethers';
import { toast } from 'sonner';
import { AppShell } from '../components/layout/app-shell';
import { WalletButton } from '../components/wallet-button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { useWallet } from '../providers/wallet-provider';
import { useAuth } from '../providers/auth-provider';
import { PROPERTIES_LIST } from '../lib/properties';
import { emptyBalances, readDeedBalances, readEscrow } from '../hooks/use-fuji';
import { transferDeed } from '../lib/wallet-tx';
import { listDeedPurchases, type DeedPurchase } from '../lib/holdings';
import { addressExplorerUrl, shortAddress, txExplorerUrl, FUJI } from '../lib/fuji';
import { ArrowUpRight, Copy, Loader2, RefreshCw, Wallet } from 'lucide-react';

export default function TreasuryPage() {
  const { address, isFuji, connect, refreshBalance, avaxBalance } = useWallet();
  const { user } = useAuth();
  const [balances, setBalances] = useState<Record<string, string>>(emptyBalances);
  const [loading, setLoading] = useState(false);
  const [fromSymbol, setFromSymbol] = useState(PROPERTIES_LIST[0]?.symbol ?? '');
  const [toAddress, setToAddress] = useState('');
  const [sendAmount, setSendAmount] = useState('');
  const [sending, setSending] = useState(false);
  const [purchases, setPurchases] = useState<DeedPurchase[]>([]);
  const [escrowLeft, setEscrowLeft] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!address) {
      setBalances(emptyBalances());
      return;
    }
    setLoading(true);
    try {
      setBalances(await readDeedBalances(address));
      await refreshBalance(address);
      const snap = await readEscrow(PROPERTIES_LIST[0]?.escrow ?? '');
      setEscrowLeft(snap?.remaining ?? null);
    } finally {
      setLoading(false);
    }
  }, [address, refreshBalance]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!user?.id) return;
    void listDeedPurchases(user.id).then(setPurchases);
  }, [user?.id]);

  const holdings = PROPERTIES_LIST.filter((p) => parseFloat(balances[p.symbol] || '0') > 0);
  const selected = PROPERTIES_LIST.find((p) => p.symbol === fromSymbol) ?? PROPERTIES_LIST[0];

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!address) {
      await connect();
      return;
    }
    if (!isFuji) {
      toast.error(`Switch to ${FUJI.name} to transfer.`);
      return;
    }
    if (!selected) return;
    if (!isAddress(toAddress)) {
      toast.error('Enter a valid recipient address.');
      return;
    }
    const amt = parseFloat(sendAmount);
    if (Number.isNaN(amt) || amt <= 0) {
      toast.error('Enter a share amount.');
      return;
    }
    setSending(true);
    try {
      const hash = await transferDeed(selected.address, toAddress, amt.toFixed(2));
      toast.success('Transfer confirmed');
      setSendAmount('');
      await refresh();
      window.open(txExplorerUrl(hash), '_blank');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Transfer failed.');
    } finally {
      setSending(false);
    }
  };

  const copyAddress = async () => {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      toast.success('Address copied');
    } catch {
      toast.error('Could not copy address');
    }
  };

  return (
    <AppShell>
      <div className="space-y-8 p-6 pb-12">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
            <h1 className="text-3xl font-bold text-white">Portfolio</h1>
            <p className="text-sm text-surface-400">Deed balances from your Fuji wallet — not simulated treasury accounts.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {address && (
              <Button variant="outline" size="sm" className="border-surface-700" onClick={() => void refresh()}>
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </Button>
            )}
            <Link to="/dashboard">
              <Button variant="outline" size="sm" className="border-surface-700">Browse listings</Button>
            </Link>
            <WalletButton />
          </div>
        </div>

        {!address ? (
          <Card className="border-surface-800 bg-surface-900/40">
            <CardContent className="py-16 flex flex-col items-center text-center gap-3">
              <Wallet className="h-10 w-10 text-privium-400" />
              <p className="text-surface-300">Connect a wallet to read on-chain holdings.</p>
              <div className="flex gap-2">
                <Button onClick={() => void connect()}>Connect wallet</Button>
                <Link to="/dashboard">
                  <Button variant="outline">Browse listings</Button>
                </Link>
              </div>
        </CardContent>
      </Card>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-4">
              <Card className="border-surface-800 bg-surface-900/40">
                <CardContent className="p-4">
                  <p className="text-[10px] uppercase text-surface-500">AVAX</p>
                  <p className="text-2xl font-semibold text-white">{loading ? '…' : avaxBalance}</p>
          </CardContent>
        </Card>
              <Card className="border-surface-800 bg-surface-900/40">
                <CardContent className="p-4">
                  <p className="text-[10px] uppercase text-surface-500">mUSDC</p>
                  <p className="text-2xl font-semibold text-white">{loading ? '…' : balances.USDC}</p>
          </CardContent>
        </Card>
              <Card className="border-surface-800 bg-surface-900/40">
                <CardContent className="p-4">
                  <p className="text-[10px] uppercase text-surface-500">Wallet</p>
                  <div className="flex items-center gap-2 mt-1">
                    <a href={addressExplorerUrl(address)} target="_blank" rel="noreferrer" className="text-sm font-mono text-privium-400">
                      {shortAddress(address)}
                    </a>
                    <button type="button" onClick={() => void copyAddress()} className="text-surface-500 hover:text-white" aria-label="Copy address">
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
          </CardContent>
        </Card>
              <Card className="border-surface-800 bg-surface-900/40">
                <CardContent className="p-4">
                  <p className="text-[10px] uppercase text-surface-500">Escrow remaining</p>
                  <p className="text-2xl font-semibold text-white">{escrowLeft ?? '—'}</p>
                  <p className="text-[10px] text-surface-500">mUSDC still locked</p>
          </CardContent>
        </Card>
      </div>

            <Card className="border-surface-800 bg-surface-900/40">
              <CardHeader>
                <CardTitle className="text-white">Deed holdings</CardTitle>
                <CardDescription>balanceOf on each OnChainDeedLog</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {PROPERTIES_LIST.map((p) => {
                  const shares = parseFloat(balances[p.symbol] || '0');
                  const basis = purchases
                    .filter((row) => row.symbol === p.symbol)
                    .reduce((sum, row) => sum + parseFloat(row.shares) * p.pricePerFraction, 0);
                  const implied = shares * p.pricePerFraction;
                  return (
                  <div
                    key={p.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-surface-800 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-white">{p.name}</p>
                      <p className="text-xs text-surface-500 font-mono">{p.symbol}</p>
                      {shares > 0 && (
                        <p className="text-[10px] text-surface-500 mt-0.5">
                          Cost ${basis.toFixed(0)} · implied ${implied.toFixed(0)} at ${p.pricePerFraction}/share
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <p className="text-lg font-semibold text-privium-400">{balances[p.symbol] || '0.00'}</p>
                      <Link to={`/properties/${p.id}`}>
                        <Button size="sm" variant="outline" className="border-surface-700">Details</Button>
                      </Link>
                      <Link to={`/properties/${p.id}#buy`}>
                        <Button size="sm">Buy more</Button>
                      </Link>
                    </div>
                  </div>
                  );
                })}
                {holdings.length === 0 && (
                  <p className="text-xs text-surface-500">
                    No shares yet.{' '}
                    <Link to="/dashboard" className="text-privium-400 hover:underline">Browse listings</Link>
                    {' '}and buy from a listing page.
                  </p>
                )}
          </CardContent>
        </Card>

            <Card className="border-surface-800 bg-surface-900/40">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <ArrowUpRight className="h-4 w-4" /> Transfer deeds
                </CardTitle>
                <CardDescription>You sign an ERC-20 transfer on Fuji.</CardDescription>
          </CardHeader>
          <CardContent>
                <form onSubmit={handleTransfer} className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={fromSymbol}
                    onChange={(e) => setFromSymbol(e.target.value)}
                    className="bg-surface-800 border border-surface-700 text-white rounded-lg p-2.5 text-sm"
                  >
                    {PROPERTIES_LIST.map((p) => (
                      <option key={p.id} value={p.symbol}>{p.symbol} (bal {balances[p.symbol] || '0.00'})</option>
                    ))}
                  </select>
              <input
                    value={sendAmount}
                    onChange={(e) => setSendAmount(e.target.value)}
                    placeholder="Shares"
                    className="bg-surface-800 border border-surface-700 text-white rounded-lg p-2.5 text-sm font-mono"
                  />
                  <input
                    value={toAddress}
                    onChange={(e) => setToAddress(e.target.value)}
                    placeholder="0x recipient"
                    className="sm:col-span-2 bg-surface-800 border border-surface-700 text-white rounded-lg p-2.5 text-sm font-mono"
                  />
                  <Button type="submit" disabled={sending || !isFuji} className="sm:col-span-2">
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign transfer'}
              </Button>
                </form>
        </CardContent>
      </Card>

            <Card className="border-surface-800 bg-surface-900/40">
              <CardHeader>
                <CardTitle className="text-white">Recorded buys</CardTitle>
                <CardDescription>Fuji mint hashes stored for this account</CardDescription>
              </CardHeader>
              <CardContent>
                {purchases.length === 0 ? (
                  <p className="text-sm text-surface-500">
                    No recorded mints.{' '}
                    <Link to="/dashboard" className="text-privium-400 hover:underline">Buy from a listing</Link>
                  </p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {purchases.map((p) => (
                      <li key={p.id} className="flex flex-col sm:flex-row sm:justify-between gap-1 border border-surface-800 rounded-lg px-3 py-2">
                        <span>{p.shares} {p.symbol}</span>
                        <a href={txExplorerUrl(p.tx_hash)} target="_blank" rel="noreferrer" className="font-mono text-[11px] text-privium-400 truncate">
                          {p.tx_hash}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
