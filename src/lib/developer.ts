import { avalancheAction } from './avalanche';

/** Must match linkMessage() in supabase/functions/avalanche/index.ts exactly. */
export function linkMessage(organizationId: string, propertyId: string, wallet: string, issuedAt: string) {
  return `PRIVIUM developer workspace\nLink property: ${propertyId}\nOrganization: ${organizationId}\nWallet: ${wallet}\nIssued: ${issuedAt}`;
}

export interface LinkProjectResult {
  success: boolean;
  project: { id: string; property_id: string; verified_on_chain: boolean };
}

export function linkProject(
  accessToken: string,
  args: { organizationId: string; propertyId: string; wallet: string; message: string; signature: string },
) {
  return avalancheAction<LinkProjectResult>('link-project', accessToken, args);
}

export interface SyncResult {
  success: boolean;
  results: Array<{ propertyId: string; recorded: number; skipped: string | null }>;
}

export function syncEscrowReleases(accessToken: string, organizationId: string) {
  return avalancheAction<SyncResult>('sync-escrow-releases', accessToken, { organizationId });
}
