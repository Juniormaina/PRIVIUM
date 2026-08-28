import { useState } from 'react';
import { Loader2, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from './ui/button';
import { useAuth } from '../providers/auth-provider';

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
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      const result = await signInWithWallet();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success('Signed in with wallet');
      onSignedIn?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Wallet sign-in failed');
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
          Waiting for signature...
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
