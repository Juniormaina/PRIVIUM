import addresses from './addresses.json';

export interface Property {
  id: string;
  name: string;
  symbol: string;
  location: string;
  valuation: number;            // Total value in USD
  totalFractions: number;        // Total shares
  availableFractions: number;    // Remaining shares
  pricePerFraction: number;      // USDC per fraction
  yield: number;                 // Annual yield APY %
  address: string;               // Deed log contract address
  minDeposit: number;            // Minimum investment in KES
  escrow: string;                // Escrow contract address
  image: string;                 // CSS gradient style string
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
    address: addresses.OnChainDeedLog_Malindi,
    minDeposit: 1000, // KES
    escrow: addresses.AgenticMilestoneEscrow,
    image: 'linear-gradient(135deg, #0ea5e9 0%, #1e40af 100%)',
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
    address: addresses.OnChainDeedLog_Watamu,
    minDeposit: 2500, // KES
    escrow: addresses.AgenticMilestoneEscrow,
    image: 'linear-gradient(135deg, #059669 0%, #1e3a8a 100%)',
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
    address: addresses.OnChainDeedLog_Malindi,
    minDeposit: 1500, // KES
    escrow: addresses.AgenticMilestoneEscrow,
    image: 'linear-gradient(135deg, #b45309 0%, #7c2d12 100%)',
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
    address: addresses.OnChainDeedLog_Watamu,
    minDeposit: 2000, // KES
    escrow: addresses.AgenticMilestoneEscrow,
    image: 'linear-gradient(135deg, #7c3aed 0%, #1e3a8a 100%)',
  }
};

export const PROPERTIES_LIST = Object.values(PROPERTY_DATA);
