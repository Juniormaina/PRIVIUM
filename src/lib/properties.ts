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

/** Representative coastal photo (Unsplash licence). Not a photo of the actual site. */
export interface PropertyPhoto {
  /** Unsplash image id, e.g. "photo-1564490292125-2e3c78a0ef44" */
  unsplashId: string;
  alt: string;
  credit: string;
  creditUrl: string;
}

export interface Property {
  id: string;
  name: string;
  symbol: string;
  location: string;
  developer: string;
  /**
   * Indicative market value in USD (rounded), at about KES 130/USD.
   * Benchmarked against Dec 2026 Malindi and Watamu asking prices and 2026 Kenyan build costs:
   * see docs/PRICING.md. totalFractions equals this value, so 1 share = 1 mUSDC = $1.
   */
  valuation: number;
  totalFractions: number;
  /** mUSDC per deed share. Must match the mint: 1 mUSDC deposited = 1 share. */
  pricePerFraction: number;
  address: string;
  minUsdc: number;
  escrow: string;
  /** Warm gradient shown while the photo loads, or if it fails. */
  image: string;
  photo: PropertyPhoto;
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
    valuation: 920000,
    totalFractions: 920000,
    pricePerFraction: 1,
    address: addresses.OnChainDeedLog_MalindiCove,
    minUsdc: 10,
    escrow: escrowFor('malindi'),
    image: 'linear-gradient(135deg, #c2410c 0%, #7c2d12 100%)',
    photo: {
      unsplashId: 'photo-1564490292125-2e3c78a0ef44',
      alt: 'Palm trees reaching into a bright sky on a Kenyan beach',
      credit: 'Harshil Gudka',
      creditUrl: 'https://unsplash.com/photos/77zGnfU_SFU',
    },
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
    valuation: 800000,
    totalFractions: 800000,
    pricePerFraction: 1,
    address: addresses.OnChainDeedLog_WatamuVilla,
    minUsdc: 10,
    escrow: escrowFor('watamu_villa'),
    image: 'linear-gradient(135deg, #b45309 0%, #78350f 100%)',
    photo: {
      unsplashId: 'photo-1673262791211-55f7a4e13118',
      alt: 'Sandy path leading to a beach lined with thatched-roof houses in Watamu',
      credit: 'Isaac Mugwe',
      creditUrl: 'https://unsplash.com/photos/VTZslVMnSP0',
    },
    milestones: milestonesFor('watamu_villa'),
    documents: [{ title: 'Pending developer upload', kind: 'Construction progress' }],
  },
  malindi_comm: {
    id: 'malindi_comm',
    name: 'Malindi Commercial Plot',
    symbol: 'BA-MAL-COMM',
    location: 'Malindi CBD, Kilifi County',
    developer: 'Kilifi Plot Holdings',
    valuation: 290000,
    totalFractions: 290000,
    pricePerFraction: 1,
    address: addresses.OnChainDeedLog_MalindiComm,
    minUsdc: 10,
    escrow: escrowFor('malindi_comm'),
    image: 'linear-gradient(135deg, #9a3412 0%, #451a03 100%)',
    photo: {
      unsplashId: 'photo-1726658352703-c71bb5b9e06c',
      alt: 'Green coconut palms under a blue sky in Kilifi County',
      credit: 'Michael Muli',
      creditUrl: 'https://unsplash.com/photos/wvFkyarKcXQ',
    },
    milestones: milestonesFor('malindi_comm'),
    documents: [{ title: 'Pending developer upload', kind: 'Survey' }],
  },
  watamu: {
    id: 'watamu',
    name: 'Watamu Heights Luxury Villas',
    symbol: 'BA-WAT-HGT',
    location: 'Watamu, Kilifi County',
    developer: 'Heights Watamu Ltd.',
    valuation: 1380000,
    totalFractions: 1380000,
    pricePerFraction: 1,
    address: addresses.OnChainDeedLog_WatamuHeights,
    minUsdc: 10,
    escrow: escrowFor('watamu'),
    image: 'linear-gradient(135deg, #be123c 0%, #4c0519 100%)',
    photo: {
      unsplashId: 'photo-1758117638619-42ab7021183b',
      alt: 'Tropical pool seen from a thatched-roof pavilion on the Kenyan coast',
      credit: 'Dwayne Joe',
      creditUrl: 'https://unsplash.com/photos/TZLXBhtJeq0',
    },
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
