import { BrowserProvider, JsonRpcProvider, type Eip1193Provider } from 'ethers';

const envChainId = import.meta.env.VITE_AVALANCHE_CHAIN_ID ? Number(import.meta.env.VITE_AVALANCHE_CHAIN_ID) : 43113;

export const FUJI = {
  name: import.meta.env.VITE_AVALANCHE_CHAIN_NAME || 'Avalanche Fuji C-Chain',
  chainId: envChainId,
  chainIdHex: `0x${envChainId.toString(16)}`,
  rpcUrl: import.meta.env.VITE_AVALANCHE_RPC_URL || 'https://api.avax-test.network/ext/bc/C/rpc',
  explorerUrl: import.meta.env.VITE_AVALANCHE_EXPLORER_URL || 'https://testnet.snowtrace.io',
  faucetUrl: 'https://core.app/tools/faucet/',
  nativeCurrency: { name: 'AVAX', symbol: 'AVAX', decimals: 18 },
} as const;

export const FUJI_WALLET_PARAMS = {
  chainId: FUJI.chainIdHex,
  chainName: FUJI.name,
  nativeCurrency: FUJI.nativeCurrency,
  rpcUrls: [FUJI.rpcUrl],
  blockExplorerUrls: [FUJI.explorerUrl],
};

export function txExplorerUrl(hash: string) {
  return `${FUJI.explorerUrl}/tx/${hash}`;
}

export function addressExplorerUrl(address: string) {
  return `${FUJI.explorerUrl}/address/${address}`;
}

export function getFujiRpcProvider() {
  return new JsonRpcProvider(FUJI.rpcUrl, FUJI.chainId);
}

export function isFakeTxHash(hash?: string | null): boolean {
  if (!hash) return true;
  const h = hash.trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(h)) return true;
  const body = h.slice(2).toLowerCase();
  return /^(.)\1{63}$/.test(body);
}

export async function contractHasCode(address?: string | null): Promise<boolean> {
  if (!address || /^0x0{40}$/i.test(address)) return false;
  try {
    const code = await getFujiRpcProvider().getCode(address);
    return Boolean(code && code !== '0x');
  } catch {
    return false;
  }
}

function getEthereum(): Eip1193Provider {
  if (!window.ethereum) {
    throw new Error('No wallet found. Install Avalanche Core or MetaMask and add Fuji.');
  }
  return window.ethereum;
}

/** Switch or add Fuji. Throws if the user rejects or the wallet cannot add the chain. */
export async function ensureFujiNetwork(ethereum: Eip1193Provider = getEthereum()): Promise<BrowserProvider> {
  const provider = new BrowserProvider(ethereum);
  const chainId = String(await provider.send('eth_chainId', [])).toLowerCase();
  if (chainId === FUJI.chainIdHex) return provider;

  try {
    await provider.send('wallet_switchEthereumChain', [{ chainId: FUJI.chainIdHex }]);
  } catch (err) {
    const code = (err as { code?: number }).code;
    if (code === 4902 || code === -32603) {
      await provider.send('wallet_addEthereumChain', [FUJI_WALLET_PARAMS]);
    } else {
      throw new Error(`Switch your wallet to ${FUJI.name} (chain ID ${FUJI.chainId}).`);
    }
  }

  const after = String(await provider.send('eth_chainId', [])).toLowerCase();
  if (after !== FUJI.chainIdHex) {
    throw new Error(`Wallet is not on Fuji. Expected ${FUJI.chainIdHex}, got ${after}.`);
  }
  return new BrowserProvider(ethereum);
}

export async function connectFujiWallet(): Promise<{ provider: BrowserProvider; address: string }> {
  const provider = await ensureFujiNetwork();
  const accounts: string[] = await provider.send('eth_requestAccounts', []);
  if (!accounts?.[0]) throw new Error('Wallet connection was rejected.');
  return { provider, address: accounts[0] };
}

export function shortAddress(address: string) {
  if (!address || address.length < 10) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}
