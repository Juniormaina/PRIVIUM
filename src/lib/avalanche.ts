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

async function avalancheAction<T>(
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

export function mintDeed(accessToken: string, deedAddress: string, to: string, amount: string) {
  return avalancheAction<MintDeedResult>('mint-deed', accessToken, { deedAddress, to, amount });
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
