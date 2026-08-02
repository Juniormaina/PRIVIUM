import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import {
  ArrowRight,
  Shield,
  Zap,
  Globe,
  ChevronRight,
  Sparkles,
  Wallet,
  Bot,
  Users,
  FileSearch,
  CheckCircle2,
  ExternalLink,
  CircleDot,
  Clock,
  ArrowUpRight,
  Coins,
  ChevronDown,
  DollarSign,
  TrendingUp,
  Landmark,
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

  const [activeTab, setActiveTab] = useState(0);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const DEMO_TABS = [
    { id: 'treasury', label: 'Treasury Dashboard', icon: Landmark },
    { id: 'copilot', label: 'AI Co-Pilot', icon: Bot },
    { id: 'payroll', label: 'Batch Payroll', icon: Users },
    { id: 'audit', label: 'Audit Trail', icon: FileSearch },
  ] as const;

  const handleTabKeyDown = (e: React.KeyboardEvent, index: number) => {
    const tabs = DEMO_TABS.length;
    let targetIndex: number | null = null;
    if (e.key === 'ArrowRight') {
      targetIndex = (index + 1) % tabs;
    } else if (e.key === 'ArrowLeft') {
      targetIndex = (index - 1 + tabs) % tabs;
    }
    if (targetIndex !== null) {
      e.preventDefault();
      setActiveTab(targetIndex);
      document.getElementById(`demo-tab-${targetIndex}`)?.focus();
    }
  };

  const DemoAssetsCard = () => (
    <div className="rounded-xl border border-surface-700/50 bg-surface-900/60 backdrop-blur-sm p-5">
      <div className="mb-4 flex items-center justify-between">
        <h4 className="text-sm font-semibold text-surface-200">Asset Allocation</h4>
        <span className="text-xs text-surface-500">Total $2.4M</span>
      </div>
      <div className="space-y-3">
        {[
          { name: 'USDC', symbol: 'USDC', allocation: 52, amount: '$1,248,000', apy: '4.2%', color: 'bg-privium-500' },
          { name: 'Avalanche', symbol: 'AVAX', allocation: 28, amount: '$672,000', apy: '7.8%', color: 'bg-red-500' },
          { name: 'Tether', symbol: 'USDT', allocation: 15, amount: '$360,000', apy: '3.9%', color: 'bg-green-500' },
          { name: 'Liquid Staking', symbol: 'sAVAX', allocation: 5, amount: '$120,000', apy: '9.1%', color: 'bg-accent' },
        ].map((asset) => (
          <div key={asset.name} className="group rounded-lg bg-surface-950/60 p-3 transition-colors hover:bg-surface-800/50">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className={`h-2 w-2 rounded-full ${asset.color}`} />
                <span className="text-sm font-medium text-surface-200">{asset.name}</span>
                <span className="text-[10px] text-surface-500">{asset.symbol}</span>
              </div>
              <span className="text-sm text-surface-300">{asset.amount}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 flex-1">
                <div className="h-1.5 flex-1 rounded-full bg-surface-800 overflow-hidden">
                  <div className={`h-full rounded-full ${asset.color} opacity-60 transition-all duration-500`} style={{ width: `${asset.allocation}%` }} />
                </div>
                <span className="text-xs text-surface-500 w-8">{asset.allocation}%</span>
              </div>
              <span className="text-xs text-success-light ml-3">{asset.apy} APY</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const DemoYieldCard = () => (
    <div className="rounded-xl border border-surface-700/50 bg-surface-900/60 backdrop-blur-sm p-5">
      <div className="mb-4 flex items-center gap-2 text-sm text-surface-200">
        <TrendingUp className="h-4 w-4 text-privium-400" />
        Yield Overview
      </div>
      <div className="space-y-4">
        {[
          { label: 'Weighted APY', value: '5.4%', change: '+0.3%', positive: true },
          { label: 'Monthly Yield', value: '$10,800', change: '+$640', positive: true },
          { label: 'Active Strategies', value: '4', change: 'All performing', positive: true },
          { label: 'Next Rebalance', value: '3 days', change: 'Auto-optimize', positive: null },
        ].map((row) => (
          <div key={row.label} className="flex items-center justify-between">
            <span className="text-sm text-surface-400">{row.label}</span>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-surface-200">{row.value}</span>
              {row.change && (
                <span className={`text-xs ${row.positive ? 'text-success-light' : 'text-danger-light'}`}>
                  {row.change}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const DemoAiChat = () => (
    <div className="rounded-xl border border-surface-700/50 bg-surface-900/60 backdrop-blur-sm overflow-hidden">
      {/* Chat header */}
      <div className="flex items-center gap-2 border-b border-surface-700/50 px-4 py-3">
        <Bot className="h-4 w-4 text-privium-400" />
        <span className="text-sm font-medium text-surface-200">PRIVIUM AI Co-Pilot</span>
        <span className="ml-auto rounded-full bg-privium-500/10 px-2 py-0.5 text-[10px] font-medium text-privium-400">Demo</span>
      </div>
      {/* Messages */}
      <div className="space-y-4 p-4">
        {/* User query */}
        <div className="flex justify-end">
          <div className="max-w-[80%] rounded-2xl rounded-tr-sm bg-privium-500 px-4 py-3">
            <p className="text-sm text-white">Prepare $15,000 USDC batch payroll for Product Team</p>
          </div>
        </div>
        {/* AI response */}
        <div className="flex gap-3">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-surface-800 text-privium-400">
            <Bot className="h-4 w-4" />
          </div>
          <div className="max-w-[80%] space-y-3">
            <div className="rounded-2xl rounded-tl-sm border border-surface-700/50 bg-surface-800/80 px-4 py-3">
              <p className="text-sm leading-relaxed text-surface-200">
                I've prepared a batch payroll for the Product Team. Here's the breakdown:
              </p>
              <ul className="mt-2 space-y-1 text-sm text-surface-300">
                <li>• 6 recipients identified</li>
                <li>• USDC on Avalanche C-Chain</li>
                <li>• Tax withholding calculated at 22%</li>
                <li>• Gas estimated: ~0.01 AVAX</li>
              </ul>
            </div>
            {/* Staged transaction card (mock) */}
            <div className="overflow-hidden rounded-xl border border-privium-500/20 bg-surface-800/60">
              <div className="flex items-center gap-3 border-b border-surface-700/50 px-4 py-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-privium-500/10 text-privium-400">
                  <Users className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-surface-100">Product Team Monthly Payroll</p>
                  <p className="text-xs text-surface-500">Avalanche C-Chain</p>
                </div>
              </div>
              <div className="space-y-2 px-4 py-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-surface-500">Total Amount</span>
                  <span className="font-semibold text-surface-100">15,000 USDC</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-surface-500">Recipients</span>
                  <span className="text-surface-200">6</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-surface-500">Contract</span>
                  <span className="max-w-[160px] truncate font-mono text-xs text-surface-400">0x7a3d...b9f2</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-surface-500">Function</span>
                  <span className="font-mono text-xs text-privium-400">executePayroll()</span>
                </div>
              </div>
              <div className="border-t border-surface-700/50 px-4 py-3">
                <Button disabled size="sm" className="w-full cursor-not-allowed opacity-70">
                  <Wallet className="mr-1.5 h-4 w-4" />
                  Review &amp; Sign
                </Button>
              </div>
            </div>
          </div>
        </div>
        {/* Typing indicator */}
        <div className="flex items-center gap-2 text-xs text-surface-500 ml-11">
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-surface-500 [animation-delay:0ms]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-surface-500 [animation-delay:150ms]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-surface-500 [animation-delay:300ms]" />
        </div>
      </div>
    </div>
  );

  const DemoPayrollTable = () => (
    <div className="overflow-hidden rounded-xl border border-surface-700/50 bg-surface-900/60 backdrop-blur-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-surface-700/50 bg-surface-800/40">
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-surface-500">Recipient</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-surface-500">Token</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-surface-500">Gross Amount</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-surface-500">Tax (22%)</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-surface-500">Net Amount</th>
              <th className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wider text-surface-500">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-800/50">
            {[
              { name: 'alice@privium.io', token: 'USDC', gross: 4500, net: 3510 },
              { name: 'bob@privium.io', token: 'USDC', gross: 3800, net: 2964 },
              { name: 'carol@privium.io', token: 'USDC', gross: 3200, net: 2496 },
              { name: 'dave@privium.io', token: 'USDC', gross: 2200, net: 1716 },
              { name: 'eve@privium.io', token: 'USDC', gross: 1300, net: 1014 },
            ].map((row) => (
              <tr key={row.name} className="transition-colors hover:bg-surface-800/20">
                <td className="px-4 py-3 text-surface-200">{row.name}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-800 px-2 py-0.5 text-xs font-medium text-surface-300">
                    <CircleDot className="h-3 w-3 text-privium-400" />
                    {row.token}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-mono text-surface-200">${row.gross.toLocaleString()}</td>
                <td className="px-4 py-3 text-right font-mono text-surface-400">${(row.gross - row.net).toLocaleString()}</td>
                <td className="px-4 py-3 text-right font-mono text-surface-200 font-medium">${row.net.toLocaleString()}</td>
                <td className="px-4 py-3 text-center">
                  <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success-light">
                    <CheckCircle2 className="h-3 w-3" />
                    Ready
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-surface-700/50 bg-surface-800/30">
              <td className="px-4 py-3 text-sm font-semibold text-surface-200" colSpan={2}>Totals</td>
              <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-surface-100">$15,000</td>
              <td className="px-4 py-3 text-right font-mono text-sm text-surface-400">$3,300</td>
              <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-surface-100">$11,700</td>
              <td className="px-4 py-3 text-center">
                <span className="rounded-full bg-privium-500/10 px-2.5 py-1 text-xs font-medium text-privium-400">
                  5 ready
                </span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="border-t border-surface-700/50 px-4 py-3 flex items-center justify-between">
        <span className="text-xs text-surface-500">All recipients verified on Avalanche C-Chain</span>
        <Button variant="outline" size="sm" disabled className="opacity-70 cursor-not-allowed">
          <Wallet className="mr-1.5 h-3.5 w-3.5" />
          Batch Sign
        </Button>
      </div>
    </div>
  );

  const DemoAuditTable = () => (
    <div className="overflow-hidden rounded-xl border border-surface-700/50 bg-surface-900/60 backdrop-blur-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-surface-700/50 bg-surface-800/40">
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-surface-500">Tx Hash</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-surface-500">Type</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-surface-500">Amount</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-surface-500">From</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-surface-500">To</th>
              <th className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wider text-surface-500">Finality</th>
              <th className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wider text-surface-500">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-800/50">
            {[
              { hash: '0x7a3d...b9f2', type: 'Payroll', amount: '+$15,000 USDC', from: 'Treasury Vault', to: 'Payroll Pool', finality: '1.2s', status: 'confirmed' },
              { hash: '0x4e8f...c1a3', type: 'Transfer', amount: '+$500,000 USDC', from: 'Exchange Wallet', to: 'Treasury Vault', finality: '0.8s', status: 'confirmed' },
              { hash: '0x2b1d...f7e9', type: 'Swap', amount: '250 AVAX', from: 'Treasury Vault', to: 'DEX Router', finality: '1.5s', status: 'confirmed' },
              { hash: '0x9c5a...d4b8', type: 'Yield', amount: '+$1,240 USDC', from: 'Aave Pool', to: 'Treasury Vault', finality: '0.9s', status: 'confirmed' },
              { hash: '0x6f3e...a2c7', type: 'Approval', amount: 'Multi-sig', from: '3/5 Signers', to: 'Payroll Disburser', finality: '1.1s', status: 'pending' },
            ].map((tx) => (
              <tr key={tx.hash} className="transition-colors hover:bg-surface-800/20">
                <td className="px-4 py-3">
                  <a
                    href={`https://snowtrace.io/tx/${tx.hash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-xs text-privium-400 transition-colors hover:text-privium-300"
                  >
                    {tx.hash}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-surface-800 px-2 py-0.5 text-xs text-surface-300">{tx.type}</span>
                </td>
                <td className="px-4 py-3 text-right font-mono text-sm text-surface-200">{tx.amount}</td>
                <td className="px-4 py-3 text-surface-400">{tx.from}</td>
                <td className="px-4 py-3 text-surface-400">{tx.to}</td>
                <td className="px-4 py-3 text-center">
                  <span className="inline-flex items-center gap-1 text-xs text-success-light">
                    <Clock className="h-3 w-3" />
                    {tx.finality}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  {tx.status === 'confirmed' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success-light">
                      <CheckCircle2 className="h-3 w-3" />
                      Confirmed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning-light">
                      <Clock className="h-3 w-3" />
                      Pending
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="border-t border-surface-700/50 px-4 py-3">
        <p className="text-xs text-surface-500">
          All transactions recorded on Avalanche C-Chain &middot; Block finality &lt; 2s
        </p>
      </div>
    </div>
  );

  const DemoTabBar = () => (
    <div
      className="flex gap-1 overflow-x-auto rounded-xl border border-surface-800 bg-surface-900/60 p-1.5 backdrop-blur-sm scrollbar-none [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      role="tablist"
      aria-label="PRIVIUM Demo Tabs"
    >
      {DEMO_TABS.map((tab, i) => {
        const Icon = tab.icon;
        const isActive = activeTab === i;
        return (
          <button
            key={tab.id}
            id={`demo-tab-${i}`}
            role="tab"
            aria-selected={isActive}
            aria-controls={`demo-panel-${i}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => setActiveTab(i)}
            onKeyDown={(e) => handleTabKeyDown(e, i)}
            className={`relative flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-privium-500/50 ${
              isActive
                ? 'bg-surface-800 text-surface-100 shadow-sm'
                : 'text-surface-400 hover:text-surface-200 hover:bg-surface-800/40'
            }`}
          >
            {isActive && (
              <span className="absolute inset-0 rounded-lg border border-surface-700/60" />
            )}
            <Icon className={`h-4 w-4 ${isActive ? 'text-privium-400' : ''}`} />
            {tab.label}
          </button>
        );
      })}
    </div>
  );

  const DemoTabContent = () => {
    const isActive = (i: number) => activeTab === i;

    return (
      <>
        {/* Treasury Dashboard */}
        <div
          id="demo-panel-0"
          role="tabpanel"
          aria-labelledby="demo-tab-0"
          hidden={!isActive(0)}
          className="focus-visible:outline-none"
        >
          {isActive(0) && (
            <div className="space-y-6">
              {/* Total balance hero */}
              <div className="rounded-xl border border-surface-700/50 bg-gradient-to-br from-surface-900 via-surface-900 to-privium-900/30 p-6 backdrop-blur-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-surface-500 mb-1">Total Treasury Balance</p>
                    <p className="text-4xl font-bold text-surface-100">$2,400,000</p>
                    <p className="mt-1 flex items-center gap-1 text-sm text-success-light">
                      <TrendingUp className="h-3.5 w-3.5" />
                      +$12,400 (0.52%) this month
                    </p>
                  </div>
                  <div className="hidden sm:flex items-center gap-2 rounded-lg bg-surface-800/50 px-3 py-2">
                    <DollarSign className="h-4 w-4 text-privium-400" />
                    <span className="text-xs text-surface-400">All assets</span>
                    <ChevronDown className="h-3 w-3 text-surface-500" />
                  </div>
                </div>
                <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    { label: 'USDC Balance', value: '$1.25M', sub: '52% of portfolio', color: 'text-privium-400' },
                    { label: 'AVAX Balance', value: '4,200', sub: '~$672K', color: 'text-red-400' },
                    { label: 'Active Yield', value: '5.4%', sub: 'Weighted APY', color: 'text-success-light' },
                    { label: 'Pending Tx', value: '3', sub: 'Awaiting finality', color: 'text-warning-light' },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-lg bg-surface-950/60 p-3">
                      <p className="text-[10px] font-medium uppercase tracking-wider text-surface-500">{stat.label}</p>
                      <p className={`mt-1 text-lg font-semibold ${stat.color}`}>{stat.value}</p>
                      <p className="text-xs text-surface-500">{stat.sub}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <DemoAssetsCard />
                <DemoYieldCard />
              </div>
            </div>
          )}
        </div>

        {/* AI Co-Pilot */}
        <div
          id="demo-panel-1"
          role="tabpanel"
          aria-labelledby="demo-tab-1"
          hidden={!isActive(1)}
          className="focus-visible:outline-none"
        >
          {isActive(1) && <DemoAiChat />}
        </div>

        {/* Batch Payroll */}
        <div
          id="demo-panel-2"
          role="tabpanel"
          aria-labelledby="demo-tab-2"
          hidden={!isActive(2)}
          className="focus-visible:outline-none"
        >
          {isActive(2) && <DemoPayrollTable />}
        </div>

        {/* Audit Trail */}
        <div
          id="demo-panel-3"
          role="tabpanel"
          aria-labelledby="demo-tab-3"
          hidden={!isActive(3)}
          className="focus-visible:outline-none"
        >
          {isActive(3) && <DemoAuditTable />}
        </div>
      </>
    );
  };

  return (
    <div className="min-h-screen bg-surface-950 text-surface-100">
      {/* Nav */}
      <header className="fixed top-0 left-0 right-0 z-50 border-b border-surface-800/50 bg-surface-950/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <img src="/privium.svg" alt="PRIVIUM" className="h-8 w-8" />
            <div className="flex flex-col">
              <span className="text-sm font-semibold tracking-wide text-surface-100">PRIVIUM</span>
              <span className="text-[10px] text-surface-500">Enterprise Treasury</span>
            </div>
          </div>
          <nav className="hidden items-center gap-8 md:flex">
            <button onClick={() => scrollTo('features')} className="text-sm text-surface-400 hover:text-surface-100 transition-colors">Features</button>
            <button onClick={() => scrollTo('demo')} className="text-sm text-surface-400 hover:text-surface-100 transition-colors">Demo</button>
            <button onClick={() => scrollTo('security')} className="text-sm text-surface-400 hover:text-surface-100 transition-colors">Security</button>
          </nav>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="text-sm font-medium text-surface-300 hover:text-surface-100 transition-colors px-3 py-2"
            >
              Sign in
            </Link>
            <Link to="/signup">
              <Button className="text-sm">
                Get started
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 pt-16">
        {/* Background glow */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/2 top-1/3 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-privium-500/10 blur-[120px]" />
          <div className="absolute right-0 top-0 h-[400px] w-[400px] rounded-full bg-privium-400/5 blur-[100px]" />
          <div className="absolute bottom-0 left-0 h-[300px] w-[300px] rounded-full bg-accent/5 blur-[80px]" />
        </div>

        {/* Grid overlay */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255,255,255,.1) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,.1) 1px, transparent 1px)
            `,
            backgroundSize: '60px 60px',
          }}
        />

        <div className="relative z-10 mx-auto max-w-5xl text-center">
          {/* Logo */}
          <div className="mb-8 inline-flex items-center justify-center">
            <div className="relative">
              <div className="absolute inset-0 rounded-2xl bg-privium-500/20 blur-xl" />
              <img src="/privium.svg" alt="PRIVIUM" className="relative h-20 w-20" />
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-privium-500/20 bg-privium-500/10 px-4 py-1.5 text-xs font-medium text-privium-400 mb-6">
            <Sparkles className="h-3.5 w-3.5" />
            Powered by Avalanche Blockchain
          </div>

          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
            <span className="bg-gradient-to-br from-surface-100 via-surface-200 to-surface-400 bg-clip-text text-transparent">
              Enterprise Treasury
            </span>
            <br />
            <span className="bg-gradient-to-r from-privium-400 via-privium-300 to-accent bg-clip-text text-transparent">
              & Payroll on Avalanche
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-lg text-surface-400">
            Manage your organization's treasury, process payroll in crypto and fiat,
            and maintain full audit compliance — all secured by the Avalanche blockchain.
          </p>

          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link to="/signup">
              <Button size="lg" className="h-12 px-8 text-base">
                Start free trial
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="outline" size="lg" className="h-12 px-8 text-base">
                Sign in to dashboard
              </Button>
            </Link>
          </div>

          <div className="mt-8 flex items-center justify-center gap-8 text-xs text-surface-500">
            <span className="flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-privium-400" />
              SOC 2 Compliant
            </span>
            <span className="flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5 text-privium-400" />
              Real-time settlements
            </span>
            <span className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-privium-400" />
              Multi-chain support
            </span>
          </div>
        </div>

        {/* Scroll indicator */}
        <button
          onClick={() => scrollTo('features')}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce text-surface-500 hover:text-surface-300 transition-colors"
          aria-label="Scroll to features"
        >
          <ChevronRight className="h-6 w-6 rotate-90" />
        </button>
      </section>

      {/* Features */}
      <section id="features" className="relative px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="text-center">
            <h2 className="text-3xl font-bold sm:text-4xl">
              <span className="bg-gradient-to-r from-surface-100 to-surface-300 bg-clip-text text-transparent">
                Everything you need to scale
              </span>
            </h2>
            <p className="mt-4 text-lg text-surface-400">
              Enterprise-grade tools for modern treasury management
            </p>
          </div>

          <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                title: 'Multi-account Treasury',
                description: 'Manage operating, reserve, payroll pool, and treasury vault accounts with granular controls and real-time balances.',
                icon: Shield,
              },
              {
                title: 'Automated Payroll',
                description: 'Process payroll across crypto and fiat with automated scheduling, tax calculations, and compliance reporting.',
                icon: Zap,
              },
              {
                title: 'Blockchain Security',
                description: 'All transactions secured and verified on Avalanche with full on-chain audit trail and multi-sig approvals.',
                icon: Globe,
              },
              {
                title: 'Real-time Analytics',
                description: 'Live dashboards with transaction monitoring, cash flow forecasting, and portfolio performance tracking.',
                icon: Sparkles,
              },
              {
                title: 'Team Management',
                description: 'Role-based access controls, approval workflows, and activity logs for complete governance.',
                icon: Shield,
              },
              {
                title: 'Compliance Ready',
                description: 'Built-in compliance tools with automated reporting, audit logs, and regulatory framework support.',
                icon: Zap,
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className="group rounded-xl border border-surface-800 bg-surface-900/50 p-6 transition-all duration-300 hover:border-privium-500/30 hover:bg-surface-900 hover:shadow-lg hover:shadow-privium-500/5"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-privium-500/10 text-privium-400 mb-4 group-hover:bg-privium-500/20 transition-colors">
                  <feature.icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-semibold text-surface-200">{feature.title}</h3>
                <p className="mt-2 text-sm text-surface-400 leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Demo Section */}
      <section id="demo" className="relative border-t border-surface-800/50 px-4 py-24 sm:px-6 lg:px-8">
        {/* Subtle background glow */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/3 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-privium-500/5 blur-[100px]" />
        </div>

        <div className="mx-auto max-w-6xl relative">
          {/* Section Header */}
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 rounded-full border border-privium-500/20 bg-privium-500/10 px-4 py-1.5 text-xs font-medium text-privium-400 mb-4">
              <Sparkles className="h-3.5 w-3.5" />
              Interactive Demo
            </div>
            <h2 className="text-3xl font-bold sm:text-4xl">
              <span className="bg-gradient-to-r from-surface-100 to-surface-300 bg-clip-text text-transparent">
                Experience PRIVIUM in Action
              </span>
            </h2>
            <p className="mt-4 text-lg text-surface-400 max-w-2xl mx-auto">
              Explore how PRIVIUM simplifies enterprise treasury, automated payroll, and AI-assisted execution on Avalanche.
            </p>
          </div>

          {/* Tab Bar — horizontal scroll on mobile */}
          <DemoTabBar />

          {/* Tab Content */}
          <div className="mt-8">
            <DemoTabContent />
          </div>
        </div>
      </section>

      {/* Security Section */}
      <section id="security" className="relative border-t border-surface-800/50 px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="grid gap-12 lg:grid-cols-2 lg:gap-16 items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-privium-500/20 bg-privium-500/10 px-3 py-1 text-xs font-medium text-privium-400 mb-4">
                <Shield className="h-3 w-3" />
                Enterprise Security
              </div>
              <h2 className="text-3xl font-bold sm:text-4xl">
                <span className="bg-gradient-to-r from-surface-100 to-surface-300 bg-clip-text text-transparent">
                  Built on Avalanche
                </span>
              </h2>
              <p className="mt-4 text-surface-400 leading-relaxed">
                PRIVIUM leverages the Avalanche blockchain for sub-second transaction finality,
                low fees, and enterprise-grade security. Every treasury operation is recorded
                on-chain with immutable audit trails.
              </p>
              <ul className="mt-6 space-y-3">
                {[
                  'Multi-signature approval workflows',
                  'End-to-end encryption for all data',
                  'SOC 2 Type II certified infrastructure',
                  'Real-time fraud detection & monitoring',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-surface-300">
                    <ChevronRight className="mt-0.5 h-4 w-4 flex-shrink-0 text-privium-400" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="relative">
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-privium-500/20 to-accent/10 blur-3xl" />
              <div className="relative rounded-2xl border border-surface-800 bg-surface-900/80 p-6 backdrop-blur-sm">
                <div className="mb-4 flex items-center gap-3">
                  <img src="/privium.svg" alt="" className="h-8 w-8" />
                  <div>
                    <div className="text-sm font-semibold text-surface-200">Network Status</div>
                    <div className="text-xs text-surface-500">Avalanche C-Chain</div>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-lg bg-surface-950 px-3 py-2 text-sm">
                    <span className="text-surface-400">Block Height</span>
                    <span className="font-mono text-surface-200">24,891,423</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-surface-950 px-3 py-2 text-sm">
                    <span className="text-surface-400">Finality</span>
                    <span className="flex items-center gap-1.5 text-green-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-green-400" />
                      &lt; 2s
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-surface-950 px-3 py-2 text-sm">
                    <span className="text-surface-400">Validators</span>
                    <span className="text-surface-200">1,426</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-surface-950 px-3 py-2 text-sm">
                    <span className="text-surface-400">TPS</span>
                    <span className="text-surface-200">4,500</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section id="cta" className="relative border-t border-surface-800/50 px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center justify-center mb-6">
            <img src="/privium.svg" alt="PRIVIUM" className="h-14 w-14" />
          </div>
          <h2 className="text-3xl font-bold sm:text-4xl">
            <span className="bg-gradient-to-r from-surface-100 to-surface-300 bg-clip-text text-transparent">
              Ready to transform your treasury?
            </span>
          </h2>
          <p className="mt-4 text-lg text-surface-400">
            Join leading enterprises managing billions in assets on PRIVIUM.
            Start your free trial today — no credit card required.
          </p>
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link to="/signup">
              <Button size="lg" className="h-12 px-8 text-base">
                Start free trial
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="outline" size="lg" className="h-12 px-8 text-base">
                Sign in
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-surface-800/50 px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="flex items-center gap-3">
              <img src="/privium.svg" alt="PRIVIUM" className="h-7 w-7" />
              <span className="text-sm font-semibold text-surface-300">PRIVIUM</span>
            </div>
            <div className="flex items-center gap-6 text-xs text-surface-500">
              <span>Enterprise Treasury Platform</span>
              <span className="hidden sm:inline">&middot;</span>
              <span>&copy; 2025 PRIVIUM. All rights reserved.</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}