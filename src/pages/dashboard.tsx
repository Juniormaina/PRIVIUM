import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../providers/auth-provider';
import { AppShell } from '../components/layout/app-shell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Skeleton } from '../components/ui/skeleton';
import { BrowserProvider, Contract, formatUnits, parseUnits } from 'ethers';
import { ON_CHAIN_DEED_LOG_ABI, AGENTIC_MILESTONE_ESCROW_ABI, ERC20_ABI } from '../lib/abis';
import { PROPERTY_DATA } from '../lib/properties';
import {
  Building2,
  TrendingUp,
  Wallet,
  Coins,
  Send,
  Loader2,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle,
  FileText,
  AlertTriangle,
  Smartphone,
  Check,
  Play,
  RotateCcw
} from 'lucide-react';

// ──────────────── Constants & Metadata ────────────────
const KES_TO_USD = 0.0077; // 1 KES = 0.0077 USD (approx)

interface AgentLog {
  timestamp: string;
  type: string;
  status: string;
  message: string;
  details: {
    contract_address?: string;
    amount_usdc?: string;
    proof_hash?: string;
    tx_hash?: string;
    source?: string;
    snippet?: string;
  };
}

export default function DashboardPage() {
  const { session } = useAuth();
  const [walletConnected, setWalletConnected] = useState(false);
  const [userAddress, setUserAddress] = useState('');
  const [avaxBalance, setAvaxBalance] = useState('0.00');
  const [tokenBalances, setTokenBalances] = useState<Record<string, string>>({
    'BA-MAL': '0.00',
    'BA-WAT': '0.00',
    'USDC': '0.00'
  });
  
  // M-Pesa Form State
  const [selectedProperty, setSelectedProperty] = useState<keyof typeof PROPERTY_DATA>('malindi');
  const [phoneNumber, setPhoneNumber] = useState('0712345678');
  const [kesAmount, setKesAmount] = useState('5000');
  
  // Payment Simulation states
  const [paymentStep, setPaymentStep] = useState<'idle' | 'sending_stk' | 'waiting_pin' | 'minting' | 'success' | 'error'>('idle');
  const [stkTxHash, setStkTxHash] = useState('');
  const [mintedAmount, setMintedAmount] = useState('0');

  // Escrow milestone states
  const [escrowDeposited, setEscrowDeposited] = useState('25000.00'); // Mock default USDC
  const [escrowReleased, setEscrowReleased] = useState('0.00');
  const [escrowStatus, setEscrowStatus] = useState<'locked' | 'releasing' | 'released'>('locked');
  const [releaseTxHash, setReleaseTxHash] = useState('');
  const [releaseProof, setReleaseProof] = useState('');

  // Agent logs state
  const [agentLogs, setAgentLogs] = useState<AgentLog[]>([]);
  const [isAuditing, setIsAuditing] = useState(false);

  // Load balances from local storage to persist mock deposits in simulation mode
  useEffect(() => {
    const savedBal = localStorage.getItem('blockacre_balances');
    if (savedBal) {
      try {
        setTokenBalances(JSON.parse(savedBal));
      } catch (e) {
        console.error("Failed to parse balances:", e);
      }
    }
  }, []);

  // Fetch Agent Logs from public/agent_logs.json
  const fetchAgentLogs = useCallback(async () => {
    try {
      const res = await fetch('/agent_logs.json');
      if (res.ok) {
        const data = await res.json();
        setAgentLogs(data);
        
        // Update escrow UI state if a successful release was logged
        const successLog = data.find((l: AgentLog) => l.type === 'TX_SUCCESS' || l.type === 'TX_DEMO_SUCCESS');
        if (successLog) {
          setEscrowStatus('released');
          setEscrowReleased('15000.00');
          setReleaseTxHash(successLog.details?.tx_hash || '');
          setReleaseProof(successLog.details?.proof_hash || '');
        }
      }
    } catch (e) {
      console.log('No agent logs available yet.', e);
    }
  }, []);

  useEffect(() => {
    fetchAgentLogs();
    const interval = setInterval(fetchAgentLogs, 3000);
    return () => clearInterval(interval);
  }, [fetchAgentLogs]);

  // Connect Web3 Wallet
  const handleConnectWallet = async () => {
    if (!window.ethereum) {
      alert("No Ethereum wallet found. Please install Avalanche Core Wallet or MetaMask.");
      return;
    }
    try {
      const provider = new BrowserProvider(window.ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);
      setUserAddress(accounts[0]);
      setWalletConnected(true);
      
      const balance = await provider.getBalance(accounts[0]);
      setAvaxBalance(Number(formatUnits(balance, 18)).toFixed(4));
      
      // Attempt to load real token balances on Fuji if they exist
      try {
        const malindiContract = new Contract(PROPERTY_DATA.malindi.address, ON_CHAIN_DEED_LOG_ABI, provider);
        const watamuContract = new Contract(PROPERTY_DATA.watamu.address, ON_CHAIN_DEED_LOG_ABI, provider);
        
        const [balMal, balWat] = await Promise.all([
          malindiContract.balanceOf(accounts[0]),
          watamuContract.balanceOf(accounts[0])
        ]);
        
        const newBal = {
          'BA-MAL': Number(formatUnits(balMal, 18)).toFixed(2),
          'BA-WAT': Number(formatUnits(balWat, 18)).toFixed(2),
          'USDC': tokenBalances.USDC // keep USDC mock
        };
        setTokenBalances(newBal);
        localStorage.setItem('blockacre_balances', JSON.stringify(newBal));
      } catch (e) {
        console.log("Could not load on-chain balances, using simulation storage", e);
      }
    } catch (e) {
      console.error(e);
      alert("Failed to connect wallet.");
    }
  };

  // Simulate M-Pesa STK Push and Token Minting
  const handleMpesaDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletConnected) {
      alert("Please connect your Avalanche Core Wallet first to receive deed tokens!");
      return;
    }
    
    const amountKes = parseFloat(kesAmount);
    if (isNaN(amountKes) || amountKes <= 0) {
      alert("Please enter a valid deposit amount.");
      return;
    }
    
    const min = PROPERTY_DATA[selectedProperty].minDeposit;
    if (amountKes < min) {
      alert(`Minimum deposit for this property is KES ${min.toLocaleString()}`);
      return;
    }

    const usdEquivalent = amountKes * KES_TO_USD;
    setMintedAmount(usdEquivalent.toFixed(2));
    
    // Start simulation steps
    setPaymentStep('sending_stk');
    
    // Step 1: Send STK Push request
    setTimeout(() => {
      setPaymentStep('waiting_pin');
      
      // Step 2: User enters PIN on mobile
      setTimeout(async () => {
        setPaymentStep('minting');
        
        try {
          // Send request to Supabase Edge function if available and configured
          const tokenAddress = PROPERTY_DATA[selectedProperty].address;
          const functionUrl = `${import.meta.env.VITE_SUPABASE_URL || 'https://mfxkgqrwwyvpdjvdtuwj.supabase.co'}/functions/v1/avalanche`;
          
          let txHash = '0x' + Array.from({length:64}, () => Math.floor(Math.random()*16).toString(16)).join('');
          
          if (session?.access_token) {
            try {
              const response = await fetch(functionUrl, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${session.access_token}`
                },
                body: JSON.stringify({
                  action: 'mint-deed',
                  deedAddress: tokenAddress,
                  to: userAddress,
                  amount: usdEquivalent.toFixed(2)
                })
              });
              if (response.ok) {
                const result = await response.json();
                if (result.success) {
                  txHash = result.txHash;
                }
              }
            } catch (err) {
              console.log("Edge function error, using mock minting transaction hash", err);
            }
          }
          
          setStkTxHash(txHash);
          
          // Update balances
          const symbol = PROPERTY_DATA[selectedProperty].symbol;
          const currentBal = parseFloat(tokenBalances[symbol]);
          const newBal = {
            ...tokenBalances,
            [symbol]: (currentBal + usdEquivalent).toFixed(2)
          };
          setTokenBalances(newBal);
          localStorage.setItem('blockacre_balances', JSON.stringify(newBal));
          
          setPaymentStep('success');
          
          // Log simulated payment event to the agent log as context
          appendMockAgentLog(
            "PAYMENT_RECEIVED",
            `M-Pesa payment of KES ${amountKes.toLocaleString()} successfully settled. Minted ${usdEquivalent.toFixed(2)} ${symbol} fractional deeds to wallet ${userAddress.substring(0, 8)}...`,
            "SUCCESS",
            { tx_hash: txHash, amount_usdc: usdEquivalent.toFixed(2) }
          );
        } catch (e) {
          console.error(e);
          setPaymentStep('error');
        }
      }, 3000);
    }, 2000);
  };

  // Helper to trigger simulated agent run directly in the browser (for demonstration)
  const handleTriggerSimulatedAudit = () => {
    if (isAuditing) return;
    setIsAuditing(true);
    setEscrowStatus('releasing');
    
    appendMockAgentLog(
      "AUDIT_START",
      "Autonomous Escrow Auditor Agent triggered. Connecting to Chroma Vector DB...",
      "START"
    );
    
    setTimeout(() => {
      appendMockAgentLog(
        "INGEST",
        "Ingesting structural engineer construction milestone report: 'malindi_cove_progress_report.txt'...",
        "INFO"
      );
      
      setTimeout(() => {
        appendMockAgentLog(
          "QUERY",
          "Searching Vector DB with query: 'Is Milestone 1 (Foundation work) 100% complete and certified?'",
          "INFO"
        );
        
        setTimeout(() => {
          appendMockAgentLog(
            "RETRIEVAL",
            "Retrieved matching chunk from 'malindi_cove_progress_report.txt' (Cosine Similarity: 0.94)",
            "SUCCESS",
            {
              source: "malindi_cove_progress_report.txt",
              snippet: "CONCLUSION: We hereby certify that Milestone 1 (Foundation and Structural Groundwork) is 100% complete and in full compliance... county inspectors visit approved..."
            }
          );
          
          setTimeout(() => {
            const proofHash = "ipfs://QmT8rQvP2W1vJsd3R1a8c88f7c8u3d6b9a1z9y8x7w6v5u";
            appendMockAgentLog(
              "AUDIT_DECISION",
              "RAG Audit SUCCESS: Milestone verified as 100% complete. Structural cert and Kilifi County signoff validated. Generating proof hash.",
              "SUCCESS",
              { proof_hash: proofHash }
            );
            
            setTimeout(() => {
              const mockReleaseHash = "0x" + Array.from({length:64}, () => Math.floor(Math.random()*16).toString(16)).join('');
              
              appendMockAgentLog(
                "TX_SUCCESS",
                "Autonomous milestone funding release successfully unlocked on-chain! Released 15,000 USDC (fees: 1.5% tx, 1.0% mgmt, 0.5% escrow distributed).",
                "SUCCESS",
                {
                  contract_address: addresses.AgenticMilestoneEscrow,
                  amount_usdc: "15,000 USDC",
                  proof_hash: proofHash,
                  tx_hash: mockReleaseHash
                }
              );
              
              setEscrowStatus('released');
              setEscrowReleased('15000.00');
              setReleaseTxHash(mockReleaseHash);
              setReleaseProof(proofHash);
              setIsAuditing(false);
            }, 3000);
          }, 2000);
        }, 2000);
      }, 2000);
    }, 2000);
  };

  const appendMockAgentLog = (type: string, message: string, status: string = "INFO", details: Record<string, string> = {}) => {
    const newLog: AgentLog = {
      timestamp: new Date().toISOString(),
      type,
      status,
      message,
      details
    };
    
    setAgentLogs((prev) => [newLog, ...prev].slice(0, 50));
  };

  const handleResetSimulation = () => {
    localStorage.removeItem('blockacre_balances');
    setTokenBalances({
      'BA-MAL': '0.00',
      'BA-WAT': '0.00',
      'USDC': '0.00'
    });
    setEscrowStatus('locked');
    setEscrowReleased('0.00');
    setReleaseTxHash('');
    setReleaseProof('');
    setPaymentStep('idle');
    setAgentLogs([]);
    fetch('/agent_logs.json').then(res => {
      // Clear local server log file by overwriting it if local mock backend is connected
    });
  };

  const currentProperty = PROPERTY_DATA[selectedProperty];
  const calculatedUsd = parseFloat(kesAmount) * KES_TO_USD;

  return (
    <AppShell>
      <div className="space-y-8 p-6 pb-12">
        {/* Header Title Section */}
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">BlockAcre Hub</h1>
            <p className="text-sm text-surface-400">Fractional Real Estate & Autonomous Escrow Auditing on Avalanche Fuji C-Chain</p>
          </div>
          
          <div className="flex items-center gap-3">
            {walletConnected ? (
              <div className="flex items-center gap-2 rounded-xl bg-surface-900 border border-privium-500/30 px-4 py-2 text-sm text-surface-200">
                <div className="h-2.5 w-2.5 rounded-full bg-success animate-pulse" />
                <span className="font-mono text-xs">{userAddress.substring(0, 6)}...{userAddress.substring(38)}</span>
                <span className="ml-2 font-semibold text-privium-400">{avaxBalance} AVAX</span>
              </div>
            ) : (
              <Button onClick={handleConnectWallet} size="sm" className="relative overflow-hidden group">
                <Wallet className="mr-2 h-4 w-4" />
                Connect Core Wallet
                <span className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
              </Button>
            )}
            
            <Button variant="outline" size="sm" onClick={handleResetSimulation} className="text-surface-400 hover:text-white border-surface-800">
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Reset Demo
            </Button>
          </div>
        </div>

        {/* Property Grid Section */}
        <div className="grid gap-6 md:grid-cols-2">
          {Object.values(PROPERTY_DATA).map((prop) => (
            <Card key={prop.id} className="overflow-hidden border border-surface-800/80 bg-surface-900/50 hover:border-surface-700/80 transition-all duration-300">
              <div className="h-28 flex flex-col justify-end p-4 relative" style={{ background: prop.image }}>
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <div className="relative z-10">
                  <Badge className="bg-white/20 text-white backdrop-blur-md hover:bg-white/30 mb-2 border-none">
                    {prop.symbol}
                  </Badge>
                  <h3 className="text-lg font-bold text-white leading-tight">{prop.name}</h3>
                </div>
              </div>
              <CardContent className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-surface-500 text-xs uppercase font-medium">Location</span>
                    <p className="font-semibold text-surface-200">{prop.location}</p>
                  </div>
                  <div>
                    <span className="text-surface-500 text-xs uppercase font-medium">Estimated Yield</span>
                    <p className="font-semibold text-emerald-400 flex items-center gap-1">
                      <TrendingUp className="h-4 w-4" /> {prop.yield}% APR
                    </p>
                  </div>
                  <div>
                    <span className="text-surface-500 text-xs uppercase font-medium">Total Valuation</span>
                    <p className="font-semibold text-surface-200">${prop.valuation.toLocaleString()}</p>
                  </div>
                  <div>
                    <span className="text-surface-500 text-xs uppercase font-medium">My Deed Shares</span>
                    <p className="font-bold text-privium-400 text-base">
                      {tokenBalances[prop.symbol as keyof typeof tokenBalances] || '0.00'} shares
                    </p>
                  </div>
                </div>
                <div className="border-t border-surface-800/80 pt-3 flex items-center justify-between text-xs text-surface-500">
                  <span className="truncate">Deed Ledger: <span className="font-mono text-surface-400">{prop.address}</span></span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* M-Pesa Simulated Payment Form */}
          <Card className="border border-surface-800 bg-surface-900/40 lg:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white">
                <Smartphone className="h-5 w-5 text-emerald-400" />
                M-Pesa Stablecoin Bridge
              </CardTitle>
              <CardDescription className="text-surface-400">Mock M-Pesa to USDC stablecoin payment flow. Deed tokens mint directly to your wallet.</CardDescription>
            </CardHeader>
            <CardContent>
              {paymentStep === 'idle' ? (
                <form onSubmit={handleMpesaDeposit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-surface-400 uppercase mb-1">Target Property</label>
                    <select
                      value={selectedProperty}
                      onChange={(e) => setSelectedProperty(e.target.value as keyof typeof PROPERTY_DATA)}
                      className="w-full bg-surface-800 border border-surface-700 text-white rounded-lg p-2.5 text-sm focus:border-privium-500 outline-none"
                    >
                      <option value="malindi">Malindi Cove ({PROPERTY_DATA.malindi.symbol})</option>
                      <option value="watamu">Watamu Heights ({PROPERTY_DATA.watamu.symbol})</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-surface-400 uppercase mb-1">Phone Number (M-Pesa)</label>
                    <input
                      type="text"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="e.g. 0712345678"
                      className="w-full bg-surface-800 border border-surface-700 text-white rounded-lg p-2.5 text-sm focus:border-privium-500 outline-none font-mono"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-surface-400 uppercase mb-1">KES Deposit Amount</label>
                    <input
                      type="number"
                      value={kesAmount}
                      onChange={(e) => setKesAmount(e.target.value)}
                      placeholder="e.g. 5000"
                      className="w-full bg-surface-800 border border-surface-700 text-white rounded-lg p-2.5 text-sm focus:border-privium-500 outline-none font-mono"
                      required
                    />
                    <p className="text-[10px] text-surface-500 mt-1">
                      Min deposit: KES {PROPERTY_DATA[selectedProperty].minDeposit.toLocaleString()}
                    </p>
                  </div>

                  <div className="bg-surface-800/50 p-3 rounded-lg border border-surface-700/50 space-y-1.5 text-xs text-surface-300">
                    <div className="flex justify-between">
                      <span>USDC Equivalent</span>
                      <span className="font-semibold text-white">${calculatedUsd.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Deed Shares to Mint</span>
                      <span className="font-semibold text-privium-400">{calculatedUsd.toFixed(2)} {PROPERTY_DATA[selectedProperty].symbol}</span>
                    </div>
                    <div className="flex justify-between text-[10px] text-surface-500 border-t border-surface-800 pt-1.5">
                      <span>Exchange Rate</span>
                      <span>1 KES = {KES_TO_USD} USD</span>
                    </div>
                  </div>

                  <Button type="submit" disabled={!walletConnected} className="w-full py-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold active:scale-[0.98] transition-transform">
                    Simulate M-Pesa Deposit
                  </Button>

                  {!walletConnected && (
                    <p className="text-[10px] text-center text-amber-500 flex items-center justify-center gap-1 mt-1">
                      <AlertTriangle className="h-3 w-3" /> Connect wallet to enable deposit
                    </p>
                  )}
                </form>
              ) : (
                <div className="py-6 flex flex-col items-center justify-center text-center space-y-4">
                  {paymentStep === 'sending_stk' && (
                    <>
                      <Loader2 className="h-8 w-8 text-emerald-400 animate-spin" />
                      <div>
                        <h4 className="font-semibold text-white">Sending STK Push</h4>
                        <p className="text-xs text-surface-400 mt-1">Prompting M-Pesa pin screen on {phoneNumber}...</p>
                      </div>
                    </>
                  )}
                  
                  {paymentStep === 'waiting_pin' && (
                    <>
                      <div className="relative flex items-center justify-center">
                        <div className="absolute h-10 w-10 bg-emerald-500/20 rounded-full animate-ping" />
                        <Smartphone className="h-8 w-8 text-emerald-400 relative z-10" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-white">Enter M-Pesa PIN</h4>
                        <p className="text-xs text-surface-400 mt-1">Please enter your PIN on your mobile device to authorize KES {parseFloat(kesAmount).toLocaleString()} payment.</p>
                      </div>
                    </>
                  )}

                  {paymentStep === 'minting' && (
                    <>
                      <Loader2 className="h-8 w-8 text-privium-400 animate-spin" />
                      <div>
                        <h4 className="font-semibold text-white">Minting Deeds on Avalanche</h4>
                        <p className="text-xs text-surface-400 mt-1">Minting {mintedAmount} {PROPERTY_DATA[selectedProperty].symbol} shares to your Core Wallet...</p>
                      </div>
                    </>
                  )}

                  {paymentStep === 'success' && (
                    <>
                      <div className="h-12 w-12 bg-success/20 rounded-full flex items-center justify-center text-success">
                        <Check className="h-6 w-6" />
                      </div>
                      <div className="space-y-2">
                        <h4 className="font-semibold text-white">Deposit Successful!</h4>
                        <p className="text-xs text-surface-400">
                          Minted **{mintedAmount} {PROPERTY_DATA[selectedProperty].symbol}** deeds to {userAddress.substring(0, 6)}... on-chain.
                        </p>
                        <div className="bg-surface-800/80 p-2 rounded border border-surface-700 font-mono text-[10px] text-surface-400 max-w-xs truncate">
                          Tx: {stkTxHash}
                        </div>
                        <Button size="sm" onClick={() => setPaymentStep('idle')} className="mt-2 bg-surface-800 text-white hover:bg-surface-700">
                          Make Another Deposit
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Active Escrow Milestone Status & Trigger */}
          <Card className="border border-surface-800 bg-surface-900/40 lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-white">
                  <ShieldCheck className="h-5 w-5 text-privium-400" />
                  Agentic Escrow Milestone Auditor
                </CardTitle>
                <CardDescription className="text-surface-400">
                  Holds development funds. The AI Auditor evaluates construction compliance report using Chroma vector store and unlocks funding.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Milestone progress visual */}
              <div className="bg-surface-800/40 border border-surface-800 p-4 rounded-xl space-y-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-semibold text-white text-sm">Milestone 1: Foundation slab & columns pouring</h4>
                    <p className="text-xs text-surface-400 mt-0.5">Auditing Malindi Cove beachfront construction progress</p>
                  </div>
                  <Badge variant={escrowStatus === 'released' ? 'success' : escrowStatus === 'releasing' ? 'warning' : 'default'} className="border-none py-1">
                    {escrowStatus === 'released' ? 'Unlocks Released' : escrowStatus === 'releasing' ? 'Auditing Report...' : 'Escrow Locked'}
                  </Badge>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-surface-400">
                    <span>Developer: Malindi Coastal Ltd</span>
                    <span className="font-mono">{addresses.AgenticMilestoneEscrow.substring(0, 10)}...</span>
                  </div>
                  <div className="h-2 w-full bg-surface-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-1000 ${
                        escrowStatus === 'released' ? 'w-full bg-success' : escrowStatus === 'releasing' ? 'w-2/3 bg-warning animate-pulse' : 'w-1/3 bg-privium-500'
                      }`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="bg-surface-900/50 p-2.5 rounded-lg border border-surface-800">
                    <span className="text-surface-500 text-[10px] uppercase font-semibold">Total Escrow Vault</span>
                    <p className="font-bold text-white mt-0.5">${parseFloat(escrowDeposited).toLocaleString()}</p>
                  </div>
                  <div className="bg-surface-900/50 p-2.5 rounded-lg border border-surface-800">
                    <span className="text-surface-500 text-[10px] uppercase font-semibold">Released to Dev</span>
                    <p className="font-bold text-emerald-400 mt-0.5">${parseFloat(escrowReleased).toLocaleString()}</p>
                  </div>
                  <div className="bg-surface-900/50 p-2.5 rounded-lg border border-surface-800">
                    <span className="text-surface-500 text-[10px] uppercase font-semibold">Business Fees</span>
                    <p className="font-bold text-privium-400 mt-0.5">
                      {escrowStatus === 'released' ? '$450 USDC (3%)' : '$0 USDC'}
                    </p>
                  </div>
                </div>
                
                {escrowStatus === 'released' && (
                  <div className="border-t border-surface-800/80 pt-3 mt-1 text-xs space-y-1 bg-success/5 p-3 rounded-lg border border-success/10 text-success">
                    <div className="flex items-center gap-1.5 font-medium">
                      <CheckCircle className="h-4 w-4" /> Verified & Released on Avalanche Fuji
                    </div>
                    <p className="text-[11px] text-surface-400">
                      Audit Hash: <span className="font-mono text-surface-300">{releaseProof}</span>
                    </p>
                    <p className="text-[11px] text-surface-400">
                      Release Tx: <a href={`https://testnet.snowtrace.io/tx/${releaseTxHash}`} target="_blank" rel="noreferrer" className="underline font-mono text-privium-400 hover:text-privium-300 truncate inline-block max-w-[320px]">{releaseTxHash}</a>
                    </p>
                  </div>
                )}
              </div>

              {/* Auditor trigger and description */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-surface-900/20 border border-surface-800 p-4 rounded-xl">
                <div className="space-y-1">
                  <h4 className="font-medium text-white text-sm">Simulate Auditor Agent Execution</h4>
                  <p className="text-xs text-surface-400">Runs the RAG audit in-browser, parsing documents in vector db, and broadcasting release payload.</p>
                </div>
                
                <Button
                  onClick={handleTriggerSimulatedAudit}
                  disabled={escrowStatus === 'released' || isAuditing}
                  className="bg-privium-500 hover:bg-privium-600 text-white font-semibold active:scale-[0.97] transition-all"
                >
                  {isAuditing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Auditing Progress...
                    </>
                  ) : (
                    <>
                      <Play className="mr-2 h-4 w-4 fill-white" />
                      Run Escrow Auditor
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Live AI Reasoning Terminal logs */}
        <Card className="border border-surface-800 bg-surface-950">
          <CardHeader className="flex flex-row items-center justify-between border-b border-surface-800 px-6 py-4">
            <div>
              <CardTitle className="text-white text-base font-bold flex items-center gap-2 font-mono">
                <span className="h-2 w-2 bg-emerald-500 rounded-full animate-ping" />
                autonomous_auditor_agent_log.sh
              </CardTitle>
              <CardDescription className="text-surface-500 text-xs">Live stream of the AI Auditor's Vector RAG search reasoning and transaction hashes</CardDescription>
            </div>
            <Badge variant="outline" className="border-surface-800 text-surface-400 font-mono text-[10px]">
              Fuji RPC Enabled
            </Badge>
          </CardHeader>
          <CardContent className="p-0 font-mono text-xs text-surface-300">
            <div className="bg-[#0b0f19] p-5 h-72 overflow-y-auto space-y-3.5 scrollbar-thin scrollbar-thumb-surface-800">
              {agentLogs.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-surface-600 space-y-1.5">
                  <FileText className="h-8 w-8 text-surface-700" />
                  <p>Agent terminal inactive. Ingest reports or run auditor to start log.</p>
                </div>
              ) : (
                agentLogs.map((log, index) => {
                  const date = new Date(log.timestamp).toLocaleTimeString();
                  const isErr = log.status === 'ERROR' || log.status === 'FAILED';
                  const isSucc = log.status === 'SUCCESS';
                  return (
                    <div key={index} className="space-y-1 border-l-2 border-surface-800 pl-3.5 py-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-surface-500 text-[10px]">{date}</span>
                        <Badge
                          className={`text-[9px] px-1.5 py-0.2 border-none font-bold ${
                            isErr ? 'bg-danger/20 text-danger' : isSucc ? 'bg-success/20 text-success' : 'bg-surface-800 text-surface-400'
                          }`}
                        >
                          {log.type}
                        </Badge>
                        <span className={`font-semibold ${isErr ? 'text-red-400' : isSucc ? 'text-green-400' : 'text-surface-100'}`}>
                          {log.message}
                        </span>
                      </div>
                      
                      {log.details && Object.keys(log.details).length > 0 && (
                        <div className="text-[11px] text-surface-400 bg-surface-900/50 p-2.5 rounded-lg border border-surface-800/40 ml-1 space-y-1 max-w-4xl">
                          {log.details.source && (
                            <div>
                              <span className="text-surface-500 font-semibold">Indexed Doc:</span> {log.details.source}
                            </div>
                          )}
                          {log.details.snippet && (
                            <div>
                              <span className="text-surface-500 font-semibold">Chroma RAG Retrieve:</span> <span className="italic text-surface-300">"{log.details.snippet}"</span>
                            </div>
                          )}
                          {log.details.proof_hash && (
                            <div>
                              <span className="text-surface-500 font-semibold">Proof IPFS Hash:</span> <span className="text-privium-400">{log.details.proof_hash}</span>
                            </div>
                          )}
                          {log.details.tx_hash && (
                            <div>
                              <span className="text-surface-500 font-semibold">On-Chain Tx:</span> <span className="text-emerald-400 font-mono text-[10px]">{log.details.tx_hash}</span>
                            </div>
                          )}
                          {log.details.amount_usdc && (
                            <div>
                              <span className="text-surface-500 font-semibold">Release Amount:</span> {log.details.amount_usdc}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}