import { useCallback, useEffect, useState } from 'react';
import { Contract, formatUnits } from 'ethers';
import { AGENTIC_MILESTONE_ESCROW_ABI, ON_CHAIN_DEED_LOG_ABI } from '../lib/abis';
import { contractHasCode, getFujiRpcProvider } from '../lib/fuji';
import { PROPERTIES_LIST, type Property } from '../lib/properties';
import addresses from '../lib/addresses.json';

export interface EscrowSnapshot {
  deposited: string;
  released: string;
  remaining: string;
  developer: string;
  agent: string;
}

export interface FujiLiveState {
  rpcOk: boolean;
  live: boolean;
  checking: boolean;
}

const ZERO = '0.00';

function emptyBalances(): Record<string, string> {
  const next: Record<string, string> = { USDC: ZERO };
  for (const prop of PROPERTIES_LIST) {
    next[prop.symbol] = ZERO;
  }
  return next;
}

export function useFujiLive(escrowAddress: string) {
  const [state, setState] = useState<FujiLiveState>({ rpcOk: false, live: false, checking: true });

  const refresh = useCallback(async () => {
    try {
      const provider = getFujiRpcProvider();
      const network = await provider.getNetwork();
      const rpcOk = Number(network.chainId) === 43113;
      const live = rpcOk && (await contractHasCode(escrowAddress));
      setState({ rpcOk, live, checking: false });
    } catch {
      setState({ rpcOk: false, live: false, checking: false });
    }
  }, [escrowAddress]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { ...state, refresh };
}

export async function readDeedBalances(wallet: string): Promise<Record<string, string>> {
  const provider = getFujiRpcProvider();
  const next = emptyBalances();
  const unique = new Map<string, Property[]>();
  for (const prop of PROPERTIES_LIST) {
    const list = unique.get(prop.address) ?? [];
    list.push(prop);
    unique.set(prop.address, list);
  }

  await Promise.all(
    [...unique.entries()].map(async ([address, props]) => {
      if (!(await contractHasCode(address))) return;
      try {
        const contract = new Contract(address, ON_CHAIN_DEED_LOG_ABI, provider);
        const raw = await contract.balanceOf(wallet);
        const formatted = Number(formatUnits(raw, 18)).toFixed(2);
        for (const prop of props) {
          next[prop.symbol] = formatted;
        }
      } catch {
        /* contract not readable */
      }
    }),
  );

  if (await contractHasCode(addresses.MockUSDC)) {
    try {
      const usdc = new Contract(addresses.MockUSDC, ON_CHAIN_DEED_LOG_ABI, provider);
      const raw = await usdc.balanceOf(wallet);
      next.USDC = Number(formatUnits(raw, 6)).toFixed(2);
    } catch {
      /* ignore */
    }
  }

  return next;
}

export async function readEscrow(escrowAddress: string): Promise<EscrowSnapshot | null> {
  if (!(await contractHasCode(escrowAddress))) return null;
  const provider = getFujiRpcProvider();
  const escrow = new Contract(escrowAddress, AGENTIC_MILESTONE_ESCROW_ABI, provider);
  const [deposited, released, developer, agent] = await Promise.all([
    escrow.totalDeposited(),
    escrow.totalReleased(),
    escrow.developer(),
    escrow.agentAddress(),
  ]);
  const dep = Number(formatUnits(deposited, 6));
  const rel = Number(formatUnits(released, 6));
  return {
    deposited: dep.toFixed(2),
    released: rel.toFixed(2),
    remaining: Math.max(0, dep - rel).toFixed(2),
    developer,
    agent,
  };
}

export async function readDeedSupply(address: string): Promise<number | null> {
  if (!(await contractHasCode(address))) return null;
  try {
    const contract = new Contract(address, ON_CHAIN_DEED_LOG_ABI, getFujiRpcProvider());
    const supply = await contract.totalSupply();
    return Number(formatUnits(supply, 18));
  } catch {
    return null;
  }
}

export async function readAllDeedSupplies(): Promise<Record<string, number | null>> {
  const next: Record<string, number | null> = {};
  await Promise.all(
    PROPERTIES_LIST.map(async (prop) => {
      next[prop.id] = await readDeedSupply(prop.address);
    }),
  );
  return next;
}

export { emptyBalances };
