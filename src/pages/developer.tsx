import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  HardHat,
  Link2,
  RefreshCw,
  ShieldCheck,
  ShieldQuestion,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { AppShell } from '../components/layout/app-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Dialog } from '../components/ui/dialog';
import { Select } from '../components/ui/select';
import { CreateOrgDialog } from '../components/organization/create-org-dialog';
import { OrgSwitcher } from '../components/organization/org-switcher';
import { MilestoneTimeline } from '../components/milestone-timeline';
import { useOrganization } from '../providers/organization-provider';
import { useTreasuryAccounts, useTransactions } from '../hooks/use-treasury';
import {
  useDeveloperProjects,
  useLinkProject,
  useProjectEscrows,
  useSyncReleases,
  useUnlinkProject,
} from '../hooks/use-developer';
import { PROPERTIES_LIST, getProperty } from '../lib/properties';
import { shortAddress } from '../lib/fuji';

const usd = (n: number) => `$${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export default function DeveloperWorkspacePage() {
  const navigate = useNavigate();
  const { organizations, isOrgsLoading, currentOrgId, currentOrganization, setShowCreateOrg, hasPermission } =
    useOrganization();
  const { data: projects = [], isLoading: projectsLoading } = useDeveloperProjects(currentOrgId);
  const { data: escrows = {} } = useProjectEscrows(currentOrgId, projects);
  const { data: accounts = [] } = useTreasuryAccounts(currentOrgId ?? undefined);
  const { data: inflows = [] } = useTransactions(currentOrgId ?? undefined, { type: 'escrow_release' });
  const link = useLinkProject();
  const sync = useSyncReleases();
  const unlink = useUnlinkProject();
  const [linkOpen, setLinkOpen] = useState(false);
  const [propertyId, setPropertyId] = useState(PROPERTIES_LIST[0]?.id ?? '');

  const canLink = hasPermission('manager');
  const canSync = hasPermission('finance');

  const escrowAccountIds = useMemo(
    () => new Set(projects.map((p) => p.treasury_account_id).filter(Boolean) as string[]),
    [projects],
  );
  const availableToPay = accounts
    .filter((a) => escrowAccountIds.has(a.id))
    .reduce((n, a) => n + Number(a.balance), 0);
  const receivedTotal = inflows.reduce((n, t) => n + Number(t.amount), 0);

  const totals = useMemo(() => {
    let scheduled = 0;
    let released = 0;
    let awaitingRelease = 0;
    for (const p of projects) {
      const snap = escrows[p.id];
      if (!snap) continue;
      scheduled += Number(snap.scheduled);
      released += Number(snap.released);
      awaitingRelease += snap.milestones.filter((m) => m.status === 'Approved').reduce((n, m) => n + m.amount, 0);
    }
    return { scheduled, released, awaitingRelease };
  }, [projects, escrows]);

  const linkedIds = new Set(projects.map((p) => p.property_id));
  const linkOptions = PROPERTIES_LIST.filter((p) => !linkedIds.has(p.id)).map((p) => ({
    value: p.id,
    label: `${p.name} (${p.symbol})`,
  }));

  if (!isOrgsLoading && organizations.length === 0) {
    return (
      <AppShell title="Developer workspace">
        <CreateOrgDialog />
        <Card className="mx-auto max-w-xl text-center">
          <CardHeader>
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-privium-500/10">
              <HardHat className="h-6 w-6 text-privium-400" />
            </div>
            <CardTitle>PRIVIUM for developers</CardTitle>
            <CardDescription>
              Building a BlockAcre property? Create a workspace for your company to track milestone releases from escrow
              and pay contractors and staff out of the money that has actually been released on-chain.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setShowCreateOrg(true)}>
              Create developer workspace <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <p className="mt-3 text-xs text-surface-500">Investors don't need this. Your portfolio stays in Hub.</p>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell title="Developer workspace">
      <CreateOrgDialog />
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-white">{currentOrganization?.name ?? 'Developer workspace'}</h1>
            <p className="mt-1 text-sm text-surface-400">
              Escrow releases from your BlockAcre projects flow into treasury here. Pay contractors from what has
              been released, not from what has been promised.
            </p>
          </div>
          <div className="w-full sm:w-64">
            <OrgSwitcher />
          </div>
        </div>

        {/* Money flow */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Scheduled in escrow" value={usd(totals.scheduled)} hint="Across linked projects" />
          <Stat label="In guardian window" value={usd(totals.awaitingRelease)} hint="Approved by agent, not yet released" />
          <Stat label="Received in treasury" value={usd(receivedTotal)} hint="97% of released milestones" />
          <Stat
            label="Available to pay"
            value={usd(availableToPay)}
            hint="Escrow receipts balance"
            accent
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setLinkOpen(true)} disabled={!canLink || linkOptions.length === 0}>
            <Link2 className="mr-2 h-4 w-4" /> Link a project
          </Button>
          <Button
            variant="outline"
            onClick={() => currentOrgId && sync.mutate(currentOrgId)}
            disabled={!canSync || !currentOrgId || projects.length === 0 || sync.isPending}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${sync.isPending ? 'animate-spin' : ''}`} /> Sync releases from Fuji
          </Button>
          <Button variant="outline" onClick={() => navigate('/developer/payroll')}>
            <Wallet className="mr-2 h-4 w-4" /> Pay contractors
          </Button>
          <Button variant="ghost" onClick={() => navigate('/developer/team')}>
            <Users className="mr-2 h-4 w-4" /> Team
          </Button>
        </div>

        {/* Projects */}
        {projectsLoading ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-surface-500">Loading projects…</CardContent>
          </Card>
        ) : projects.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center">
              <Building2 className="mx-auto h-8 w-8 text-surface-600" />
              <p className="mt-3 text-sm text-surface-300">No projects linked yet.</p>
              <p className="mt-1 text-xs text-surface-500">
                Link a property with the wallet its escrow pays. We check the signature against the escrow on Fuji.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {projects.map((project) => {
              const property = getProperty(project.property_id);
              const snap = escrows[project.id] ?? null;
              return (
                <Card key={project.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <CardTitle className="text-base">
                          {property ? (
                            <Link to={`/property/${property.id}`} className="hover:text-privium-400">
                              {property.name}
                            </Link>
                          ) : (
                            project.property_id
                          )}
                        </CardTitle>
                        <CardDescription className="font-mono text-[11px]">
                          Paid to {shortAddress(project.developer_wallet)}
                        </CardDescription>
                      </div>
                      <div className="flex items-center gap-2">
                        {project.verified_on_chain ? (
                          <Badge variant="success" className="gap-1">
                            <ShieldCheck className="h-3 w-3" /> Verified
                          </Badge>
                        ) : (
                          <Badge variant="warning" className="gap-1" title="Escrow not live on Fuji when linked. Relink after deploy.">
                            <ShieldQuestion className="h-3 w-3" /> Unverified
                          </Badge>
                        )}
                        {hasPermission('admin') && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label="Unlink project"
                            onClick={() => unlink.mutate(project)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {property ? (
                      <MilestoneTimeline
                        milestones={property.milestones}
                        escrowAddress={project.escrow_address}
                        snapshot={snap}
                      />
                    ) : (
                      <p className="text-sm text-surface-500">This property is no longer listed.</p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Inflows */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Escrow receipts</CardTitle>
            <CardDescription>
              Each row was read from the escrow contract by the server before it was recorded. Replays are ignored.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {inflows.length === 0 ? (
              <p className="text-sm text-surface-500">No releases recorded yet. Sync after a milestone is released.</p>
            ) : (
              <div className="divide-y divide-surface-800">
                {inflows.map((t) => {
                  const meta = (t.metadata ?? {}) as Record<string, unknown>;
                  return (
                    <div key={t.id} className="flex items-center justify-between py-2 text-sm">
                      <div className="min-w-0">
                        <p className="text-surface-200">{t.description}</p>
                        <p className="truncate font-mono text-[10px] text-surface-500">
                          fee {String(meta.fee ?? '0')} · proof {String(meta.proof_hash ?? '—')}
                        </p>
                      </div>
                      <span className="shrink-0 font-medium text-success">+{usd(Number(t.amount))}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={linkOpen}
        onClose={() => setLinkOpen(false)}
        title="Link a BlockAcre project"
        description="Your wallet will sign a message. It must be the developer wallet the property's escrow pays."
      >
        <div className="space-y-4">
          <Select
            label="Property"
            value={propertyId}
            onChange={(e) => setPropertyId(e.target.value)}
            options={linkOptions}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setLinkOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!currentOrgId || !propertyId || link.isPending}
              onClick={() =>
                currentOrgId &&
                link.mutate(
                  { organizationId: currentOrgId, propertyId },
                  { onSuccess: () => setLinkOpen(false) },
                )
              }
            >
              {link.isPending ? 'Waiting for signature…' : 'Sign and link'}
            </Button>
          </div>
        </div>
      </Dialog>
    </AppShell>
  );
}

function Stat({ label, value, hint, accent }: { label: string; value: string; hint: string; accent?: boolean }) {
  return (
    <Card className={accent ? 'border-privium-500/40' : undefined}>
      <CardContent className="pt-5">
        <p className="text-xs uppercase tracking-wide text-surface-500">{label}</p>
        <p className={`mt-1 text-2xl font-semibold ${accent ? 'text-privium-300' : 'text-white'}`}>{value}</p>
        <p className="mt-1 text-xs text-surface-500">{hint}</p>
      </CardContent>
    </Card>
  );
}
