import type { BrowserProvider } from 'ethers';
import type { Session, User } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from './supabase';
import { connectFujiWallet, FUJI, ensureFujiNetwork, getInjectedProvider, shortAddress } from './fuji';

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

function isBackendUnavailable(message: string) {
  return /failed to fetch|networkerror|name not resolved|nxdomain|load failed|network request failed|err_name_not_resolved|could not resolve|fetch/i.test(
    message,
  );
}

function isWeb3Unavailable(message: string) {
  return /web3|ethereum provider|not enabled|not supported|is not a function/i.test(message);
}

async function upsertWalletProfile(user: User, address: string) {
  try {
    const email = user.email || walletUserEmail(address);
    await supabase.from('profiles').upsert({
      id: user.id,
      email,
      full_name: (user.user_metadata?.full_name as string | undefined) || shortAddress(address),
    });
  } catch {
    /* Supabase offline — profile sync skipped */
  }
}

async function signInWithNativeWeb3(address: string): Promise<{ error?: string; handled: boolean; session?: Session; user?: User }> {
  const auth = supabase.auth as typeof supabase.auth & Web3AuthClient;
  if (typeof auth.signInWithWeb3 !== 'function') {
    return { handled: false };
  }

  try {
    const { data, error } = await auth.signInWithWeb3({
      chain: 'ethereum',
      statement: SIWE_STATEMENT,
      wallet: getInjectedProvider(),
    });

    if (error) {
      if (isWeb3Unavailable(error.message) || isBackendUnavailable(error.message)) {
        return { handled: false };
      }
      return { handled: true, error: error.message };
    }
    if (!data.session?.user) {
      return { handled: true, error: 'Wallet sign-in did not return a session.' };
    }

    await upsertWalletProfile(data.session.user, address);
    return { handled: true, session: data.session, user: data.session.user };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (isBackendUnavailable(message) || isWeb3Unavailable(message)) {
      return { handled: false };
    }
    return { handled: true, error: message };
  }
}

async function signInWithWalletEdge(address: string, provider: BrowserProvider): Promise<{ error?: string; session?: Session; user?: User }> {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    apikey: SUPABASE_ANON_KEY,
  };

  let challengeRes: Response;
  try {
    challengeRes = await fetch(WALLET_AUTH_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify({ action: 'challenge', address, chainId: FUJI.chainId }),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch';
    return { error: message };
  }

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

  let verifyRes: Response;
  try {
    verifyRes = await fetch(WALLET_AUTH_URL, {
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
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch';
    return { error: message };
  }

  const verified = await verifyRes.json().catch(() => ({}));
  if (!verifyRes.ok || !verified?.token_hash) {
    return { error: verified?.error || 'Wallet signature could not be verified.' };
  }

  const otpType =
    verified.type === 'email' || verified.type === 'signup' || verified.type === 'magiclink'
      ? verified.type
      : 'magiclink';

  try {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: verified.token_hash,
      type: otpType,
    });
    if (error || !data.user) {
      return { error: error?.message || 'Could not open a session from the wallet signature.' };
    }

    await upsertWalletProfile(data.user, address);
    return { session: data.session ?? undefined, user: data.user };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch';
    return { error: message };
  }
}

async function signInWithLocalWalletFallback(
  address: string,
  provider: BrowserProvider,
): Promise<{ session: Session; user: User; offline: true }> {
  const signer = await provider.getSigner();
  const message = `${SIWE_STATEMENT}\n\nWallet: ${address}\nChain ID: ${FUJI.chainId}`;
  await signer.signMessage(message);

  const mockUser: User = {
    id: 'wallet-' + address.toLowerCase(),
    email: walletUserEmail(address),
    aud: 'authenticated',
    role: 'authenticated',
    email_confirmed_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    app_metadata: {},
    user_metadata: { full_name: shortAddress(address), wallet_address: address.toLowerCase() },
  };
  const mockSession: Session = {
    access_token: 'mock-wallet-access-token',
    token_type: 'bearer',
    expires_in: 3600,
    refresh_token: 'mock-wallet-refresh-token',
    user: mockUser,
  };

  localStorage.setItem('blockacre_mock_session', JSON.stringify(mockSession));
  return { session: mockSession, user: mockUser, offline: true };
}

/** Connect Core/MetaMask on Fuji, sign a message, and create a Supabase session. */
export async function authenticateWithWallet(options?: {
  provider?: import('./fuji').InjectedEthereum;
  address?: string;
}): Promise<{ error?: string; session?: Session; user?: User; offline?: boolean }> {
  let provider: BrowserProvider;
  let address: string;

  if (options?.provider && options?.address) {
    provider = await ensureFujiNetwork(options.provider);
    address = options.address;
  } else {
    const connected = await connectFujiWallet(
      options?.provider ? { provider: options.provider } : undefined,
    );
    provider = connected.provider;
    address = connected.address;
  }

  const native = await signInWithNativeWeb3(address);
  if (native.handled) {
    return native.error ? { error: native.error } : { session: native.session, user: native.user };
  }

  try {
    const edge = await signInWithWalletEdge(address, provider);
    if (!edge.error) return edge;

    if (!isBackendUnavailable(edge.error) && !edge.error.includes('not deployed')) {
      return { error: edge.error };
    }

    console.warn('Supabase wallet auth unreachable. Using local Fuji wallet session.');
  } catch (err) {
    console.warn('Wallet auth edge function failed. Using local Fuji wallet session.', err);
  }

  try {
    const local = await signInWithLocalWalletFallback(address, provider);
    return { session: local.session, user: local.user, offline: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Wallet signature was rejected.';
    return { error: message };
  }
}
