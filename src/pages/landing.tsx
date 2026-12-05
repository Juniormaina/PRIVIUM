import { PropertyPhoto } from '../components/property-photo';
import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { buttonVariants } from '../components/ui/button';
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
      <a href="#main" className="skip-link">Skip to content</a>
      {/* Navigation */}
      <header className="fixed top-0 left-0 right-0 z-50 border-b border-surface-800/50 bg-surface-950/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="/" className="flex items-center gap-3 rounded-lg">
            <Building2 className="h-8 w-8 text-privium-500" aria-hidden="true" />
            <div className="flex flex-col">
              <span className="text-sm font-semibold tracking-wide text-surface-100">BlockAcre</span>
              <span className="hidden text-[10px] text-surface-500 sm:block">Fractional Real Estate</span>
            </div>
          </a>
          <nav aria-label="Sections" className="hidden items-center gap-8 md:flex">
            <a href="#features" className="text-sm text-surface-400 hover:text-surface-100 transition-colors">Features</a>
            <a href="#escrow" className="text-sm text-surface-400 hover:text-surface-100 transition-colors">Agentic Escrow</a>
            <a href="#properties" className="text-sm text-surface-400 hover:text-surface-100 transition-colors">Coastal Properties</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="text-sm font-medium text-surface-300 hover:text-surface-100 transition-colors px-3 py-2 whitespace-nowrap shrink-0"
            >
              <span className="sm:hidden">Sign in</span>
              <span className="hidden sm:inline">Email sign in</span>
            </Link>
            <WalletSignInButton label="Connect wallet" size="sm" />
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="outline-none">
      {/* Hero Section */}
      <section aria-labelledby="hero-title" className="relative overflow-hidden px-4 pb-16 pt-28 sm:pt-32 lg:pb-24">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute -left-32 top-10 h-[420px] w-[420px] rounded-full bg-privium-500/15 blur-[110px]" />
          <div className="absolute -right-24 bottom-0 h-[360px] w-[360px] rounded-full bg-accent/15 blur-[110px]" />
        </div>

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="text-center lg:text-left">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-privium-500/25 bg-privium-500/10 px-4 py-1.5 text-xs font-medium text-privium-400">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Fractional Kilifi property on Avalanche Fuji (testnet)
            </p>

            <h1 id="hero-title" className="text-4xl font-semibold leading-[1.08] tracking-tight text-surface-100 sm:text-5xl lg:text-6xl">
              Own a share of the
              <span className="block bg-gradient-to-r from-privium-400 via-accent to-privium-300 bg-clip-text text-transparent">
                Swahili coast
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-surface-400 sm:text-lg lg:mx-0">
              Buy land and houses in Malindi and Watamu from about KES 1,000 (min 10 mUSDC on Fuji). Deed shares mint to your wallet.
              Construction money stays in escrow until an auditor verifies each milestone and a human guardian lets it through.
            </p>

            <div className="mt-10 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center lg:justify-start">
              <WalletSignInButton
                variant="default"
                label="Connect Core or MetaMask"
                className="h-12 px-8 text-base bg-privium-500 hover:bg-privium-600 text-white font-semibold shadow-lg shadow-privium-500/20"
              />
              <button
                type="button"
                onClick={() => scrollTo('properties')}
                className="inline-flex h-12 items-center justify-center rounded-lg border border-surface-700 px-8 text-base text-surface-200 transition-colors hover:bg-surface-800"
              >
                Browse listings
              </button>
            </div>

            <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-surface-800 pt-8 text-sm text-surface-400 sm:flex sm:flex-wrap sm:justify-center lg:justify-start">
              {[
                { icon: Shield, label: 'On-chain deed shares' },
                { icon: Bot, label: 'AI auditor + human guardian' },
                { icon: Zap, label: 'Sub-second settlement' },
                { icon: Wallet, label: 'Core or MetaMask' },
              ].map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0 text-privium-400" aria-hidden="true" />
                  {label}
                </li>
              ))}
            </ul>
          </div>

          {/* Photo collage */}
          <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
            <PropertyPhoto
              property={PROPERTIES_LIST[1]}
              priority
              showCredit
              sizes="(min-width: 1024px) 45vw, 100vw"
              className="h-72 rounded-3xl shadow-2xl shadow-privium-900/20 ring-1 ring-surface-800 sm:h-96 lg:h-[30rem]"
            />
            <PropertyPhoto
              property={PROPERTIES_LIST[3]}
              sizes="240px"
              className="absolute -bottom-8 -left-6 hidden h-40 w-56 rounded-2xl border-4 border-surface-950 shadow-xl sm:block"
            />
            <div className="absolute -right-2 -top-4 rounded-2xl border border-surface-800 bg-surface-900/95 px-4 py-3 shadow-xl backdrop-blur sm:-right-6">
              <p className="text-[11px] font-medium uppercase tracking-wide text-surface-500">Per verified milestone</p>
              <p className="mt-0.5 font-display text-2xl font-semibold text-surface-100">
                97% <span className="text-sm font-normal text-surface-400">to the builder</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="relative px-4 py-24 border-t border-surface-800/40 bg-surface-950/50">
        <div className="mx-auto max-w-7xl px-4">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl font-semibold sm:text-4xl text-surface-100">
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
                description: 'The auditor checks construction progress reports and inspector notes before it can approve a milestone. A human guardian can still veto.',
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
              <h2 className="mt-3 text-3xl font-semibold sm:text-4xl text-surface-100">
                Construction funds move only after a verified milestone
              </h2>
              <p className="mt-4 text-base text-surface-400 leading-relaxed">
                Each property has its own <code className="text-surface-300">AgenticMilestoneEscrow</code> on {FUJI.name} with an on-chain milestone schedule.
                The auditor agent can only <em>approve</em> a milestone. A human guardian has a challenge window to veto before funds move,
                so no single key can release money. 3% of each release is the platform fee.
              </p>
            </div>
            <ol className="space-y-4">
              {[
                { step: '1', title: 'Deposit', body: 'You approve mUSDC and deposit to escrow from Core or MetaMask on Fuji.' },
                { step: '2', title: 'Deed mint', body: 'The minter verifies your deposit on-chain, then mints deed shares to the same wallet. Each deposit mints once.' },
                { step: '3', title: 'Audit + guardian window', body: 'The auditor approves the next milestone if the checklist passes. A guardian can veto during the window.' },
                { step: '4', title: 'Release', body: 'After the window, anyone can release it. 97% goes to the developer, whose workspace pays contractors from it.' },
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
            <h2 className="text-3xl font-semibold sm:text-4xl text-surface-100">Coastal listings</h2>
            <p className="mt-4 text-base text-surface-400">
              Four Kilifi properties, each with its own deed contract. Buys settle on Fuji testnet, not Kenyan title registries.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            {PROPERTIES_LIST.map((prop) => (
              <Link
                key={prop.id}
                to={`/properties/${prop.id}`}
                className="overflow-hidden rounded-xl border border-surface-800 bg-surface-900/30 hover:border-privium-500/40 hover:shadow-lg block transition-shadow focus-visible:outline-2"
              >
                <PropertyPhoto property={prop} sizes="(min-width: 640px) 45vw, 100vw" className="h-44 sm:h-48">
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                    <span className="text-xs font-medium text-white">{prop.symbol}</span>
                    <span className="text-xs text-white/90">from {prop.minUsdc} mUSDC</span>
                  </div>
                </PropertyPhoto>
                <div className="p-5">
                  <h3 className="text-lg font-semibold text-surface-100">{prop.name}</h3>
                  <p className="mt-1 text-sm text-surface-400">{prop.location}</p>
                  <p className="mt-3 text-xs text-surface-500">{prop.milestones[0]?.title}</p>
                  <span className="mt-4 inline-flex text-sm font-medium text-blockacre-400">View listing →</span>
                </div>
              </Link>
            ))}
          </div>
          <p className="mt-6 text-center text-xs text-surface-500">
            Photos are illustrative views of the Kilifi coast from Unsplash, not the listed sites.
          </p>
          <div className="mt-10 text-center">
            <Link to="/login" className={buttonVariants({ className: 'font-semibold' })}>
              Sign in to buy
              <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
      </main>

      <footer className="border-t border-surface-800 px-4 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-xs text-surface-500 sm:flex-row">
          <p>BlockAcre · investor app · PRIVIUM · developer workspace</p>
          <p>Avalanche Fuji testnet. Not an offer of securities or a Kenyan land title.</p>
        </div>
      </footer>
    </div>
  );
}