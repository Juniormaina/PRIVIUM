import { KES_PER_USD, REQUIRE_KYC } from '../lib/quote';
import { supabase } from '../lib/supabase';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../providers/auth-provider';
import { useWallet } from '../providers/wallet-provider';
import { mintAuthMessage, mintDeed, mintUsdc } from '../lib/avalanche';
import { approveToken, depositToEscrow } from '../lib/wallet-tx';
import { recordDeedPurchase } from '../lib/holdings';
import { isFakeTxHash, FUJI } from '../lib/fuji';
import { isSoldOut, type Property } from '../lib/properties';
import addresses from '../lib/addresses.json';

export type BuyStep = 'idle' | 'working' | 'success' | 'error';

export interface BuyHashes {
  approve?: string;
  deposit?: string;
  mint?: string;
  faucet?: string;
}

export function useBuy(live: boolean, usdcBalance: string, minted: number | null) {
  const { session, user } = useAuth();
  const { address, isFuji, connect, getSigner } = useWallet();
  const [step, setStep] = useState<BuyStep>('idle');
  const [phase, setPhase] = useState('');
  const [error, setError] = useState('');
  const [hashes, setHashes] = useState<BuyHashes>({});

  const reset = useCallback(() => {
    setStep('idle');
    setPhase('');
    setError('');
    setHashes({});
  }, []);

  const execute = useCallback(
    async (property: Property, amount: number) => {
      if (!address) {
        await connect();
        return false;
      }
      if (!isFuji) {
        toast.error(`Switch your wallet to ${FUJI.name}.`);
        return false;
      }
      if (Number.isNaN(amount) || amount < property.minUsdc) {
        toast.error(`Minimum buy is ${property.minUsdc} USDC.`);
        return false;
      }
      if (isSoldOut(property, minted)) {
        toast.error('This listing is sold out.');
        return false;
      }
      if (!session?.access_token) {
        toast.error('Sign in is required to mint deeds.');
        return false;
      }
      if (!live) {
        toast.error('Fuji contracts are not live. Deploy first.');
        return false;
      }

      const amountStr = amount.toFixed(2);
      const escrowAddress = property.escrow;
      setError('');
      setStep('working');
      setHashes({});

      try {
        const userId = user?.id || session.user.id;
        if (REQUIRE_KYC) {
          const { data: kyc } = await supabase
            .from('investor_verifications')
            .select('status')
            .eq('user_id', userId)
            .maybeSingle();
          if (kyc?.status !== 'verified') throw new Error('Verify your identity before buying.');
        }

        // Bind this wallet to your account first, so nothing is deposited if you decline.
        setPhase('Authorize this wallet for your account — sign in your wallet');
        const walletMessage = mintAuthMessage(userId, address, property.address, new Date().toISOString());
        const walletSignature = await (await getSigner()).signMessage(walletMessage);

        const usdcBal = parseFloat(usdcBalance || '0');
        if (usdcBal < amount) {
          setPhase('Minting testnet mUSDC to your wallet…');
          const faucet = await mintUsdc(session.access_token, addresses.MockUSDC, address, amountStr);
          if (isFakeTxHash(faucet.txHash)) throw new Error('Faucet mint did not return a Fuji hash.');
          setHashes((h) => ({ ...h, faucet: faucet.txHash }));
        }

        setPhase('Approve mUSDC — confirm in your wallet');
        const approveHash = await approveToken(addresses.MockUSDC, escrowAddress, amountStr, 6);
        setHashes((h) => ({ ...h, approve: approveHash }));

        setPhase('Deposit to escrow — confirm in your wallet');
        const depositHash = await depositToEscrow(escrowAddress, amountStr);
        setHashes((h) => ({ ...h, deposit: depositHash }));

        setPhase('Minting deed shares to your wallet…');
        const mint = await mintDeed(session.access_token, {
          deedAddress: property.address,
          to: address,
          amount: amountStr,
          depositTxHash: depositHash,
          walletMessage,
          walletSignature,
        });
        if (isFakeTxHash(mint.txHash)) throw new Error('Mint did not return a Fuji hash.');
        setHashes((h) => ({ ...h, mint: mint.txHash }));

        await recordDeedPurchase({
          user_id: user?.id || session.user.id,
          property_id: property.id,
          symbol: property.symbol,
          deed_address: property.address,
          wallet_address: address,
          kes_amount: Math.round(amount * KES_PER_USD),
          shares: amountStr,
          tx_hash: mint.txHash,
        });

        setStep('success');
        toast.success('Buy settled on Fuji');
        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Buy failed.';
        setError(message);
        setStep('error');
        toast.error(message);
        return false;
      }
    },
    [address, connect, getSigner, isFuji, live, minted, session, usdcBalance, user?.id],
  );

  return { execute, step, phase, error, hashes, reset, address, isFuji };
}
