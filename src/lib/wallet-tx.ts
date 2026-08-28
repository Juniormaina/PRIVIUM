import { Contract, parseUnits } from 'ethers';
import { AGENTIC_MILESTONE_ESCROW_ABI, ERC20_ABI, ON_CHAIN_DEED_LOG_ABI } from './abis';
import { ensureFujiNetwork } from './fuji';

export async function waitWalletTx(hashPromise: Promise<{ hash: string; wait: () => Promise<unknown> }>) {
  const tx = await hashPromise;
  await tx.wait();
  return tx.hash;
}

/** Wallet-signed ERC-20 approve (6 decimals for MockUSDC). */
export async function approveToken(token: string, spender: string, amount: string, decimals = 6) {
  const provider = await ensureFujiNetwork();
  const signer = await provider.getSigner();
  const contract = new Contract(token, ERC20_ABI, signer);
  const tx = await contract.approve(spender, parseUnits(amount, decimals));
  await tx.wait();
  return tx.hash as string;
}

/** Wallet-signed escrow.depositFunds — user must have approved the escrow first. */
export async function depositToEscrow(escrowAddress: string, amountUsdc: string) {
  const provider = await ensureFujiNetwork();
  const signer = await provider.getSigner();
  const escrow = new Contract(escrowAddress, AGENTIC_MILESTONE_ESCROW_ABI, signer);
  const tx = await escrow.depositFunds(parseUnits(amountUsdc, 6));
  await tx.wait();
  return tx.hash as string;
}

/** Wallet-signed deed ERC-20 transfer (18 decimals). */
export async function transferDeed(deedAddress: string, to: string, amount: string) {
  const provider = await ensureFujiNetwork();
  const signer = await provider.getSigner();
  const token = new Contract(deedAddress, ON_CHAIN_DEED_LOG_ABI, signer);
  const tx = await token.transfer(to, parseUnits(amount, 18));
  await tx.wait();
  return tx.hash as string;
}

export async function signBuyIntent(propertySymbol: string, amountUsdc: string) {
  const provider = await ensureFujiNetwork();
  const signer = await provider.getSigner();
  const address = await signer.getAddress();
  const message = `BlockAcre Fuji buy\nProperty: ${propertySymbol}\nAmount: ${amountUsdc} USDC\nWallet: ${address}\nTime: ${new Date().toISOString()}`;
  const signature = await signer.signMessage(message);
  return { address, message, signature };
}
