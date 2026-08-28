import addresses from './addresses.json';

export interface Property {
  id: string;
  name: string;
  symbol: string;
  location: string;
  valuation: number;
  totalFractions: number;
  availableFractions: number;
  pricePerFraction: number;
  yield: number;
  address: string;
  minDeposit: number;
  escrow: string;
  image: string;
  milestone: string;
  documents: { title: string; kind: string }[];
}

export const PROPERTY_DATA: Record<string, Property> = {
  malindi: {
    id: 'malindi',
    name: 'Malindi Cove Beachfront Suites',
    symbol: 'BA-MAL-COVE',
    location: 'Malindi, Kilifi County',
    valuation: 150000,
    totalFractions: 15000,
    availableFractions: 9800,
    pricePerFraction: 10,
    yield: 14.5,
    address: addresses.OnChainDeedLog_MalindiCove,
    minDeposit: 1000,
    escrow: addresses.AgenticMilestoneEscrow,
    image: 'linear-gradient(135deg, #0ea5e9 0%, #1e40af 100%)',
    milestone: 'Milestone 1 — Foundation and structural groundwork',
    documents: [
      { title: 'malindi_cove_progress_report.txt', kind: 'Construction progress' },
      { title: 'Kilifi County structural sign-off', kind: 'Inspector certificate' },
    ],
  },
  watamu_villa: {
    id: 'watamu_villa',
    name: 'Watamu Beachfront Villa',
    symbol: 'BA-WAT-VILLA',
    location: 'Watamu, Kilifi County',
    valuation: 350000,
    totalFractions: 35000,
    availableFractions: 24500,
    pricePerFraction: 10,
    yield: 16.2,
    address: addresses.OnChainDeedLog_WatamuVilla,
    minDeposit: 2500,
    escrow: addresses.AgenticMilestoneEscrow,
    image: 'linear-gradient(135deg, #059669 0%, #1e3a8a 100%)',
    milestone: 'Milestone 1 — Site clearance and piling',
    documents: [{ title: 'Pending developer upload', kind: 'Construction progress' }],
  },
  malindi_comm: {
    id: 'malindi_comm',
    name: 'Malindi Commercial Plot',
    symbol: 'BA-MAL-COMM',
    location: 'Malindi CBD, Kilifi County',
    valuation: 200000,
    totalFractions: 20000,
    availableFractions: 18000,
    pricePerFraction: 10,
    yield: 12.8,
    address: addresses.OnChainDeedLog_MalindiComm,
    minDeposit: 1500,
    escrow: addresses.AgenticMilestoneEscrow,
    image: 'linear-gradient(135deg, #b45309 0%, #7c2d12 100%)',
    milestone: 'Milestone 1 — Boundary survey and title deposit',
    documents: [{ title: 'Pending developer upload', kind: 'Survey' }],
  },
  watamu: {
    id: 'watamu',
    name: 'Watamu Heights Luxury Villas',
    symbol: 'BA-WAT-HGT',
    location: 'Watamu, Kilifi County',
    valuation: 250000,
    totalFractions: 25000,
    availableFractions: 12000,
    pricePerFraction: 10,
    yield: 15.8,
    address: addresses.OnChainDeedLog_WatamuHeights,
    minDeposit: 2000,
    escrow: addresses.AgenticMilestoneEscrow,
    image: 'linear-gradient(135deg, #7c3aed 0%, #1e3a8a 100%)',
    milestone: 'Milestone 1 — Foundation slab',
    documents: [{ title: 'Pending developer upload', kind: 'Construction progress' }],
  },
};

export const PROPERTIES_LIST = Object.values(PROPERTY_DATA);

export function getProperty(id: string): Property | undefined {
  return PROPERTY_DATA[id];
}
