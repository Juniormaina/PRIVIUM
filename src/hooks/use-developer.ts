import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '../lib/supabase';
import { useAuth } from '../providers/auth-provider';
import { useWallet } from '../providers/wallet-provider';
import { linkMessage, linkProject, syncEscrowReleases } from '../lib/developer';
import { readEscrow, type EscrowSnapshot } from './use-fuji';
import type { Tables } from '../lib/database.types';

export type DeveloperProject = Tables<'developer_projects'>;

export const developerKeys = {
  projects: (orgId: string) => ['developer', 'projects', orgId] as const,
  escrows: (orgId: string) => ['developer', 'escrows', orgId] as const,
};

export function useDeveloperProjects(orgId: string | null | undefined) {
  return useQuery({
    queryKey: developerKeys.projects(orgId ?? ''),
    enabled: !!orgId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('developer_projects')
        .select('*')
        .eq('organization_id', orgId!)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as DeveloperProject[];
    },
  });
}

/** Live escrow state for each linked project, keyed by project id. */
export function useProjectEscrows(orgId: string | null | undefined, projects: DeveloperProject[]) {
  return useQuery({
    queryKey: [...developerKeys.escrows(orgId ?? ''), projects.map((p) => p.escrow_address).join(',')],
    enabled: !!orgId && projects.length > 0,
    refetchInterval: 60_000,
    queryFn: async () => {
      const entries = await Promise.all(
        projects.map(async (p) => [p.id, await readEscrow(p.escrow_address).catch(() => null)] as const),
      );
      return Object.fromEntries(entries) as Record<string, EscrowSnapshot | null>;
    },
  });
}

/** Sign with the escrow's developer wallet, then the edge function checks it against Fuji. */
export function useLinkProject() {
  const { session } = useAuth();
  const wallet = useWallet();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ organizationId, propertyId }: { organizationId: string; propertyId: string }) => {
      if (!session?.access_token) throw new Error('Sign in again to link a project');
      const address = wallet.address ?? (await wallet.connect());
      const signer = await wallet.getSigner();
      const message = linkMessage(organizationId, propertyId, address, new Date().toISOString());
      const signature = await signer.signMessage(message);
      return linkProject(session.access_token, { organizationId, propertyId, wallet: address, message, signature });
    },
    onSuccess: (res, vars) => {
      queryClient.invalidateQueries({ queryKey: developerKeys.projects(vars.organizationId) });
      toast.success(
        res.project.verified_on_chain
          ? 'Project linked and verified against the Fuji escrow'
          : 'Project linked. It will verify once the escrow is live on Fuji.',
      );
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to link project'),
  });
}

export function useSyncReleases() {
  const { session } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (organizationId: string) => {
      if (!session?.access_token) throw new Error('Sign in again to sync');
      return syncEscrowReleases(session.access_token, organizationId);
    },
    onSuccess: (res, orgId) => {
      queryClient.invalidateQueries({ queryKey: developerKeys.projects(orgId) });
      queryClient.invalidateQueries({ queryKey: ['treasury', 'accounts', orgId] });
      queryClient.invalidateQueries({ queryKey: ['treasury', 'transactions', orgId] });
      const recorded = res.results.reduce((n, r) => n + r.recorded, 0);
      const skipped = res.results.filter((r) => r.skipped);
      if (recorded > 0) toast.success(`Recorded ${recorded} new milestone release${recorded === 1 ? '' : 's'} in treasury`);
      else toast.info('No new releases to record');
      for (const s of skipped) toast.warning(`${s.propertyId}: ${s.skipped}`);
    },
    onError: (err: Error) => toast.error(err.message || 'Sync failed'),
  });
}

export function useUnlinkProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (project: DeveloperProject) => {
      const { error } = await supabase.from('developer_projects').delete().eq('id', project.id);
      if (error) throw error;
      return project;
    },
    onSuccess: (p) => {
      queryClient.invalidateQueries({ queryKey: developerKeys.projects(p.organization_id) });
      toast.success('Project unlinked');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to unlink'),
  });
}
