import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { formatUnits, type JsonRpcSigner } from 'ethers';
import { toast } from 'sonner';
import { WalletPickerDialog } from '../components/wallet-picker';
import {
  FUJI,
  connectFujiWallet,
  ensureFujiNetwork,
  findInjectedProvider,
  getFujiRpcProvider,
  getSelectedWalletId,
  getWalletLabel,
  listDetectedWallets,
  normalizeChainId,
  selectWallet,
  shortAddress,
  subscribeInjected,
  WALLET_CONNECTED_EVENT,
  type DetectedWallet,
  type InjectedEthereum,
} from '../lib/fuji';

interface WalletContextValue {
  address: string | null;
  chainId: string | null;
  isFuji: boolean;
  connecting: boolean;
  avaxBalance: string;
  walletLabel: string;
  connect: () => Promise<string>;
  switchToFuji: () => Promise<void>;
  disconnect: () => Promise<void>;
  getSigner: () => Promise<JsonRpcSigner>;
  refreshBalance: (wallet?: string) => Promise<void>;
}

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [chainId, setChainId] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [avaxBalance, setAvaxBalance] = useState('0.00');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerWallets, setPickerWallets] = useState<DetectedWallet[]>([]);
  const pendingPickRef = useRef<{
    resolve: (provider: InjectedEthereum) => void;
    reject: (err: unknown) => void;
  } | null>(null);

  const isFuji = normalizeChainId(chainId) === FUJI.chainIdHex;
  const walletLabel = getWalletLabel(findInjectedProvider());

  const refreshBalance = useCallback(async (wallet?: string) => {
    const addr = wallet ?? address;
    if (!addr) {
      setAvaxBalance('0.00');
      return;
    }
    try {
      const bal = await getFujiRpcProvider().getBalance(addr);
      setAvaxBalance(Number(formatUnits(bal, 18)).toFixed(4));
    } catch {
      setAvaxBalance('0.00');
    }
  }, [address]);

  const applyAccount = useCallback(async (next: string | null, nextChain?: string) => {
    setAddress(next);
    if (nextChain) setChainId(normalizeChainId(nextChain));
    if (next) await refreshBalance(next);
    else setAvaxBalance('0.00');
  }, [refreshBalance]);

  const pickWalletProvider = useCallback(async (): Promise<InjectedEthereum> => {
    const wallets = listDetectedWallets();
    if (wallets.length === 0) {
      throw new Error('No wallet found. Install Avalanche Core or MetaMask.');
    }
    if (wallets.length === 1) {
      return selectWallet(wallets[0].id)!.provider;
    }

    const savedId = getSelectedWalletId();
    if (savedId) {
      const saved = selectWallet(savedId);
      if (saved) return saved.provider;
    }

    return await new Promise<InjectedEthereum>((resolve, reject) => {
      pendingPickRef.current = { resolve, reject };
      setPickerWallets(wallets);
      setPickerOpen(true);
    });
  }, []);

  const connect = useCallback(async () => {
    setConnecting(true);
    try {
      const provider = await pickWalletProvider();
      const { address: next, chainId: nextChain } = await connectFujiWallet({ provider });
      await applyAccount(next, nextChain);
      toast.success(`${getWalletLabel(provider)} connected on Fuji · ${shortAddress(next)}`);
      return next;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Wallet connection failed.';
      if (message !== 'Wallet connection cancelled.') {
        toast.error(message);
      }
      throw err;
    } finally {
      setConnecting(false);
    }
  }, [applyAccount, pickWalletProvider]);

  const handlePickerSelect = useCallback((walletId: string) => {
    const wallet = selectWallet(walletId);
    setPickerOpen(false);
    if (wallet) pendingPickRef.current?.resolve(wallet.provider);
    else pendingPickRef.current?.reject(new Error('Wallet selection failed.'));
    pendingPickRef.current = null;
  }, []);

  const handlePickerClose = useCallback(() => {
    setPickerOpen(false);
    pendingPickRef.current?.reject(new Error('Wallet connection cancelled.'));
    pendingPickRef.current = null;
  }, []);

  const switchToFuji = useCallback(async () => {
    setConnecting(true);
    try {
      const provider = findInjectedProvider() ?? (await pickWalletProvider());
      await ensureFujiNetwork(provider);
      const nextChain = normalizeChainId(String(await provider.request?.({ method: 'eth_chainId' })));
      setChainId(nextChain);
      toast.success(`Switched to ${FUJI.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not switch to Fuji.');
      throw err;
    } finally {
      setConnecting(false);
    }
  }, [pickWalletProvider]);

  const disconnect = useCallback(async () => {
    try {
      await findInjectedProvider()?.request?.({
        method: 'wallet_revokePermissions',
        params: [{ eth_accounts: {} }],
      });
    } catch {
      /* wallet may not support revoke */
    }
    setAddress(null);
    setChainId(null);
    setAvaxBalance('0.00');
  }, []);

  const getSigner = useCallback(async () => {
    const provider = await ensureFujiNetwork();
    return provider.getSigner();
  }, []);

  const applyAccountRef = useRef(applyAccount);
  applyAccountRef.current = applyAccount;

  useEffect(() => {
    window.dispatchEvent(new Event('eip6963:requestProvider'));
    let cleanup: (() => void) | undefined;

    const timer = window.setTimeout(() => {
      const eth = findInjectedProvider();
      if (!eth) return;

      const onAccounts = (...args: unknown[]) => {
        const accounts = args[0];
        const list = Array.isArray(accounts) ? (accounts as string[]) : [];
        void applyAccountRef.current(list[0] ?? null);
      };
      const onChain = (...args: unknown[]) => {
        setChainId(normalizeChainId(String(args[0])));
      };

      const unsubAccounts = subscribeInjected(eth, 'accountsChanged', onAccounts);
      const unsubChain = subscribeInjected(eth, 'chainChanged', onChain);

      const onConnected = (event: Event) => {
        const detail = (event as CustomEvent<{ address: string; chainId: string }>).detail;
        if (detail?.address) void applyAccountRef.current(detail.address, detail.chainId);
      };
      window.addEventListener(WALLET_CONNECTED_EVENT, onConnected);

      void (async () => {
        try {
          const accounts = (await eth.request?.({ method: 'eth_accounts' })) as string[] | undefined;
          const id = normalizeChainId(String(await eth.request?.({ method: 'eth_chainId' })));
          if (id) setChainId(id);
          if (accounts?.[0]) {
            if (id === FUJI.chainIdHex) {
              await applyAccountRef.current(accounts[0], id);
            } else {
              setAddress(accounts[0]);
            }
          }
        } catch {
          /* not authorized yet */
        }
      })();

      cleanup = () => {
        unsubAccounts();
        unsubChain();
        window.removeEventListener(WALLET_CONNECTED_EVENT, onConnected);
      };
    }, 150);

    return () => {
      window.clearTimeout(timer);
      cleanup?.();
    };
  }, []);

  const value = useMemo<WalletContextValue>(
    () => ({
      address,
      chainId,
      isFuji,
      connecting,
      avaxBalance,
      walletLabel,
      connect,
      switchToFuji,
      disconnect,
      getSigner,
      refreshBalance,
    }),
    [address, chainId, isFuji, connecting, avaxBalance, walletLabel, connect, switchToFuji, disconnect, getSigner, refreshBalance],
  );

  return (
    <WalletContext.Provider value={value}>
      {children}
      <WalletPickerDialog
        open={pickerOpen}
        wallets={pickerWallets}
        onSelect={handlePickerSelect}
        onClose={handlePickerClose}
      />
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return ctx;
}

export function useOptionalWallet() {
  return useContext(WalletContext);
}
