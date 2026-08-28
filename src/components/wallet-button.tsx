import { Wallet, Loader2, Unplug } from 'lucide-react';
import { Button } from './ui/button';
import { useWallet } from '../providers/wallet-provider';
import { FUJI, shortAddress } from '../lib/fuji';

export function WalletButton({ compact = false }: { compact?: boolean }) {
  const { address, isFuji, connecting, avaxBalance, connect, disconnect } = useWallet();

  if (!address) {
    return (
      <Button onClick={() => void connect()} size="sm" disabled={connecting}>
        {connecting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wallet className="mr-2 h-4 w-4" />}
        Connect wallet
      </Button>
    );
  }

  if (!isFuji) {
    return (
      <Button onClick={() => void connect()} size="sm" variant="outline" disabled={connecting} className="border-amber-500/40 text-amber-300">
        {connecting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wallet className="mr-2 h-4 w-4" />}
        Switch to Fuji
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-2 rounded-xl bg-surface-900 border border-privium-500/30 px-3 py-1.5 text-sm text-surface-200">
        <div className={`h-2 w-2 rounded-full ${isFuji ? 'bg-success' : 'bg-warning'}`} />
        <span className="font-mono text-xs">{shortAddress(address)}</span>
        {!compact && (
          <span className="font-semibold text-privium-400">{avaxBalance} AVAX</span>
        )}
        {!isFuji && (
          <span className="text-[10px] text-amber-400">not Fuji</span>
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
