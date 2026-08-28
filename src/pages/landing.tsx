import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import {
  ArrowRight,
  Shield,
  Zap,
  Globe,
  Sparkles,
  Wallet,
  Bot,
  Building2,
  TrendingUp,
  FileText,
  Smartphone
} from 'lucide-react';
import { useAuth } from '../providers/auth-provider';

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
            Fractional Coastal Property Ownership on Avalanche C-Chain
          </div>

          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl leading-tight text-white">
            Fractionalize Land & Houses
            <br />
            <span className="bg-gradient-to-r from-blockacre-400 via-blue-400 to-emerald-400 bg-clip-text text-transparent">
              In Malindi & Watamu
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base sm:text-lg text-surface-400 leading-relaxed">
            Participate in high-yield Kenyan coastal real estate starting from KES 1,000. 
            Direct tokenized legal deeds, instant liquid transfers, and construction milestone-based escrows automated by verified AI Auditor Agents.
          </p>

          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link to="/signup">
              <Button size="lg" className="h-12 px-8 text-base bg-blockacre-500 hover:bg-blockacre-600 text-white font-semibold shadow-lg shadow-blockacre-500/10 active:scale-[0.98] transition-transform">
                Start Investing
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="outline" size="lg" className="h-12 px-8 text-base border-surface-800 hover:bg-surface-800 text-surface-300">
                Go to Dashboard
              </Button>
            </Link>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-xs text-surface-500 border-t border-surface-800/60 pt-8 max-w-3xl mx-auto">
            <span className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-blockacre-400" />
              Direct Property Deeds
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
              <Smartphone className="h-4 w-4 text-blockacre-400" />
              M-Pesa Remittance Bridge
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
                description: 'We divide legal property titles and land deeds into digital shares represented by custom smart contracts on Avalanche.',
                icon: Building2,
              },
              {
                title: 'Agentic Escrow Safeguard',
                description: 'Capital remains locked in stablecoin escrows and is autonomously released in batches ONLY when the AI Auditor verifies progress.',
                icon: Bot,
              },
              {
                title: 'Local Payment Integrations',
                description: 'Direct STK Push mobile bridge converting Kenyan KES remittances straight to USD stablecoins and tokenized deeds.',
                icon: Smartphone,
              },
              {
                title: '14-16% Estimated Yields',
                description: 'Coastal properties in tourist hubs Malindi and Watamu deliver high-yield vacation rental APYs and capital appreciation.',
                icon: TrendingUp,
              },
              {
                title: 'Avalanche Fuji Speed',
                description: 'Fast transaction finality, complete audit ledger tracking, and zero overhead costs compared to traditional agencies.',
                icon: Zap,
              },
              {
                title: 'Compliance Reports Vectoring',
                description: 'Our AI Agent indexes compliance certificates and county inspector progress reports to Chroma Vector DB using RAG pipelines.',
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
    </div>
  );
}