import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ExternalLink, Loader2 } from 'lucide-react';
import { Button, buttonVariants } from './ui/button';
import { WalletButton } from './wallet-button';
import { useBuy } from '../hooks/use-buy';
import { isSoldOut, remainingShares, type Property } from '../lib/properties';
import { FUJI, txExplorerUrl, shortAddress } from '../lib/fuji';
import { quoteBuy, KES_PER_USD, REQUIRE_KYC } from '../lib/quote';
import { useSubmitVerification, useVerification } from '../hooks/use-verification';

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
  const quote = quoteBuy(property, parseFloat(amount), left, parseFloat(usdcBalance) || 0);
  const verification = useVerification();
  const kycStatus = verification.data?.status ?? 'none';
  const kycBlocked = REQUIRE_KYC && kycStatus !== 'verified';
  const quoteProblem = quote.belowMinimum
    ? `Minimum is ${property.minUsdc} mUSDC`
    : quote.overRemaining
      ? `Only ${left?.toLocaleString()} shares left`
      : null;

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
          <p className="text-sm text-surface-100 font-medium">{buy.phase}</p>
          <p className="text-xs text-surface-500">Confirm each wallet popup. Do not close it.</p>
        </div>
      ) : buy.step === 'success' ? (
        <div className="space-y-3 text-center">
          <Check className="h-8 w-8 text-success mx-auto" />
          <p className="text-sm font-medium text-surface-100">Shares minted to your wallet</p>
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
            <Link to="/treasury" className={buttonVariants({ size: 'sm' })}>Open portfolio</Link>
            <Link to={`/ai-assistant?q=${encodeURIComponent(`What is locked vs released for ${property.name}?`)}`} className={buttonVariants({ variant: 'outline', size: 'sm' })}>Ask escrow assistant</Link>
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
            <label htmlFor={`buy-amount-${property.id}`} className="sr-only">
              Amount in mUSDC
            </label>
            <input
              id={`buy-amount-${property.id}`}
              type="number"
              inputMode="decimal"
              min={property.minUsdc}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full bg-surface-800 border border-surface-700 text-surface-100 rounded-lg p-2.5 text-sm font-mono outline-none focus:border-privium-500"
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

          {quote.usdc > 0 && (
            <dl className="rounded-lg border border-surface-800 bg-surface-900/60 p-3 text-xs space-y-1.5">
              <QuoteRow label="You deposit" value={`${quote.usdc.toLocaleString()} mUSDC`} />
              <QuoteRow label="Indicative value" value={`≈ KES ${quote.kes.toLocaleString()}`} hint={`at ${KES_PER_USD} KES/USD, display only`} />
              <QuoteRow label="Shares minted" value={`${quote.shares.toLocaleString()} ${property.symbol}`} />
              {quote.ownershipPct !== null && (
                <QuoteRow label="Share of listing" value={`${quote.ownershipPct < 0.01 ? '<0.01' : quote.ownershipPct.toFixed(2)}%`} />
              )}
              <QuoteRow label="Goes to" value={`Escrow ${shortAddress(property.escrow)}`} hint="released per milestone" />
              <QuoteRow label="Platform fee" value="None at deposit" hint="3% is taken from each developer release" />
              <QuoteRow label="Network" value="Gas in AVAX (testnet)" />
              {quoteProblem && <p className="text-danger pt-1">{quoteProblem}</p>}
              {!quoteProblem && quote.overBalance && live && (
                <p className="text-surface-400 pt-1">Wallet balance is lower; the testnet faucet tops up mUSDC first.</p>
              )}
            </dl>
          )}

          {REQUIRE_KYC && kycStatus !== 'verified' && <VerificationStep status={kycStatus} note={verification.data?.note ?? null} />}

          <Button
            type="submit"
            disabled={!live || soldOut || !buy.address || !buy.isFuji || kycBlocked || !!quoteProblem}
            className="w-full bg-privium-500 hover:bg-privium-600 text-white font-semibold"
          >
            {soldOut ? 'Sold out' : 'Sign buy on Fuji'}
          </Button>
          {!live && (
            <p className="text-[10px] text-center text-warning">
              Contracts are not on Fuji yet. Deploy first — this button stays off until then.
            </p>
          )}
        </form>
      )}
    </div>
  );
}

function QuoteRow({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-surface-500">{label}</dt>
      <dd className="text-right text-surface-200">
        {value}
        {hint && <span className="block text-[10px] text-surface-500">{hint}</span>}
      </dd>
    </div>
  );
}

function VerificationStep({ status, note }: { status: string; note: string | null }) {
  const submit = useSubmitVerification();
  const [fullName, setFullName] = useState('');
  const [country, setCountry] = useState('KE');

  if (status === 'pending') {
    return (
      <p className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
        Identity check submitted. You can buy once an operator verifies it.
      </p>
    );
  }

  return (
    <div className="rounded-lg border border-surface-800 bg-surface-900/60 p-3 space-y-2">
      <p className="text-xs text-surface-300">
        {status === 'rejected'
          ? `Verification was not approved${note ? `: ${note}` : ''}. You can resubmit after contacting support.`
          : 'Verify your identity before buying. Deeds are only minted to verified investors.'}
      </p>
      {status === 'none' && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full legal name"
            aria-label="Full legal name"
            autoComplete="name"
            className="flex-1 rounded-lg border border-surface-700 bg-surface-800 p-2 text-xs text-surface-100 outline-none focus:border-privium-500"
          />
          <input
            value={country}
            onChange={(e) => setCountry(e.target.value.slice(0, 2))}
            placeholder="KE"
            aria-label="Country code"
            className="w-16 rounded-lg border border-surface-700 bg-surface-800 p-2 text-xs uppercase text-surface-100 outline-none focus:border-privium-500"
          />
          <Button
            type="button"
            size="sm"
            disabled={fullName.trim().length < 3 || country.length !== 2 || submit.isPending}
            onClick={() => submit.mutate({ fullName, country })}
          >
            Submit
          </Button>
        </div>
      )}
    </div>
  );
}
