import { useCallback, useEffect, useState } from 'react';
import { Contract, formatUnits } from 'ethers';
import { AGENTIC_MILESTONE_ESCROW_ABI, ON_CHAIN_DEED_LOG_ABI } from '../lib/abis';
import { contractHasCode, getFujiRpcProvider } from '../lib/fuji';
import { PROPERTIES_LIST, type Property } from '../lib/properties';
import addresses from '../lib/addresses.json';

export type MilestoneStatus = 'Pending' | 'Approved' | 'Vetoed' | 'Released';
const STATUS_NAMES: MilestoneStatus[] = ['Pending', 'Approved', 'Vetoed', 'Released'];

export interface OnChainMilestone {
  index: number;
  amount: number;
  status: MilestoneStatus;
  approvedAt: number;
  /** Unix seconds when the guardian window closes and anyone can finalize. 0 if not approved. */
  finalizableAt: number;
  proofHash: string;
}

export interface EscrowSnapshot {
  address: string;
  deposited: string;
  released: string;
  remaining: string;
  scheduled: string;
  developer: string;
  agent: string;
  guardian: string;
  challengeWindow: number;
  paused: boolean;
  milestones: OnChainMilestone[];
}

export interface EscrowRelease {
  index: number;
  amount: number;
  fee: number;
  developerAmount: number;
  proofHash: string;
  developer: string;
  txHash?: string;
  blockNumber?: number;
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
  const [deposited, released, scheduled, developer, agent, guardian, window, paused, count] = await Promise.all([
    escrow.totalDeposited(),
    escrow.totalReleased(),
    escrow.totalScheduled(),
    escrow.developer(),
    escrow.agentAddress(),
    escrow.guardian(),
    escrow.challengeWindow(),
    escrow.paused(),
    escrow.milestoneCount(),
  ]);
  const milestones = await Promise.all(
    Array.from({ length: Number(count) }, async (_, index) => {
      const m = await escrow.getMilestone(index);
      return {
        index,
        amount: Number(formatUnits(m.amount, 6)),
        status: STATUS_NAMES[Number(m.status)] ?? 'Pending',
        approvedAt: Number(m.approvedAt),
        finalizableAt: Number(m.finalizableAt),
        proofHash: m.proofHash as string,
      } satisfies OnChainMilestone;
    }),
  );
  const dep = Number(formatUnits(deposited, 6));
  const rel = Number(formatUnits(released, 6));
  return {
    address: escrowAddress,
    deposited: dep.toFixed(2),
    released: rel.toFixed(2),
    remaining: Math.max(0, dep - rel).toFixed(2),
    scheduled: Number(formatUnits(scheduled, 6)).toFixed(2),
    developer,
    agent,
    guardian,
    challengeWindow: Number(window),
    paused,
    milestones,
  };
}

const FEE_BPS = 300;
/** Public Fuji RPC caps eth_getLogs ranges; only recent releases get a tx hash attached. */
const LOG_LOOKBACK_BLOCKS = 2000;

/**
 * Released milestones for an escrow. Status comes from contract state (always complete);
 * tx hashes are attached on a best-effort basis from recent MilestoneReleased logs.
 */
export async function readEscrowReleases(escrowAddress: string): Promise<EscrowRelease[]> {
  const snap = await readEscrow(escrowAddress);
  if (!snap) return [];
  const releases: EscrowRelease[] = snap.milestones
    .filter((m) => m.status === 'Released')
    .map((m) => {
      const fee = (m.amount * FEE_BPS) / 10000;
      return {
        index: m.index,
        amount: m.amount,
        fee,
        developerAmount: m.amount - fee,
        proofHash: m.proofHash,
        developer: snap.developer,
      };
    });
  if (releases.length === 0) return releases;

  try {
    const provider = getFujiRpcProvider();
    const escrow = new Contract(escrowAddress, AGENTIC_MILESTONE_ESCROW_ABI, provider);
    const latest = await provider.getBlockNumber();
    const logs = await escrow.queryFilter(escrow.filters.MilestoneReleased(), Math.max(0, latest - LOG_LOOKBACK_BLOCKS), latest);
    for (const log of logs) {
      if (!('args' in log)) continue;
      const idx = Number(log.args[0]);
      const r = releases.find((x) => x.index === idx);
      if (r) {
        r.txHash = log.transactionHash;
        r.blockNumber = log.blockNumber;
        r.developer = log.args[1] as string;
      }
    }
  } catch {
    /* logs are optional */
  }
  return releases;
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
