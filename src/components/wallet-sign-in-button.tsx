import { useState } from 'react';
import { Loader2, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from './ui/button';
import { useAuth } from '../providers/auth-provider';
import { useWallet } from '../providers/wallet-provider';
import { findInjectedProvider } from '../lib/fuji';

export function WalletSignInButton({
  label = 'Sign in with wallet',
  className,
  size = 'default',
  variant = 'outline',
  onSignedIn,
}: {
  label?: string;
  className?: string;
  size?: 'sm' | 'default';
  variant?: 'outline' | 'default';
  onSignedIn?: () => void;
}) {
  const { signInWithWallet } = useAuth();
  const { connect } = useWallet();
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      const address = await connect();
      const provider = findInjectedProvider();
      if (!provider) {
        toast.error('Wallet provider not found after connect.');
        return;
      }

      const result = await signInWithWallet({ provider, address });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(
        result.offline
          ? 'Signed in with wallet (local mode — Supabase offline)'
          : 'Signed in with wallet',
      );
      onSignedIn?.();
    } catch {
      /* connect() already toasts */
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className ?? 'w-full'}
      onClick={() => void handleClick()}
      disabled={loading}
    >
      {loading ? (
        <span className="flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          Waiting for wallet...
        </span>
      ) : (
        <span className="flex items-center justify-center gap-2">
          <Wallet className="h-4 w-4" />
          {label}
        </span>
      )}
    </Button>
  );
}
