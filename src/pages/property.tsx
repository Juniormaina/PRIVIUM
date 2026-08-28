import { Link, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Contract, formatUnits } from 'ethers';
import { AppShell } from '../components/layout/app-shell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { getProperty } from '../lib/properties';
import { ON_CHAIN_DEED_LOG_ABI } from '../lib/abis';
import {
  FUJI,
  addressExplorerUrl,
  contractHasCode,
  getFujiRpcProvider,
  shortAddress,
} from '../lib/fuji';
import { listDeedPurchases, type DeedPurchase } from '../lib/holdings';
import { useAuth } from '../providers/auth-provider';
import { readEscrow } from '../hooks/use-fuji';
import { ArrowLeft, ExternalLink, FileText, Wallet } from 'lucide-react';

export default function PropertyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const property = id ? getProperty(id) : undefined;
  const { user } = useAuth();
  const [onChainSupply, setOnChainSupply] = useState<string | null>(null);
  const [escrowDeposited, setEscrowDeposited] = useState<string | null>(null);
  const [escrowReleased, setEscrowReleased] = useState<string | null>(null);
  const [purchases, setPurchases] = useState<DeedPurchase[]>([]);

  useEffect(() => {
    if (!property) return;
    void (async () => {
      if (await contractHasCode(property.address)) {
        try {
          const contract = new Contract(property.address, ON_CHAIN_DEED_LOG_ABI, getFujiRpcProvider());
          const supply = await contract.totalSupply();
          setOnChainSupply(Number(formatUnits(supply, 18)).toFixed(2));
        } catch {
          setOnChainSupply(null);
        }
      }
      const snap = await readEscrow(property.escrow);
      if (snap) {
        setEscrowDeposited(snap.deposited);
        setEscrowReleased(snap.released);
      }
    })();
  }, [property]);

  useEffect(() => {
    if (!user?.id || !property) return;
    void listDeedPurchases(user.id).then((rows) => {
      setPurchases(rows.filter((r) => r.property_id === property.id));
    });
  }, [user?.id, property]);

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

  const remaining =
    onChainSupply !== null
      ? Math.max(0, property.totalFractions - parseFloat(onChainSupply))
      : null;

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
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-surface-800 bg-surface-900/40 px-4 py-2 text-xs text-surface-400">
          Settles only on {FUJI.name} (chain {FUJI.chainId}). Deed shares are on-chain records, not a registered Kenyan title.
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
              <p className="text-[10px] uppercase text-surface-500">Fractions listed</p>
              <p className="text-lg font-semibold text-white">
                {remaining === null ? '—' : remaining.toLocaleString()} / {property.totalFractions.toLocaleString()}
              </p>
              <p className="text-[10px] text-surface-500">listed cap minus on-chain supply</p>
            </CardContent>
          </Card>
          <Card className="border-surface-800 bg-surface-900/40">
            <CardContent className="p-4">
              <p className="text-[10px] uppercase text-surface-500">On-chain supply</p>
              <p className="text-lg font-semibold text-privium-400">{onChainSupply ?? '—'}</p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-surface-800 bg-surface-900/40">
          <CardHeader>
            <CardTitle className="text-white">Escrow</CardTitle>
            <CardDescription>{property.milestone}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-surface-400">
              Deposited ${escrowDeposited ?? '—'} · Released ${escrowReleased ?? '—'} (USDC, 6 decimals)
            </p>
            <a
              href={addressExplorerUrl(property.escrow)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-privium-400 text-xs font-mono"
            >
              {shortAddress(property.escrow)} <ExternalLink className="h-3 w-3" />
            </a>
            <p className="text-xs text-surface-500">
              Settlement fee is 3% of each <code>releaseMilestone</code>, paid to the contract owner.
            </p>
          </CardContent>
        </Card>

        <Card className="border-surface-800 bg-surface-900/40">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <FileText className="h-4 w-4" /> Documents
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {property.documents.map((doc) => (
              <div key={doc.title} className="flex justify-between text-sm border border-surface-800 rounded-lg px-3 py-2">
                <span className="text-surface-200">{doc.title}</span>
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
                    <span>{p.shares} {p.symbol} · KES {p.kes_amount.toLocaleString()}</span>
                    <a href={`${FUJI.explorerUrl}/tx/${p.tx_hash}`} target="_blank" rel="noreferrer" className="font-mono text-[11px] text-privium-400 truncate">
                      {p.tx_hash}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Link to="/dashboard">
          <Button>Buy from Hub</Button>
        </Link>
      </div>
    </AppShell>
  );
}
