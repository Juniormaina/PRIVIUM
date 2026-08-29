import { BrowserProvider, JsonRpcProvider, type Eip1193Provider } from 'ethers';

export type InjectedEthereum = Eip1193Provider & {
  isMetaMask?: boolean;
  isCore?: boolean;
  providers?: InjectedEthereum[];
  on?: (event: string, cb: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, cb: (...args: unknown[]) => void) => void;
  off?: (event: string, cb: (...args: unknown[]) => void) => void;
};

type Eip6963ProviderInfo = { uuid: string; name: string; icon: string; rdns: string };
type Eip6963Detail = { info: Eip6963ProviderInfo; provider: InjectedEthereum };

const announcedWallets = new Map<string, Eip6963Detail>();
let selectedProvider: InjectedEthereum | undefined;

function isBrowser() {
  return typeof window !== 'undefined';
}

function preferInjected(candidates: InjectedEthereum[]): InjectedEthereum | undefined {
  return (
    candidates.find((p) => p.isCore) ??
    candidates.find((p) => p.isMetaMask) ??
    candidates[0]
  );
}

function preferAnnounced(list: Eip6963Detail[]): InjectedEthereum | undefined {
  const core = list.find(
    (w) => /avalanche|core\.app|io\.core/i.test(w.info.rdns) || /core/i.test(w.info.name),
  );
  if (core) return core.provider;
  const metamask = list.find((w) => w.info.rdns === 'io.metamask' || w.provider.isMetaMask);
  if (metamask) return metamask.provider;
  return list[0]?.provider;
}

function collectInjected(): InjectedEthereum | undefined {
  const announced = preferAnnounced([...announcedWallets.values()]);
  if (announced) return announced;

  const eth = window.ethereum as InjectedEthereum | undefined;
  if (!eth) return undefined;
  if (Array.isArray(eth.providers) && eth.providers.length > 0) {
    return preferInjected(eth.providers);
  }
  return eth;
}

if (isBrowser()) {
  window.addEventListener('eip6963:announceProvider', ((event: Event) => {
    const detail = (event as CustomEvent<Eip6963Detail>).detail;
    if (detail?.info?.uuid && detail.provider) {
      announcedWallets.set(detail.info.uuid, detail);
    }
  }) as EventListener);
  window.dispatchEvent(new Event('eip6963:requestProvider'));
}

/** Resolved Core / MetaMask provider. Prefers EIP-6963 over the shared window.ethereum proxy. */
export function findInjectedProvider(): InjectedEthereum | undefined {
  return selectedProvider ?? collectInjected();
}

export function getInjectedProvider(): InjectedEthereum {
  if (!selectedProvider) {
    selectedProvider = collectInjected();
  }
  if (!selectedProvider) {
    throw new Error('No wallet found. Install Avalanche Core or MetaMask and add Fuji.');
  }
  return selectedProvider;
}

export function subscribeInjected(
  eth: InjectedEthereum,
  event: string,
  handler: (...args: unknown[]) => void,
) {
  eth.on?.(event, handler);
  return () => {
    eth.removeListener?.(event, handler);
    eth.off?.(event, handler);
  };
}

/** Canonical Fuji C-Chain config. Keep in sync with `shared/fuji.json`. */
export const FUJI = {
  name: 'Avalanche Fuji C-Chain',
  chainId: 43113,
  chainIdHex: '0xa869',
  rpcUrl: 'https://api.avax-test.network/ext/bc/C/rpc',
  explorerUrl: 'https://testnet.snowtrace.io',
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

/** Switch or add Fuji. Throws if the user rejects or the wallet cannot add the chain. */
export async function ensureFujiNetwork(ethereum: Eip1193Provider = getInjectedProvider()): Promise<BrowserProvider> {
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

export const WALLET_CONNECTED_EVENT = 'blockacre:wallet-connected';

export async function connectFujiWallet(): Promise<{ provider: BrowserProvider; address: string }> {
  const provider = await ensureFujiNetwork();
  const accounts: string[] = await provider.send('eth_requestAccounts', []);
  if (!accounts?.[0]) throw new Error('Wallet connection was rejected.');
  const chainId = String(await provider.send('eth_chainId', [])).toLowerCase();
  window.dispatchEvent(
    new CustomEvent(WALLET_CONNECTED_EVENT, { detail: { address: accounts[0], chainId } }),
  );
  return { provider, address: accounts[0] };
}

export function shortAddress(address: string) {
  if (!address || address.length < 10) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}
