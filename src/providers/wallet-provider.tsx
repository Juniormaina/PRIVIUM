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
import {
  FUJI,
  connectFujiWallet,
  ensureFujiNetwork,
  findInjectedProvider,
  getFujiRpcProvider,
  shortAddress,
  subscribeInjected,
  WALLET_CONNECTED_EVENT,
} from '../lib/fuji';

interface WalletContextValue {
  address: string | null;
  chainId: string | null;
  isFuji: boolean;
  connecting: boolean;
  avaxBalance: string;
  connect: () => Promise<string>;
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

  const isFuji = chainId?.toLowerCase() === FUJI.chainIdHex;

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
    if (nextChain) setChainId(nextChain.toLowerCase());
    if (next) await refreshBalance(next);
    else setAvaxBalance('0.00');
  }, [refreshBalance]);

  const connect = useCallback(async () => {
    setConnecting(true);
    try {
      const { provider, address: next } = await connectFujiWallet();
      const id = String(await provider.send('eth_chainId', [])).toLowerCase();
      await applyAccount(next, id);
      toast.success(`Connected ${shortAddress(next)} on Fuji`);
      return next;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Wallet connection failed.';
      toast.error(message);
      throw err;
    } finally {
      setConnecting(false);
    }
  }, [applyAccount]);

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
    const eth = findInjectedProvider();
    if (!eth) return;

    const onAccounts = (...args: unknown[]) => {
      const accounts = args[0];
      const list = Array.isArray(accounts) ? (accounts as string[]) : [];
      void applyAccountRef.current(list[0] ?? null);
    };
    const onChain = (...args: unknown[]) => {
      setChainId(String(args[0]).toLowerCase());
    };

    const unsubAccounts = subscribeInjected(eth, 'accountsChanged', onAccounts);
    const unsubChain = subscribeInjected(eth, 'chainChanged', onChain);

    const onConnected = (event: Event) => {
      const detail = (event as CustomEvent<{ address: string; chainId: string }>).detail;
      if (detail?.address) void applyAccountRef.current(detail.address, detail.chainId);
    };
    window.addEventListener(WALLET_CONNECTED_EVENT, onConnected);

    let cancelled = false;
    void (async () => {
      try {
        const accounts = (await eth.request({ method: 'eth_accounts' })) as string[] | undefined;
        const id = (await eth.request({ method: 'eth_chainId' })) as string | undefined;
        if (cancelled) return;
        if (id) setChainId(String(id).toLowerCase());
        if (accounts?.[0]) {
          if (id?.toLowerCase() === FUJI.chainIdHex) {
            await applyAccountRef.current(accounts[0], id);
          } else {
            setAddress(accounts[0]);
          }
        }
      } catch {
        /* not authorized yet */
      }
    })();

    return () => {
      cancelled = true;
      unsubAccounts();
      unsubChain();
      window.removeEventListener(WALLET_CONNECTED_EVENT, onConnected);
    };
  }, []);

  const value = useMemo<WalletContextValue>(
    () => ({
      address,
      chainId,
      isFuji,
      connecting,
      avaxBalance,
      connect,
      disconnect,
      getSigner,
      refreshBalance,
    }),
    [address, chainId, isFuji, connecting, avaxBalance, connect, disconnect, getSigner, refreshBalance],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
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
