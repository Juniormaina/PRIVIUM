import addresses from './addresses.json';
import { FUJI, contractHasCode } from './fuji';
import { PROPERTIES_LIST } from './properties';
import { readAllDeedSupplies, readEscrow } from '../hooks/use-fuji';

/** Read-only Fuji snapshot for the escrow assistant. */
export async function buildLiveEscrowContext(): Promise<string> {
  const live = await contractHasCode(addresses.AgenticMilestoneEscrow);
  const supplies = await readAllDeedSupplies();
  const lines = [
    `Network: ${FUJI.name} (chain ${FUJI.chainId})`,
    `Contracts live: ${live ? 'yes' : 'no (placeholders / no bytecode)'}`,
    'Fee: 3% of each finalized milestone; 97% to the developer',
    'Per-property escrow and deed supply:',
  ];
  for (const p of PROPERTIES_LIST) {
    const minted = supplies[p.id];
    const snap = live ? await readEscrow(p.escrow) : null;
    const states = snap
      ? snap.milestones.map((m, i) => `${i + 1}:${m.status}`).join(', ')
      : 'n/a';
    lines.push(
      `- ${p.symbol} (${p.name}): minted ${minted === null ? 'n/a' : minted.toFixed(2)} / ${p.totalFractions}. ` +
        `Escrow ${p.escrow}: deposited ${snap?.deposited ?? 'n/a'}, released ${snap?.released ?? 'n/a'}, ` +
        `guardian window ${snap ? Math.round(snap.challengeWindow / 3600) + 'h' : 'n/a'}${snap?.paused ? ' (PAUSED)' : ''}. ` +
        `Milestones [${states}]. Developer: ${p.developer}.`,
    );
  }
  return lines.join('\n');
}
