import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import {
  ArrowRight,
  Shield,
  Zap,
  Sparkles,
  Wallet,
  Bot,
  Building2,
  FileText,
} from 'lucide-react';
import { useAuth } from '../providers/auth-provider';
import { PROPERTIES_LIST } from '../lib/properties';
import { FUJI } from '../lib/fuji';
import { WalletSignInButton } from '../components/wallet-sign-in-button';

export default function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-surface-950 text-surface-100 font-sans">
      {/* Navigation */}
      <header className="fixed top-0 left-0 right-0 z-50 border-b border-surface-800/50 bg-surface-950/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Building2 className="h-8 w-8 text-blockacre-500" />
            <div className="flex flex-col">
              <span className="text-sm font-semibold tracking-wide text-surface-100">BlockAcre</span>
              <span className="text-[10px] text-surface-500">Fractional Real Estate</span>
            </div>
          </div>
          <nav className="hidden items-center gap-8 md:flex">
            <button onClick={() => scrollTo('features')} className="text-sm text-surface-400 hover:text-surface-100 transition-colors cursor-pointer">Features</button>
            <button onClick={() => scrollTo('escrow')} className="text-sm text-surface-400 hover:text-surface-100 transition-colors cursor-pointer">Agentic Escrow</button>
            <button onClick={() => scrollTo('properties')} className="text-sm text-surface-400 hover:text-surface-100 transition-colors cursor-pointer">Coastal Properties</button>
          </nav>
          <div className="flex items-center gap-3">
            <WalletSignInButton label="Connect wallet" size="sm" className="hidden sm:inline-flex" />
            <Link
              to="/login"
              className="text-sm font-medium text-surface-300 hover:text-surface-100 transition-colors px-3 py-2"
            >
              Sign in
            </Link>
            <Link to="/signup">
              <Button className="text-sm bg-blockacre-500 hover:bg-blockacre-600 text-white font-semibold">
                Get started
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 pt-16">
        {/* Background glow */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/2 top-1/3 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blockacre-500/10 blur-[120px]" />
          <div className="absolute right-0 top-0 h-[400px] w-[400px] rounded-full bg-blockacre-400/5 blur-[100px]" />
          <div className="absolute bottom-0 left-0 h-[300px] w-[300px] rounded-full bg-emerald-500/5 blur-[80px]" />
        </div>

        {/* Grid overlay */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.02]"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255,255,255,.1) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,.1) 1px, transparent 1px)
            `,
            backgroundSize: '60px 60px',
          }}
        />

        <div className="relative z-10 mx-auto max-w-5xl text-center px-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-blockacre-500/20 bg-blockacre-500/10 px-4 py-1.5 text-xs font-medium text-blockacre-400 mb-6">
            <Sparkles className="h-3.5 w-3.5 text-blockacre-400" />
            Fractional Kilifi property on Avalanche Fuji (testnet)
          </div>

          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl leading-tight text-white">
            Fractionalize Land & Houses
            <br />
            <span className="bg-gradient-to-r from-blockacre-400 via-blue-400 to-emerald-400 bg-clip-text text-transparent">
              In Malindi & Watamu
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base sm:text-lg text-surface-400 leading-relaxed">
            Buy from about KES 1,000 (min 10 mUSDC on Fuji). Deed shares mint to your wallet.
            Construction funds stay in escrow until an auditor verifies a milestone — then the agent signs the release.
          </p>

          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <WalletSignInButton
              variant="default"
              label="Sign in with wallet"
              className="h-12 px-8 text-base bg-blockacre-500 hover:bg-blockacre-600 text-white font-semibold shadow-lg shadow-blockacre-500/10"
            />
            <Link to="/signup">
              <Button size="lg" className="h-12 px-8 text-base bg-blockacre-500 hover:bg-blockacre-600 text-white font-semibold shadow-lg shadow-blockacre-500/10 active:scale-[0.98] transition-transform">
                Start with email
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-xs text-surface-500 border-t border-surface-800/60 pt-8 max-w-3xl mx-auto">
            <span className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-blockacre-400" />
              On-chain deed shares
            </span>
            <span className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-blockacre-400" />
              Sub-second Settlement
            </span>
            <span className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-blockacre-400" />
              AI Agent Auditor
            </span>
            <span className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-blockacre-400" />
              Core Wallet on Fuji
            </span>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="relative px-4 py-24 border-t border-surface-800/40 bg-surface-950/50">
        <div className="mx-auto max-w-7xl px-4">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl font-bold sm:text-4xl text-white">
              Revolutionizing Real Estate Governance
            </h2>
            <p className="mt-4 text-base text-surface-400">
              Removing the trust deficit in real estate investments with clean cryptographically secure contracts and autonomous auditor verification.
            </p>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                title: 'Fractional On-Chain Deeds',
                description: 'Each listing has its own ERC-20 deed contract on Fuji. Shares mint to the wallet that deposited mUSDC — they are not a registered Kenyan title.',
                icon: Building2,
              },
              {
                title: 'Agentic Escrow Safeguard',
                description: 'Capital stays locked in the milestone escrow and is released only when the auditor agent verifies progress and signs on-chain.',
                icon: Bot,
              },
              {
                title: 'Wallet-signed settlement',
                description: 'Approve mUSDC and deposit to escrow from Core or MetaMask on Avalanche Fuji. Deed shares mint to the same wallet.',
                icon: Wallet,
              },
              {
                title: 'From KES 1,000',
                description: 'Minimum ticket is 10 mUSDC on Fuji (~KES 1,000). No advertised APY — there is no rental distribution product yet.',
                icon: Sparkles,
              },
              {
                title: 'Avalanche Fuji Speed',
                description: 'Testnet finality and a public audit ledger on testnet Snowtrace. Not mainnet, not real KES settlement.',
                icon: Zap,
              },
              {
                title: 'Milestone documents',
                description: 'The auditor checks construction progress reports and inspector notes before it can call releaseMilestone.',
                icon: FileText,
              },
            ].map((feature, i) => (
              <div
                key={i}
                className="group rounded-xl border border-surface-800 bg-surface-900/30 p-6 transition-all duration-300 hover:border-blockacre-500/30 hover:bg-surface-900/60 hover:shadow-lg"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blockacre-500/10 text-blockacre-400 mb-4 group-hover:bg-blockacre-500/20 transition-colors">
                  <feature.icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-semibold text-surface-200">{feature.title}</h3>
                <p className="mt-2 text-sm text-surface-400 leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Agentic Escrow */}
      <section id="escrow" className="relative px-4 py-24 border-t border-surface-800/40">
        <div className="mx-auto max-w-7xl px-4">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-blockacre-400">Agentic Escrow</p>
              <h2 className="mt-3 text-3xl font-bold sm:text-4xl text-white">
                Construction funds move only after a verified milestone
              </h2>
              <p className="mt-4 text-base text-surface-400 leading-relaxed">
                Investor mUSDC is deposited into <code className="text-surface-300">AgenticMilestoneEscrow</code> on {FUJI.name}.
                The chat assistant explains status. Only the auditor agent wallet can call <code className="text-surface-300">releaseMilestone</code>.
                3% of each release goes to the contract owner.
              </p>
            </div>
            <ol className="space-y-4">
              {[
                { step: '1', title: 'Deposit', body: 'You approve mUSDC and deposit to escrow from Core or MetaMask on Fuji.' },
                { step: '2', title: 'Deed mint', body: 'The minter edge function mints deed shares to the same wallet after the deposit is confirmed.' },
                { step: '3', title: 'Audit', body: 'The auditor checks the milestone report and inspector notes. This chat cannot sign a release.' },
                { step: '4', title: 'Release', body: 'If the checklist passes, the agent signs on-chain. Funds go to the developer minus the 3% owner fee.' },
              ].map((item) => (
                <li key={item.step} className="flex gap-4 rounded-xl border border-surface-800 bg-surface-900/30 p-4">
                  <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-blockacre-500/10 text-sm font-semibold text-blockacre-400">
                    {item.step}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-surface-100">{item.title}</h3>
                    <p className="mt-1 text-sm text-surface-400">{item.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Coastal properties */}
      <section id="properties" className="relative px-4 py-24 border-t border-surface-800/40 bg-surface-950/50">
        <div className="mx-auto max-w-7xl px-4">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl font-bold sm:text-4xl text-white">Coastal listings</h2>
            <p className="mt-4 text-base text-surface-400">
              Four Kilifi properties, each with its own deed contract. Buys settle on Fuji testnet, not Kenyan title registries.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            {PROPERTIES_LIST.map((prop) => (
              <Link
                key={prop.id}
                to={`/properties/${prop.id}`}
                className="overflow-hidden rounded-xl border border-surface-800 bg-surface-900/30 hover:border-blockacre-500/40 block"
              >
                <div className="h-24 relative" style={{ background: prop.image }}>
                  <div className="absolute inset-0 bg-gradient-to-t from-surface-950/80 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                    <span className="text-xs font-medium text-white/80">{prop.symbol}</span>
                    <span className="text-xs text-white/70">from {prop.minUsdc} mUSDC</span>
                  </div>
                </div>
                <div className="p-5">
                  <h3 className="text-lg font-semibold text-surface-100">{prop.name}</h3>
                  <p className="mt-1 text-sm text-surface-400">{prop.location}</p>
                  <p className="mt-3 text-xs text-surface-500">{prop.milestones[0]?.title}</p>
                </div>
              </Link>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link to="/signup">
              <Button className="bg-blockacre-500 hover:bg-blockacre-600 text-white font-semibold">
                Open the Hub
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}