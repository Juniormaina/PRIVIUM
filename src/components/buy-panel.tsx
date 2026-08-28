import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ExternalLink, Loader2 } from 'lucide-react';
import { Button } from './ui/button';
import { WalletButton } from './wallet-button';
import { useBuy } from '../hooks/use-buy';
import { isSoldOut, remainingShares, type Property } from '../lib/properties';
import { FUJI, txExplorerUrl } from '../lib/fuji';

const PRESETS = [10, 50, 100] as const;

export function BuyPanel({
  property,
  live,
  minted,
  usdcBalance,
  onSettled,
}: {
  property: Property;
  live: boolean;
  minted: number | null;
  usdcBalance: string;
  onSettled?: () => void;
}) {
  const buy = useBuy(live, usdcBalance, minted);
  const [amount, setAmount] = useState(String(Math.max(property.minUsdc, 50)));
  const soldOut = isSoldOut(property, minted);
  const left = remainingShares(property, minted);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await buy.execute(property, parseFloat(amount));
    if (ok) onSettled?.();
  };

  return (
    <div id="buy" className="scroll-mt-24">
      {buy.step === 'working' ? (
        <div className="py-8 flex flex-col items-center text-center space-y-3">
          <Loader2 className="h-8 w-8 text-privium-400 animate-spin" />
          <p className="text-sm text-white font-medium">{buy.phase}</p>
          <p className="text-xs text-surface-500">Confirm each wallet popup. Do not close it.</p>
        </div>
      ) : buy.step === 'success' ? (
        <div className="space-y-3 text-center">
          <Check className="h-8 w-8 text-success mx-auto" />
          <p className="text-sm font-medium text-white">Shares minted to your wallet</p>
          {buy.hashes.mint && (
            <a
              href={txExplorerUrl(buy.hashes.mint)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-mono text-privium-400"
            >
              View mint on Snowtrace <ExternalLink className="h-3 w-3" />
            </a>
          )}
          <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
            <Link to="/treasury">
              <Button size="sm">Open portfolio</Button>
            </Link>
            <Link to={`/ai-assistant?q=${encodeURIComponent(`What is locked vs released for ${property.name}?`)}`}>
              <Button size="sm" variant="outline">Ask escrow assistant</Button>
            </Link>
            <Button size="sm" variant="ghost" onClick={() => buy.reset()}>
              Buy more
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {buy.step === 'error' && (
            <p className="text-xs text-danger bg-danger/10 border border-danger/20 rounded-lg p-2">{buy.error}</p>
          )}

          {!buy.address || !buy.isFuji ? (
            <div className="rounded-lg border border-surface-800 bg-surface-900/60 p-3 space-y-2">
              <p className="text-xs text-surface-400">
                {buy.address ? 'Switch to Fuji, then sign the buy.' : 'Connect Core or MetaMask on Fuji, then sign the buy.'}
              </p>
              <WalletButton />
            </div>
          ) : null}

          <div>
            <label className="block text-xs font-semibold text-surface-400 uppercase mb-1.5">Amount (mUSDC)</label>
            <div className="flex gap-2 mb-2">
              {PRESETS.filter((n) => n >= property.minUsdc).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setAmount(String(n))}
                  className={`flex-1 rounded-lg border px-2 py-1.5 text-xs font-medium ${
                    amount === String(n)
                      ? 'border-privium-500 bg-privium-500/10 text-privium-300'
                      : 'border-surface-700 text-surface-400 hover:border-surface-500'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <input
              type="number"
              min={property.minUsdc}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full bg-surface-800 border border-surface-700 text-white rounded-lg p-2.5 text-sm font-mono outline-none focus:border-privium-500"
              required
            />
            <p className="text-[10px] text-surface-500 mt-1">
              Min {property.minUsdc} · 1 mUSDC = 1 {property.symbol} share
              {left !== null ? ` · ${left.toLocaleString()} left` : ''}
              {` · wallet ${usdcBalance} mUSDC`}
            </p>
            <a href={FUJI.faucetUrl} target="_blank" rel="noreferrer" className="inline-block text-[10px] text-privium-400 hover:underline mt-1">
              Need AVAX for gas? Open Fuji faucet
            </a>
          </div>

          <Button
            type="submit"
            disabled={!live || soldOut || !buy.address || !buy.isFuji}
            className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-semibold"
          >
            {soldOut ? 'Sold out' : 'Sign buy on Fuji'}
          </Button>
          {!live && (
            <p className="text-[10px] text-center text-amber-500">
              Contracts are not on Fuji yet. Deploy first — this button stays off until then.
            </p>
          )}
        </form>
      )}
    </div>
  );
}
