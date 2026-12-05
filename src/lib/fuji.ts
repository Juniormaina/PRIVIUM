import { BrowserProvider, JsonRpcProvider, type Eip1193Provider } from 'ethers';

export type InjectedEthereum = Eip1193Provider & {
  isMetaMask?: boolean;
  isCore?: boolean;
  isAvalanche?: boolean;
  providers?: InjectedEthereum[];
  on?: (event: string, cb: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, cb: (...args: unknown[]) => void) => void;
  off?: (event: string, cb: (...args: unknown[]) => void) => void;
  request?: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
};

type Eip6963ProviderInfo = { uuid: string; name: string; icon: string; rdns: string };
type Eip6963Detail = { info: Eip6963ProviderInfo; provider: InjectedEthereum };

export type DetectedWallet = {
  id: string;
  name: string;
  icon?: string;
  rdns?: string;
  kind: 'core' | 'metamask' | 'injected';
  provider: InjectedEthereum;
};

const SELECTED_WALLET_KEY = 'blockacre-wallet-id';
const announcedWallets = new Map<string, Eip6963Detail>();
let selectedProvider: InjectedEthereum | undefined;

function isBrowser() {
  return typeof window !== 'undefined';
}

function ethRequest<T>(ethereum: Eip1193Provider, method: string, params: unknown[] = []): Promise<T> {
  const injected = ethereum as InjectedEthereum;
  if (injected.request) {
    return injected.request({ method, params }) as Promise<T>;
  }
  return (ethereum as { request: (args: { method: string; params?: unknown[] }) => Promise<T> }).request({
    method,
    params,
  });
}

export function normalizeChainId(chainId: string | number | null | undefined): string {
  if (chainId == null) return '';
  const raw = String(chainId).trim().toLowerCase();
  if (raw.startsWith('0x')) return raw;
  const n = parseInt(raw, 10);
  if (!Number.isNaN(n)) return `0x${n.toString(16)}`;
  return raw;
}

export function isFujiChain(chainId: string | number | null | undefined): boolean {
  const hex = normalizeChainId(chainId);
  return hex === FUJI.chainIdHex || hex === String(FUJI.chainId);
}

function isCoreProvider(provider: InjectedEthereum, info?: Eip6963ProviderInfo): boolean {
  if (info?.rdns === 'app.core') return true;
  if (/avalanche|^core$/i.test(info?.name ?? '')) return true;
  if (provider.isCore || provider.isAvalanche) return true;
  if (isBrowser() && window.avalanche && provider === window.avalanche) return true;
  return false;
}

function isMetaMaskProvider(provider: InjectedEthereum, info?: Eip6963ProviderInfo): boolean {
  if (info?.rdns === 'io.metamask') return true;
  return Boolean(provider.isMetaMask && !isCoreProvider(provider, info));
}

function walletKind(provider: InjectedEthereum, info?: Eip6963ProviderInfo): DetectedWallet['kind'] {
  if (isCoreProvider(provider, info)) return 'core';
  if (isMetaMaskProvider(provider, info)) return 'metamask';
  return 'injected';
}

function walletLabel(provider: InjectedEthereum, info?: Eip6963ProviderInfo): string {
  if (info?.name) return info.name;
  const kind = walletKind(provider, info);
  if (kind === 'core') return 'Core';
  if (kind === 'metamask') return 'MetaMask';
  return 'Browser wallet';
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

/** All Core / MetaMask providers discovered via EIP-6963 and injection. */
export function listDetectedWallets(): DetectedWallet[] {
  if (!isBrowser()) return [];

  const seen = new Set<InjectedEthereum>();
  const wallets: DetectedWallet[] = [];

  for (const { info, provider } of announcedWallets.values()) {
    if (seen.has(provider)) continue;
    seen.add(provider);
    wallets.push({
      id: info.uuid,
      name: walletLabel(provider, info),
      icon: info.icon,
      rdns: info.rdns,
      kind: walletKind(provider, info),
      provider,
    });
  }

  const injected: InjectedEthereum[] = [];
  if (window.avalanche) injected.push(window.avalanche as InjectedEthereum);
  const eth = window.ethereum as InjectedEthereum | undefined;
  if (eth) {
    if (Array.isArray(eth.providers) && eth.providers.length > 0) {
      injected.push(...eth.providers);
    } else {
      injected.push(eth);
    }
  }

  for (const provider of injected) {
    if (seen.has(provider)) continue;
    seen.add(provider);
    wallets.push({
      id: `injected-${wallets.length}-${provider.isMetaMask ? 'mm' : provider.isCore ? 'core' : 'other'}`,
      name: walletLabel(provider),
      kind: walletKind(provider),
      provider,
    });
  }

  return wallets.sort((a, b) => {
    const rank = (kind: DetectedWallet['kind']) => (kind === 'core' ? 0 : kind === 'metamask' ? 1 : 2);
    return rank(a.kind) - rank(b.kind) || a.name.localeCompare(b.name);
  });
}

export function getSelectedWalletId(): string | null {
  if (!isBrowser()) return null;
  return sessionStorage.getItem(SELECTED_WALLET_KEY);
}

export function selectWallet(id: string): DetectedWallet | undefined {
  const wallet = listDetectedWallets().find((w) => w.id === id);
  if (!wallet) return undefined;
  selectedProvider = wallet.provider;
  sessionStorage.setItem(SELECTED_WALLET_KEY, id);
  return wallet;
}

export function getWalletMeta(provider?: InjectedEthereum): DetectedWallet | undefined {
  const target = provider ?? findInjectedProvider();
  if (!target) return undefined;
  return listDetectedWallets().find((w) => w.provider === target);
}

export function getWalletLabel(provider?: InjectedEthereum): string {
  return getWalletMeta(provider)?.name ?? 'Wallet';
}

export class WalletPickerRequiredError extends Error {
  wallets: DetectedWallet[];

  constructor(wallets: DetectedWallet[]) {
    super('Choose Core or MetaMask to continue.');
    this.name = 'WalletPickerRequiredError';
    this.wallets = wallets;
  }
}

function resolveProvider(preferredId?: string | null): InjectedEthereum | undefined {
  const wallets = listDetectedWallets();
  if (wallets.length === 0) return undefined;

  const id = preferredId ?? getSelectedWalletId();
  if (id) {
    const picked = wallets.find((w) => w.id === id);
    if (picked) {
      selectedProvider = picked.provider;
      return picked.provider;
    }
  }

  if (wallets.length === 1) {
    selectedProvider = wallets[0].provider;
    sessionStorage.setItem(SELECTED_WALLET_KEY, wallets[0].id);
    return wallets[0].provider;
  }

  return selectedProvider;
}

/** Resolved Core / MetaMask provider. Prefers EIP-6963 and saved selection. */
export function findInjectedProvider(): InjectedEthereum | undefined {
  return selectedProvider ?? resolveProvider();
}

export function requireWalletSelection(): InjectedEthereum {
  const wallets = listDetectedWallets();
  if (wallets.length === 0) {
    throw new Error('No wallet found. Install Avalanche Core or MetaMask.');
  }
  const provider = resolveProvider();
  if (provider) return provider;
  throw new WalletPickerRequiredError(wallets);
}

export function getInjectedProvider(): InjectedEthereum {
  try {
    return requireWalletSelection();
  } catch (err) {
    if (err instanceof WalletPickerRequiredError) throw err;
    throw new Error('No wallet found. Install Avalanche Core or MetaMask and add Fuji.');
  }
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
  // VITE_FUJI_RPC_URL: optional read-only override, e.g. a local `npm run chain` node (chain 43113).
  return new JsonRpcProvider(import.meta.env.VITE_FUJI_RPC_URL || FUJI.rpcUrl, FUJI.chainId);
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

/** Core keeps a testnet/mainnet mode toggle — switching to Fuji C-Chain aligns it. */
async function ensureCoreTestnetMode(ethereum: InjectedEthereum): Promise<void> {
  const core = (window.avalanche as InjectedEthereum | undefined) ?? (isCoreProvider(ethereum) ? ethereum : undefined);
  if (!core?.request) return;

  try {
    const chain = (await ethRequest<{ chainId?: string | number; isTestnet?: boolean }>(
      core,
      'wallet_getEthereumChain',
      [],
    )) as { chainId?: string | number; isTestnet?: boolean } | undefined;

    if (chain?.isTestnet && isFujiChain(chain.chainId)) return;
  } catch {
    /* wallet_getEthereumChain is Core-only */
  }

  try {
    await ethRequest(core, 'wallet_switchEthereumChain', [{ chainId: FUJI.chainIdHex }]);
  } catch {
    /* generic switch path handles add/switch below */
  }
}

async function requestFujiSwitch(ethereum: InjectedEthereum): Promise<void> {
  try {
    await ethRequest(ethereum, 'wallet_switchEthereumChain', [{ chainId: FUJI.chainIdHex }]);
    return;
  } catch (switchErr) {
    const code = (switchErr as { code?: number }).code;
    if (code === 4001) {
      throw new Error('Network switch was rejected in your wallet.');
    }
  }

  try {
    await ethRequest(ethereum, 'wallet_addEthereumChain', [FUJI_WALLET_PARAMS]);
  } catch (addErr) {
    const code = (addErr as { code?: number }).code;
    if (code === 4001) {
      throw new Error('Adding Avalanche Fuji was rejected in your wallet.');
    }
    throw new Error(
      `Switch to ${FUJI.name} (chain ${FUJI.chainId}). In Core, enable Testnet mode, then pick Fuji C-Chain.`,
    );
  }

  const afterAdd = normalizeChainId(String(await ethRequest(ethereum, 'eth_chainId')));
  if (afterAdd !== FUJI.chainIdHex) {
    await ethRequest(ethereum, 'wallet_switchEthereumChain', [{ chainId: FUJI.chainIdHex }]);
  }
}

/** Switch or add Fuji. Throws if the user rejects or the wallet cannot add the chain. */
export async function ensureFujiNetwork(ethereum: Eip1193Provider = getInjectedProvider()): Promise<BrowserProvider> {
  const injected = ethereum as InjectedEthereum;
  const chainId = normalizeChainId(String(await ethRequest(injected, 'eth_chainId')));
  if (chainId === FUJI.chainIdHex) return new BrowserProvider(injected);

  await ensureCoreTestnetMode(injected);
  await requestFujiSwitch(injected);

  const after = normalizeChainId(String(await ethRequest(injected, 'eth_chainId')));
  if (after !== FUJI.chainIdHex) {
    throw new Error(
      `Wallet is still not on Fuji (${after || 'unknown'}). In Core: turn on Testnet mode and select Avalanche Fuji C-Chain.`,
    );
  }
  return new BrowserProvider(injected);
}

export const WALLET_CONNECTED_EVENT = 'blockacre:wallet-connected';

export async function connectFujiWallet(options?: {
  provider?: InjectedEthereum;
}): Promise<{ provider: BrowserProvider; address: string; chainId: string }> {
  const injected = options?.provider ?? getInjectedProvider();

  const accounts = (await ethRequest<string[]>(injected, 'eth_requestAccounts')) ?? [];
  if (!accounts[0]) throw new Error('Wallet connection was rejected.');

  const provider = await ensureFujiNetwork(injected);
  const chainId = normalizeChainId(String(await ethRequest(injected, 'eth_chainId')));

  window.dispatchEvent(
    new CustomEvent(WALLET_CONNECTED_EVENT, { detail: { address: accounts[0], chainId } }),
  );
  return { provider, address: accounts[0], chainId };
}

export function shortAddress(address: string) {
  if (!address || address.length < 10) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}
