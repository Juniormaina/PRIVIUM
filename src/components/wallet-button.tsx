import { Wallet, Loader2, Unplug } from 'lucide-react';
import { Button } from './ui/button';
import { useWallet } from '../providers/wallet-provider';
import { FUJI } from '../lib/fuji';

export function WalletButton({ compact = false }: { compact?: boolean }) {
  const { address, isFuji, connecting, avaxBalance, walletLabel, connect, switchToFuji, disconnect } = useWallet();

  if (!address) {
    return (
      <Button onClick={() => void connect()} size="sm" disabled={connecting} className="shrink-0 px-2.5 sm:px-3">
        {connecting ? (
          <Loader2 className="h-4 w-4 animate-spin sm:mr-2" aria-hidden="true" />
        ) : (
          <Wallet className="h-4 w-4 sm:mr-2" aria-hidden="true" />
        )}
        <span className="sr-only sm:not-sr-only">Connect wallet</span>
      </Button>
    );
  }

  if (!isFuji) {
    return (
      <Button
        onClick={() => void switchToFuji()}
        size="sm"
        variant="outline"
        disabled={connecting}
        className="border-warning/40 text-warning"
      >
        {connecting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wallet className="mr-2 h-4 w-4" />}
        Switch to Fuji
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <div className="flex min-w-0 items-center gap-2 rounded-xl bg-surface-900 border border-privium-500/30 px-2.5 py-1.5 text-sm text-surface-200 sm:px-3">
        <div className="h-2 w-2 shrink-0 rounded-full bg-success" aria-hidden="true" />
        <span className="hidden text-[10px] uppercase tracking-wide text-surface-500 sm:inline">{walletLabel}</span>
        <span className="font-mono text-xs">{address.slice(0, 6)}...{address.slice(-4)}</span>
        {!compact && (
          <span className="hidden font-semibold text-privium-400 md:inline">{avaxBalance} AVAX</span>
        )}
      </div>
      <Button variant="ghost" size="icon" onClick={() => void disconnect()} title="Disconnect" aria-label="Disconnect wallet">
        <Unplug className="h-4 w-4" />
      </Button>
    </div>
  );
}

export function FujiHint() {
  return (
    <p className="text-[10px] text-surface-500">
      Network: {FUJI.name} · chain {FUJI.chainId}
    </p>
  );
}
