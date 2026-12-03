import { useEffect, useState } from 'react';
import { ExternalLink, ShieldAlert, ShieldCheck, Clock, CheckCircle2, CircleDashed } from 'lucide-react';
import { Badge } from './ui/badge';
import type { Milestone } from '../lib/properties';
import type { EscrowSnapshot, MilestoneStatus } from '../hooks/use-fuji';
import { addressExplorerUrl, shortAddress } from '../lib/fuji';

interface MilestoneTimelineProps {
  milestones: Milestone[];
  escrowAddress: string;
  snapshot: EscrowSnapshot | null;
}

type DisplayStatus = MilestoneStatus | 'Finalizable' | 'Listed';

const STYLES: Record<DisplayStatus, { label: string; className: string; icon: typeof Clock }> = {
  Listed: { label: 'Listed', className: 'bg-surface-800 text-surface-400', icon: CircleDashed },
  Pending: { label: 'Awaiting audit', className: 'bg-surface-800 text-surface-300', icon: CircleDashed },
  Approved: { label: 'Guardian window', className: 'bg-warning/15 text-warning', icon: Clock },
  Finalizable: { label: 'Ready to release', className: 'bg-info/15 text-info', icon: ShieldCheck },
  Vetoed: { label: 'Vetoed', className: 'bg-danger/15 text-danger', icon: ShieldAlert },
  Released: { label: 'Released', className: 'bg-success/20 text-success', icon: CheckCircle2 },
};

function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}

function formatRemaining(seconds: number) {
  if (seconds <= 0) return 'now';
  const h = Math.floor(seconds / 3600);
  const m = Math.ceil((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/**
 * Listed milestone schedule merged with live escrow state. Falls back to "Listed" when the
 * escrow has no bytecode on Fuji (simulation), so nothing is shown as released that is not.
 */
export function MilestoneTimeline({ milestones, escrowAddress, snapshot }: MilestoneTimelineProps) {
  const now = useNow();
  const fee = 0.03;

  return (
    <div className="space-y-2">
      {milestones.map((m, i) => {
        const chain = snapshot?.milestones[i];
        let status: DisplayStatus = chain ? chain.status : 'Listed';
        if (chain?.status === 'Approved' && now >= chain.finalizableAt) status = 'Finalizable';
        const style = STYLES[status];
        const Icon = style.icon;
        const amountMismatch = chain && Math.abs(chain.amount - m.amountUsdc) > 0.01;

        return (
          <div key={m.id} className="rounded-lg border border-surface-800 px-3 py-2 text-sm">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-surface-200">
                  {i + 1}. {m.title}
                </p>
                <p className="text-[10px] text-surface-500">
                  {(chain?.amount ?? m.amountUsdc).toLocaleString()} USDC · developer receives{' '}
                  {((chain?.amount ?? m.amountUsdc) * (1 - fee)).toLocaleString()}
                  {amountMismatch && ' · on-chain amount differs from listing'}
                </p>
              </div>
              <Badge className={`${style.className} border-none gap-1 shrink-0`}>
                <Icon className="h-3 w-3" />
                {style.label}
              </Badge>
            </div>
            {chain?.status === 'Approved' && status === 'Approved' && (
              <p className="mt-1 text-[11px] text-warning/90">
                Agent approved. Guardian can veto for {formatRemaining(chain.finalizableAt - now)} more.
              </p>
            )}
            {chain?.proofHash && (
              <p className="mt-1 truncate font-mono text-[10px] text-surface-500" title={chain.proofHash}>
                Proof {chain.proofHash}
              </p>
            )}
          </div>
        );
      })}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-surface-500">
        <span>
          {snapshot
            ? `Deposited $${snapshot.deposited} · Released $${snapshot.released} · Guardian window ${Math.round(snapshot.challengeWindow / 3600)}h${snapshot.paused ? ' · PAUSED' : ''}`
            : 'Escrow not live on Fuji. Showing the listed schedule only.'}
        </span>
        <a
          href={addressExplorerUrl(escrowAddress)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-mono text-privium-400"
        >
          Escrow {shortAddress(escrowAddress)} <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
