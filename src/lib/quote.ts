import type { Property } from './properties';

/**
 * Indicative KES/USD rate for display only. Testnet settles in mUSDC; nothing is converted.
 * Default tracks the CBK/KRA rate of about 130 (Dec 2026). Override with VITE_KES_PER_USD when you want the UI to track a current rate.
 */
export const KES_PER_USD = Number(import.meta.env.VITE_KES_PER_USD) || 130;

/** Fee the platform takes from each milestone release to the developer. Investors do not pay it. */
export const RELEASE_FEE_BPS = 300;

/** When true, the buy panel asks for identity verification before the deposit (mirrors edge REQUIRE_KYC). */
export const REQUIRE_KYC = import.meta.env.VITE_REQUIRE_KYC === 'true';

export interface BuyQuote {
  usdc: number;
  shares: number;
  kes: number;
  ownershipPct: number | null;
  belowMinimum: boolean;
  overRemaining: boolean;
  overBalance: boolean;
}

export function quoteBuy(property: Property, usdc: number, remaining: number | null, walletUsdc: number): BuyQuote {
  const valid = Number.isFinite(usdc) && usdc > 0 ? usdc : 0;
  return {
    usdc: valid,
    shares: valid, // 1 mUSDC = 1 share
    kes: Math.round(valid * KES_PER_USD),
    ownershipPct: property.totalFractions > 0 ? (valid / property.totalFractions) * 100 : null,
    belowMinimum: valid < property.minUsdc,
    overRemaining: remaining !== null && valid > remaining,
    overBalance: valid > walletUsdc,
  };
}
