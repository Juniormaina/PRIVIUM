import { Dialog } from './ui/dialog';
import type { DetectedWallet } from '../lib/fuji';
import { FUJI } from '../lib/fuji';

export function WalletPickerDialog({
  open,
  wallets,
  onSelect,
  onClose,
}: {
  open: boolean;
  wallets: DetectedWallet[];
  onSelect: (walletId: string) => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Choose your wallet"
      description={`BlockAcre settles on ${FUJI.name} (chain ${FUJI.chainId}). We will ask your wallet to switch to Fuji after you connect.`}
      className="max-w-md"
    >
      <div className="space-y-2">
        {wallets.map((wallet) => (
          <button
            key={wallet.id}
            type="button"
            onClick={() => onSelect(wallet.id)}
            className="flex w-full items-center gap-3 rounded-xl border border-surface-800 bg-surface-900/60 px-4 py-3 text-left transition-colors hover:border-privium-500/40 hover:bg-surface-900"
          >
            {wallet.icon ? (
              <img src={wallet.icon} alt="" className="h-8 w-8 rounded-lg" />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-800 text-xs font-semibold text-surface-300">
                {wallet.name.slice(0, 1)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">{wallet.name}</p>
              <p className="text-xs text-surface-500">
                {wallet.kind === 'core'
                  ? 'Recommended for Avalanche Fuji'
                  : wallet.kind === 'metamask'
                    ? 'MetaMask on Fuji C-Chain'
                    : 'Browser wallet'}
              </p>
            </div>
            {wallet.kind === 'core' && (
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                Core
              </span>
            )}
          </button>
        ))}
      </div>
      <p className="mt-4 text-[11px] text-surface-500">
        Only one extension handles each click. If both are installed, pick the wallet you want BlockAcre to use.
      </p>
    </Dialog>
  );
}
