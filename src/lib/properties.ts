import addresses from './addresses.json';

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
    escrow: addresses.AgenticMilestoneEscrow,
    image: 'linear-gradient(135deg, #0ea5e9 0%, #1e40af 100%)',
    milestones: [
      { id: 'm1', title: 'Foundation and structural groundwork', amountUsdc: 15000 },
      { id: 'm2', title: 'Superstructure and roofing', amountUsdc: 25000 },
      { id: 'm3', title: 'Fit-out and handover', amountUsdc: 20000 },
    ],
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
    escrow: addresses.AgenticMilestoneEscrow,
    image: 'linear-gradient(135deg, #059669 0%, #1e3a8a 100%)',
    milestones: [
      { id: 'm1', title: 'Site clearance and piling', amountUsdc: 20000 },
      { id: 'm2', title: 'Villa shell', amountUsdc: 40000 },
      { id: 'm3', title: 'Finishes and landscaping', amountUsdc: 30000 },
    ],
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
    escrow: addresses.AgenticMilestoneEscrow,
    image: 'linear-gradient(135deg, #b45309 0%, #7c2d12 100%)',
    milestones: [
      { id: 'm1', title: 'Boundary survey and title deposit', amountUsdc: 10000 },
      { id: 'm2', title: 'Services and access', amountUsdc: 15000 },
    ],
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
    escrow: addresses.AgenticMilestoneEscrow,
    image: 'linear-gradient(135deg, #7c3aed 0%, #1e3a8a 100%)',
    milestones: [
      { id: 'm1', title: 'Foundation slab', amountUsdc: 18000 },
      { id: 'm2', title: 'Structure and envelope', amountUsdc: 32000 },
      { id: 'm3', title: 'Interior and common areas', amountUsdc: 25000 },
    ],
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
