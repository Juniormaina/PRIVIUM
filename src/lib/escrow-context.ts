import addresses from './addresses.json';
import { FUJI, contractHasCode } from './fuji';
import { PROPERTIES_LIST } from './properties';
import { readAllDeedSupplies, readEscrow } from '../hooks/use-fuji';

/** Read-only Fuji snapshot for the escrow assistant. */
export async function buildLiveEscrowContext(): Promise<string> {
  const escrowAddr = addresses.AgenticMilestoneEscrow;
  const live = await contractHasCode(escrowAddr);
  const snap = live ? await readEscrow(escrowAddr) : null;
  const supplies = await readAllDeedSupplies();
  const lines = [
    `Network: ${FUJI.name} (chain ${FUJI.chainId})`,
    `Contracts live: ${live ? 'yes' : 'no (placeholders / no bytecode)'}`,
    `Escrow ${escrowAddr}: deposited ${snap?.deposited ?? 'n/a'} USDC, released ${snap?.released ?? 'n/a'} USDC, remaining ${snap?.remaining ?? 'n/a'} USDC`,
    `Fee: 3% of each releaseMilestone to the escrow owner`,
    'Deed supply:',
  ];
  for (const p of PROPERTIES_LIST) {
    const minted = supplies[p.id];
    lines.push(`- ${p.symbol} (${p.name}): minted ${minted === null ? 'n/a' : minted.toFixed(2)} / ${p.totalFractions} listed. Developer: ${p.developer}. Next listed milestone: ${p.milestones[0]?.title}`);
  }
  return lines.join('\n');
}
