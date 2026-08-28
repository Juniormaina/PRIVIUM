import { Link, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { AppShell } from '../components/layout/app-shell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { getProperty, isSoldOut, remainingShares } from '../lib/properties';
import {
  FUJI,
  addressExplorerUrl,
  shortAddress,
  txExplorerUrl,
} from '../lib/fuji';
import { listDeedPurchases, type DeedPurchase } from '../lib/holdings';
import { useAuth } from '../providers/auth-provider';
import { readDeedSupply, readEscrow, useFujiLive } from '../hooks/use-fuji';
import { readDeedBalances } from '../hooks/use-fuji';
import { useBuy } from '../hooks/use-buy';
import { useWallet } from '../providers/wallet-provider';
import { ArrowLeft, Check, ExternalLink, FileText, Loader2, Wallet } from 'lucide-react';

export default function PropertyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const property = id ? getProperty(id) : undefined;
  const { user } = useAuth();
  const { address } = useWallet();
  const { live } = useFujiLive(property?.escrow ?? '');
  const [minted, setMinted] = useState<number | null>(null);
  const [escrowDeposited, setEscrowDeposited] = useState<string | null>(null);
  const [escrowReleased, setEscrowReleased] = useState<string | null>(null);
  const [purchases, setPurchases] = useState<DeedPurchase[]>([]);
  const [usdcAmount, setUsdcAmount] = useState('50');
  const [usdcBal, setUsdcBal] = useState('0.00');

  const buy = useBuy(live, usdcBal, minted);

  useEffect(() => {
    if (!property) return;
    void (async () => {
      setMinted(await readDeedSupply(property.address));
      const snap = await readEscrow(property.escrow);
      if (snap) {
        setEscrowDeposited(snap.deposited);
        setEscrowReleased(snap.released);
      }
    })();
  }, [property, buy.step]);

  useEffect(() => {
    if (!address) return;
    void readDeedBalances(address).then((b) => setUsdcBal(b.USDC || '0.00'));
  }, [address, buy.step]);

  useEffect(() => {
    if (!user?.id || !property) return;
    void listDeedPurchases(user.id).then((rows) => {
      setPurchases(rows.filter((r) => r.property_id === property.id));
    });
  }, [user?.id, property, buy.step]);

  if (!property) {
    return (
      <AppShell>
        <div className="p-8 text-center text-surface-400">
          Property not found.{' '}
          <Link to="/dashboard" className="text-privium-400 underline">
            Back to Hub
          </Link>
        </div>
      </AppShell>
    );
  }

  const left = remainingShares(property, minted);
  const soldOut = isSoldOut(property, minted);
  const releasedUsd = parseFloat(escrowReleased || '0');
  let unlocked = 0;
  let running = 0;
  for (const m of property.milestones) {
    running += m.amountUsdc;
    if (releasedUsd + 0.01 >= running) unlocked += 1;
  }

  const handleBuy = async (e: React.FormEvent) => {
    e.preventDefault();
    await buy.execute(property, parseFloat(usdcAmount));
  };

  return (
    <AppShell>
      <div className="space-y-8 p-6 pb-12 max-w-4xl">
        <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm text-surface-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Hub
        </Link>

        <div className="rounded-2xl overflow-hidden border border-surface-800">
          <div className="h-40 flex flex-col justify-end p-6 relative" style={{ background: property.image }}>
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
            <div className="relative z-10">
              <Badge className="bg-white/20 text-white border-none mb-2">{property.symbol}</Badge>
              <h1 className="text-3xl font-bold text-white">{property.name}</h1>
              <p className="text-sm text-white/80 mt-1">{property.location}</p>
              <p className="text-xs text-white/60 mt-1">Developer: {property.developer}</p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-surface-800 bg-surface-900/40 px-4 py-2 text-xs text-surface-400">
          Settles only on {FUJI.name} (chain {FUJI.chainId}). Deed shares are on-chain records, not a registered Kenyan title.
          Construction, FX, and liquidity risk sit with the investor. There is no yield product.
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-surface-800 bg-surface-900/40">
            <CardContent className="p-4">
              <p className="text-[10px] uppercase text-surface-500">Valuation</p>
              <p className="text-lg font-semibold text-white">${property.valuation.toLocaleString()}</p>
            </CardContent>
          </Card>
          <Card className="border-surface-800 bg-surface-900/40">
            <CardContent className="p-4">
              <p className="text-[10px] uppercase text-surface-500">Min buy</p>
              <p className="text-lg font-semibold text-white">{property.minUsdc} mUSDC</p>
              <p className="text-[10px] text-surface-500">${property.pricePerFraction} per share</p>
            </CardContent>
          </Card>
          <Card className="border-surface-800 bg-surface-900/40">
            <CardContent className="p-4">
              <p className="text-[10px] uppercase text-surface-500">Cap remaining</p>
              <p className="text-lg font-semibold text-white">
                {left === null ? '—' : left.toLocaleString()} / {property.totalFractions.toLocaleString()}
              </p>
              <p className="text-[10px] text-surface-500">listed cap minus on-chain supply</p>
            </CardContent>
          </Card>
          <Card className="border-surface-800 bg-surface-900/40">
            <CardContent className="p-4">
              <p className="text-[10px] uppercase text-surface-500">On-chain supply</p>
              <p className="text-lg font-semibold text-privium-400">{minted === null ? '—' : minted.toFixed(2)}</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-surface-800 bg-surface-900/40">
            <CardHeader>
              <CardTitle className="text-white">Buy this listing</CardTitle>
              <CardDescription>Same Fuji path as the Hub: approve, deposit, mint.</CardDescription>
            </CardHeader>
            <CardContent>
              {buy.step === 'working' ? (
                <div className="py-6 flex flex-col items-center text-center space-y-3">
                  <Loader2 className="h-8 w-8 text-privium-400 animate-spin" />
                  <p className="text-sm text-white">{buy.phase}</p>
                </div>
              ) : buy.step === 'success' ? (
                <div className="space-y-2 text-center">
                  <Check className="h-8 w-8 text-success mx-auto" />
                  <p className="text-sm text-white">Settled on Fuji</p>
                  {buy.hashes.mint && (
                    <a href={txExplorerUrl(buy.hashes.mint)} target="_blank" rel="noreferrer" className="block font-mono text-[11px] text-privium-400 truncate">
                      {buy.hashes.mint}
                    </a>
                  )}
                  <Button size="sm" onClick={() => buy.reset()}>Buy again</Button>
                </div>
              ) : (
                <form onSubmit={handleBuy} className="space-y-3">
                  {buy.step === 'error' && (
                    <p className="text-xs text-danger bg-danger/10 border border-danger/20 rounded-lg p-2">{buy.error}</p>
                  )}
                  <input
                    type="number"
                    min={property.minUsdc}
                    step="0.01"
                    value={usdcAmount}
                    onChange={(e) => setUsdcAmount(e.target.value)}
                    className="w-full bg-surface-800 border border-surface-700 text-white rounded-lg p-2.5 text-sm font-mono"
                  />
                  <Button type="submit" disabled={!live || soldOut} className="w-full">
                    {soldOut ? 'Sold out' : buy.address ? 'Sign buy on Fuji' : 'Connect wallet to buy'}
                  </Button>
                  {!live && (
                    <p className="text-[10px] text-amber-500 text-center">Deploy contracts before buying</p>
                  )}
                </form>
              )}
            </CardContent>
          </Card>

          <Card className="border-surface-800 bg-surface-900/40">
            <CardHeader>
              <CardTitle className="text-white">Milestone schedule</CardTitle>
              <CardDescription>
                Listed amounts. On-chain escrow is a single pool; a release is not tied to these ids yet.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {property.milestones.map((m, i) => {
                const done = i < unlocked;
                return (
                  <div key={m.id} className="flex items-center justify-between rounded-lg border border-surface-800 px-3 py-2 text-sm">
                    <div>
                      <p className="text-surface-200">{m.title}</p>
                      <p className="text-[10px] text-surface-500">{m.amountUsdc.toLocaleString()} USDC listed</p>
                    </div>
                    <Badge className={done ? 'bg-success/20 text-success border-none' : 'bg-surface-800 text-surface-400 border-none'}>
                      {done ? 'Released (pool)' : i === unlocked ? 'Next' : 'Queued'}
                    </Badge>
                  </div>
                );
              })}
              <p className="text-xs text-surface-500">
                Deposited ${escrowDeposited ?? '—'} · Released ${escrowReleased ?? '—'} · 3% of each release to owner
              </p>
              <a
                href={addressExplorerUrl(property.escrow)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-privium-400 text-xs font-mono"
              >
                {shortAddress(property.escrow)} <ExternalLink className="h-3 w-3" />
              </a>
            </CardContent>
          </Card>
        </div>

        <Card className="border-surface-800 bg-surface-900/40">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <FileText className="h-4 w-4" /> Documents
            </CardTitle>
            <CardDescription>Developer-supplied. The auditor reads these; this is not independent site verification.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {property.documents.map((doc) => (
              <div key={doc.title} className="flex justify-between text-sm border border-surface-800 rounded-lg px-3 py-2">
                {doc.href ? (
                  <a href={doc.href} target="_blank" rel="noreferrer" className="text-privium-400 hover:underline">
                    {doc.title}
                  </a>
                ) : (
                  <span className="text-surface-200">{doc.title}</span>
                )}
                <span className="text-xs text-surface-500">{doc.kind}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-surface-800 bg-surface-900/40">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Wallet className="h-4 w-4" /> Your Fuji buys
            </CardTitle>
            <CardDescription>From Supabase, or local fallback if the table is not applied yet.</CardDescription>
          </CardHeader>
          <CardContent>
            {purchases.length === 0 ? (
              <p className="text-sm text-surface-500">No recorded mints for this property.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {purchases.map((p) => (
                  <li key={p.id} className="flex flex-col sm:flex-row sm:justify-between gap-1 border border-surface-800 rounded-lg px-3 py-2">
                    <span>{p.shares} {p.symbol} · ~KES {p.kes_amount.toLocaleString()}</span>
                    <a href={`${FUJI.explorerUrl}/tx/${p.tx_hash}`} target="_blank" rel="noreferrer" className="font-mono text-[11px] text-privium-400 truncate">
                      {p.tx_hash}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
