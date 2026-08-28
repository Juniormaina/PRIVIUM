import { Link, useLocation, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { AppShell } from '../components/layout/app-shell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { BuyPanel } from '../components/buy-panel';
import { getProperty, remainingShares } from '../lib/properties';
import {
  FUJI,
  addressExplorerUrl,
  shortAddress,
} from '../lib/fuji';
import { listDeedPurchases, type DeedPurchase } from '../lib/holdings';
import { useAuth } from '../providers/auth-provider';
import { readDeedSupply, readEscrow, useFujiLive } from '../hooks/use-fuji';
import { readDeedBalances } from '../hooks/use-fuji';
import { useWallet } from '../providers/wallet-provider';
import { ArrowLeft, Bot, ExternalLink, FileText, Wallet } from 'lucide-react';

export default function PropertyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const property = id ? getProperty(id) : undefined;
  const { user } = useAuth();
  const { address } = useWallet();
  const { live } = useFujiLive(property?.escrow ?? '');
  const [minted, setMinted] = useState<number | null>(null);
  const [escrowDeposited, setEscrowDeposited] = useState<string | null>(null);
  const [escrowReleased, setEscrowReleased] = useState<string | null>(null);
  const [purchases, setPurchases] = useState<DeedPurchase[]>([]);
  const [usdcBal, setUsdcBal] = useState('0.00');
  const [tick, setTick] = useState(0);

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
  }, [property, tick]);

  useEffect(() => {
    if (!address) return;
    void readDeedBalances(address).then((b) => setUsdcBal(b.USDC || '0.00'));
  }, [address, tick]);

  useEffect(() => {
    if (!user?.id || !property) return;
    void listDeedPurchases(user.id).then((rows) => {
      setPurchases(rows.filter((r) => r.property_id === property.id));
    });
  }, [user?.id, property, tick]);

  useEffect(() => {
    if (location.hash !== '#buy') return;
    const t = window.setTimeout(() => {
      document.getElementById('buy')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
    return () => window.clearTimeout(t);
  }, [location.hash, property]);

  if (!property) {
    return (
      <AppShell>
        <div className="p-8 text-center text-surface-400">
          Property not found.{' '}
          <Link to="/dashboard" className="text-privium-400 underline">
            Back to listings
          </Link>
        </div>
      </AppShell>
    );
  }

  const left = remainingShares(property, minted);
  const releasedUsd = parseFloat(escrowReleased || '0');
  let unlocked = 0;
  let running = 0;
  for (const m of property.milestones) {
    running += m.amountUsdc;
    if (releasedUsd + 0.01 >= running) unlocked += 1;
  }

  const escrowQuestion = `What is locked vs released for ${property.name}?`;

  return (
    <AppShell>
      <div className="space-y-8 p-6 pb-12 max-w-4xl">
        <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm text-surface-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Listings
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

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            className="bg-emerald-500 hover:bg-emerald-600 text-white"
            onClick={() => document.getElementById('buy')?.scrollIntoView({ behavior: 'smooth' })}
          >
            Buy shares
          </Button>
          <a href={addressExplorerUrl(property.address)} target="_blank" rel="noreferrer">
            <Button size="sm" variant="outline" className="border-surface-700">
              Deed on Snowtrace <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </a>
          <Link to={`/ai-assistant?q=${encodeURIComponent(escrowQuestion)}`}>
            <Button size="sm" variant="outline" className="border-surface-700">
              <Bot className="h-3.5 w-3.5" />
              Ask about escrow
            </Button>
          </Link>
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
              <CardDescription>You sign approve + escrow deposit. The deed mints to this wallet.</CardDescription>
            </CardHeader>
            <CardContent>
              <BuyPanel
                property={property}
                live={live}
                minted={minted}
                usdcBalance={usdcBal}
                onSettled={() => setTick((n) => n + 1)}
              />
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
                Escrow {shortAddress(property.escrow)} <ExternalLink className="h-3 w-3" />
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
              <div key={doc.title} className="flex items-center justify-between gap-3 text-sm border border-surface-800 rounded-lg px-3 py-2">
                <div>
                  <p className="text-surface-200">{doc.title}</p>
                  <p className="text-xs text-surface-500">{doc.kind}</p>
                </div>
                {doc.href ? (
                  <a href={doc.href} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="outline" className="border-surface-700">
                      Open
                    </Button>
                  </a>
                ) : (
                  <Button size="sm" variant="outline" disabled>
                    Not attached
                  </Button>
                )}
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
