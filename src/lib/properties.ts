import addresses from './addresses.json';
import schedule from '../../shared/milestones.json';

type AddressKey = keyof typeof addresses;
type ScheduleKey = Exclude<keyof typeof schedule, '_note'>;

function escrowFor(id: ScheduleKey): string {
  const key = schedule[id].escrowKey as AddressKey;
  return addresses[key] ?? addresses.AgenticMilestoneEscrow;
}

function milestonesFor(id: ScheduleKey): Milestone[] {
  return schedule[id].milestones.map((m) => ({ ...m }));
}

export interface Milestone {
  id: string;
  title: string;
  amountUsdc: number;
}

export interface PropertyDocument {
  title: string;
  kind: string;
  href?: string;
}

export interface Property {
  id: string;
  name: string;
  symbol: string;
  location: string;
  developer: string;
  valuation: number;
  totalFractions: number;
  pricePerFraction: number;
  address: string;
  minUsdc: number;
  escrow: string;
  image: string;
  milestones: Milestone[];
  documents: PropertyDocument[];
}

export const PROPERTY_DATA: Record<string, Property> = {
  malindi: {
    id: 'malindi',
    name: 'Malindi Cove Beachfront Suites',
    symbol: 'BA-MAL-COVE',
    location: 'Malindi, Kilifi County',
    developer: 'Malindi Coastal Developers Ltd.',
    valuation: 150000,
    totalFractions: 15000,
    pricePerFraction: 10,
    address: addresses.OnChainDeedLog_MalindiCove,
    minUsdc: 10,
    escrow: escrowFor('malindi'),
    image: 'linear-gradient(135deg, #0ea5e9 0%, #1e40af 100%)',
    milestones: milestonesFor('malindi'),
    documents: [
      {
        title: 'malindi_cove_progress_report.txt',
        kind: 'Construction progress',
        href: '/docs/malindi_cove_progress_report.txt',
      },
    ],
  },
  watamu_villa: {
    id: 'watamu_villa',
    name: 'Watamu Beachfront Villa',
    symbol: 'BA-WAT-VILLA',
    location: 'Watamu, Kilifi County',
    developer: 'Watamu Shoreline Partners',
    valuation: 350000,
    totalFractions: 35000,
    pricePerFraction: 10,
    address: addresses.OnChainDeedLog_WatamuVilla,
    minUsdc: 10,
    escrow: escrowFor('watamu_villa'),
    image: 'linear-gradient(135deg, #059669 0%, #1e3a8a 100%)',
    milestones: milestonesFor('watamu_villa'),
    documents: [{ title: 'Pending developer upload', kind: 'Construction progress' }],
  },
  malindi_comm: {
    id: 'malindi_comm',
    name: 'Malindi Commercial Plot',
    symbol: 'BA-MAL-COMM',
    location: 'Malindi CBD, Kilifi County',
    developer: 'Kilifi Plot Holdings',
    valuation: 200000,
    totalFractions: 20000,
    pricePerFraction: 10,
    address: addresses.OnChainDeedLog_MalindiComm,
    minUsdc: 10,
    escrow: escrowFor('malindi_comm'),
    image: 'linear-gradient(135deg, #b45309 0%, #7c2d12 100%)',
    milestones: milestonesFor('malindi_comm'),
    documents: [{ title: 'Pending developer upload', kind: 'Survey' }],
  },
  watamu: {
    id: 'watamu',
    name: 'Watamu Heights Luxury Villas',
    symbol: 'BA-WAT-HGT',
    location: 'Watamu, Kilifi County',
    developer: 'Heights Watamu Ltd.',
    valuation: 250000,
    totalFractions: 25000,
    pricePerFraction: 10,
    address: addresses.OnChainDeedLog_WatamuHeights,
    minUsdc: 10,
    escrow: escrowFor('watamu'),
    image: 'linear-gradient(135deg, #7c3aed 0%, #1e3a8a 100%)',
    milestones: milestonesFor('watamu'),
    documents: [{ title: 'Pending developer upload', kind: 'Construction progress' }],
  },
};

export const PROPERTIES_LIST = Object.values(PROPERTY_DATA);

export function getProperty(id: string): Property | undefined {
  return PROPERTY_DATA[id];
}

/** Shares still listed = cap minus on-chain supply. Null when the deed is not readable. */
export function remainingShares(property: Property, minted: number | null): number | null {
  if (minted === null || Number.isNaN(minted)) return null;
  return Math.max(0, property.totalFractions - minted);
}

export function isSoldOut(property: Property, minted: number | null): boolean {
  const left = remainingShares(property, minted);
  return left !== null && left < property.minUsdc;
}
