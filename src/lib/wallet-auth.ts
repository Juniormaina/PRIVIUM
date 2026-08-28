import type { BrowserProvider } from 'ethers';
import type { Session, User } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from './supabase';
import { connectFujiWallet, FUJI, shortAddress } from './fuji';

const WALLET_AUTH_URL = `${import.meta.env.VITE_SUPABASE_URL || SUPABASE_URL}/functions/v1/wallet-auth`;
const SIWE_STATEMENT = 'Sign in to BlockAcre on Avalanche Fuji. This does not spend funds.';

export function walletUserEmail(address: string) {
  return `${address.toLowerCase()}@wallet.blockacre.app`;
}

type Web3AuthClient = {
  signInWithWeb3?: (opts: {
    chain: 'ethereum';
    statement: string;
    wallet?: unknown;
  }) => Promise<{
    data: { session: Session | null; user: User | null };
    error: { message: string } | null;
  }>;
};

function isWeb3Unavailable(message: string) {
  return /web3|ethereum provider|not enabled|not supported|is not a function/i.test(message);
}

async function upsertWalletProfile(user: User, address: string) {
  const email = user.email || walletUserEmail(address);
  await supabase.from('profiles').upsert({
    id: user.id,
    email,
    full_name: (user.user_metadata?.full_name as string | undefined) || shortAddress(address),
  });
}

async function signInWithNativeWeb3(address: string): Promise<{ error?: string; handled: boolean }> {
  const auth = supabase.auth as typeof supabase.auth & Web3AuthClient;
  if (typeof auth.signInWithWeb3 !== 'function') {
    return { handled: false };
  }

  const { data, error } = await auth.signInWithWeb3({
    chain: 'ethereum',
    statement: SIWE_STATEMENT,
    wallet: window.ethereum,
  });

  if (error) {
    if (isWeb3Unavailable(error.message)) return { handled: false };
    return { handled: true, error: error.message };
  }
  if (!data.session?.user) {
    return { handled: true, error: 'Wallet sign-in did not return a session.' };
  }

  await upsertWalletProfile(data.session.user, address);
  return { handled: true };
}

async function signInWithWalletEdge(address: string, provider: BrowserProvider): Promise<{ error?: string }> {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    apikey: SUPABASE_ANON_KEY,
  };

  const challengeRes = await fetch(WALLET_AUTH_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({ action: 'challenge', address, chainId: FUJI.chainId }),
  });
  const challenge = await challengeRes.json().catch(() => ({}));
  if (!challengeRes.ok || !challenge?.message) {
    return {
      error:
        challenge?.error ||
        'Wallet sign-in is not deployed yet. Enable Web3 in Supabase or deploy the wallet-auth function.',
    };
  }

  const signer = await provider.getSigner();
  const signature = await signer.signMessage(challenge.message);

  const verifyRes = await fetch(WALLET_AUTH_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      action: 'verify',
      address,
      message: challenge.message,
      signature,
      ticket: challenge.ticket,
    }),
  });
  const verified = await verifyRes.json().catch(() => ({}));
  if (!verifyRes.ok || !verified?.token_hash) {
    return { error: verified?.error || 'Wallet signature could not be verified.' };
  }

  const otpType =
    verified.type === 'email' || verified.type === 'signup' || verified.type === 'magiclink'
      ? verified.type
      : 'magiclink';
  const { data, error } = await supabase.auth.verifyOtp({
    token_hash: verified.token_hash,
    type: otpType,
  });
  if (error || !data.user) {
    return { error: error?.message || 'Could not open a session from the wallet signature.' };
  }

  await upsertWalletProfile(data.user, address);
  return {};
}

/** Connect Core/MetaMask on Fuji, sign a message, and create a Supabase session. */
export async function authenticateWithWallet(): Promise<{ error?: string }> {
  const { provider, address } = await connectFujiWallet();

  const native = await signInWithNativeWeb3(address);
  if (native.handled) return native.error ? { error: native.error } : {};

  return signInWithWalletEdge(address, provider);
}
