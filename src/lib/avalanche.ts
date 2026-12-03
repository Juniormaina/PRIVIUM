const FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL || 'https://mfxkgqrwwyvpdjvdtuwj.supabase.co'}/functions/v1/avalanche`;

export interface AvalancheStatus {
  success: boolean;
  chainId: number;
  chainName: string;
  rpcUrl: string;
  deployer: string;
  deployerBalance: string;
}

export interface MintDeedResult {
  success: boolean;
  deedAddress: string;
  to: string;
  amount: string;
  txHash: string;
}

export interface TokenBalanceResult {
  success: boolean;
  wallet: string;
  token?: string;
  balance: string;
  symbol: string;
  name?: string;
  decimals: number;
}

export async function avalancheAction<T>(
  action: string,
  accessToken: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const response = await fetch(FUNCTION_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ action, ...args }),
  });

  let data: { error?: string } & T;
  try {
    data = await response.json();
  } catch {
    throw new Error(`Avalanche ${action} returned a non-JSON response (${response.status}).`);
  }

  if (!response.ok || data.error) {
    throw new Error(data.error || `Avalanche ${action} failed (${response.status}).`);
  }
  return data;
}

export function getFujiStatus(accessToken: string) {
  return avalancheAction<AvalancheStatus>('get-status', accessToken);
}

/** Must match mintAuthMessage() in supabase/functions/avalanche/index.ts. */
export function mintAuthMessage(userId: string, wallet: string, deed: string, issuedAt: string) {
  return `BlockAcre mint authorization\nUser: ${userId}\nWallet: ${wallet}\nDeed: ${deed}\nIssued: ${issuedAt}`;
}

/**
 * Edge mints only after verifying `depositTxHash` put >= `amount` USDC from `to` into this deed's escrow,
 * and that `to` signed `walletMessage` for the signed-in user.
 */
export function mintDeed(
  accessToken: string,
  args: { deedAddress: string; to: string; amount: string; depositTxHash: string; walletMessage: string; walletSignature: string },
) {
  return avalancheAction<MintDeedResult>('mint-deed', accessToken, args);
}

export function mintUsdc(accessToken: string, tokenAddress: string, to: string, amount: string) {
  return avalancheAction<MintDeedResult>('mint-usdc', accessToken, { tokenAddress, to, amount });
}

export function getTokenBalance(accessToken: string, tokenAddress: string, walletAddress: string) {
  return avalancheAction<TokenBalanceResult>('get-balance', accessToken, {
    tokenAddress,
    walletAddress,
  });
}
