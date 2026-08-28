import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { ethers } from "npm:ethers@6.13.5";

// ──────────────── Config ────────────────
const FUJI_RPC_URL = Deno.env.get("VITE_AVALANCHE_RPC_URL") || Deno.env.get("AVALANCHE_RPC_URL") || "https://api.avax-test.network/ext/bc/C/rpc";
const CHAIN_ID = Deno.env.get("VITE_AVALANCHE_CHAIN_ID") || Deno.env.get("AVALANCHE_CHAIN_ID") ? Number(Deno.env.get("VITE_AVALANCHE_CHAIN_ID") || Deno.env.get("AVALANCHE_CHAIN_ID")) : 43113;

// ──────────────── Interfaces ────────────────
interface DeployDeedArgs {
  name: string;
  symbol: string;
  location: string;
  propertyValue: number;
  annualYield: number;
  deedHash: string;
}

interface DeployEscrowArgs {
  stablecoinAddress: string;
  developerAddress: string;
  agentAddress: string;
}

interface MintUsdcArgs {
  tokenAddress: string;
  to: string;
  amount: string;
}

interface MintDeedArgs {
  deedAddress: string;
  to: string;
  amount: string;
}

interface DepositEscrowArgs {
  escrowAddress: string;
  amount: string; // amount of USDC (e.g., "15000")
}

interface BalanceArgs {
  tokenAddress?: string;
  walletAddress?: string;
  decimals?: number;
}

// ──────────────── Contract Artifacts ────────────────
const ARTIFACTS_DIR = new URL("contracts/", import.meta.url);

async function loadArtifact(name: string) {
  const url = new URL(`${name}.json`, ARTIFACTS_DIR);
  const text = await Deno.readTextFile(url);
  return JSON.parse(text);
}

// ──────────────── Get Provider & Signer ────────────────
function getProvider(): ethers.JsonRpcProvider {
  return new ethers.JsonRpcProvider(FUJI_RPC_URL, CHAIN_ID);
}

function getSigner(provider: ethers.JsonRpcProvider): ethers.Wallet {
  const privateKey = Deno.env.get("AVALANCHE_CHAIN_PRIVATE_KEY");
  if (!privateKey) {
    throw new Error("AVALANCHE_CHAIN_PRIVATE_KEY not set");
  }
  const key = privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`;
  return new ethers.Wallet(key, provider);
}

// ──────────────── Actions ────────────────

async function deployMockUSDC() {
  const provider = getProvider();
  const signer = getSigner(provider);
  const artifact = await loadArtifact("MockUSDC");
  
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
  const contract = await factory.deploy();
  await contract.waitForDeployment();
  
  const address = await contract.getAddress();
  return {
    success: true,
    contractName: "MockUSDC",
    address,
    txHash: contract.deploymentTransaction()?.hash,
  };
}

async function deployOnChainDeedLog(args: DeployDeedArgs) {
  const provider = getProvider();
  const signer = getSigner(provider);
  const artifact = await loadArtifact("OnChainDeedLog");
  
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
  const contract = await factory.deploy(
    args.name,
    args.symbol,
    args.location,
    args.propertyValue,
    args.annualYield,
    args.deedHash
  );
  await contract.waitForDeployment();
  
  const address = await contract.getAddress();
  return {
    success: true,
    contractName: "OnChainDeedLog",
    name: args.name,
    address,
    txHash: contract.deploymentTransaction()?.hash,
  };
}

async function deployAgenticMilestoneEscrow(args: DeployEscrowArgs) {
  const provider = getProvider();
  const signer = getSigner(provider);
  const artifact = await loadArtifact("AgenticMilestoneEscrow");
  
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
  const contract = await factory.deploy(
    args.stablecoinAddress,
    args.developerAddress,
    args.agentAddress
  );
  await contract.waitForDeployment();
  
  const address = await contract.getAddress();
  return {
    success: true,
    contractName: "AgenticMilestoneEscrow",
    address,
    txHash: contract.deploymentTransaction()?.hash,
  };
}

async function mintDeedTokens(args: MintDeedArgs) {
  const provider = getProvider();
  const signer = getSigner(provider);
  const artifact = await loadArtifact("OnChainDeedLog");
  const contract = new ethers.Contract(args.deedAddress, artifact.abi, signer);
  
  // Deeds have 18 decimals
  const amount = ethers.parseUnits(args.amount, 18);
  const tx = await contract.mint(args.to, amount);
  await tx.wait();
  
  return {
    success: true,
    deedAddress: args.deedAddress,
    to: args.to,
    amount: args.amount,
    txHash: tx.hash,
  };
}

async function mintUsdc(args: MintUsdcArgs) {
  const provider = getProvider();
  const signer = getSigner(provider);
  const artifact = await loadArtifact("MockUSDC");
  const contract = new ethers.Contract(args.tokenAddress, artifact.abi, signer);
  const amount = ethers.parseUnits(args.amount, 6);
  const tx = await contract.mint(args.to, amount);
  await tx.wait();
  return {
    success: true,
    tokenAddress: args.tokenAddress,
    to: args.to,
    amount: args.amount,
    txHash: tx.hash,
  };
}

async function depositEscrowFunds(args: DepositEscrowArgs) {
  const provider = getProvider();
  const signer = getSigner(provider);
  
  const escrowArtifact = await loadArtifact("AgenticMilestoneEscrow");
  const usdcArtifact = await loadArtifact("MockUSDC");
  
  const escrow = new ethers.Contract(args.escrowAddress, escrowArtifact.abi, signer);
  const usdcAddress = await escrow.stablecoin();
  const usdc = new ethers.Contract(usdcAddress, usdcArtifact.abi, signer);
  
  // USDC has 6 decimals
  const amount = ethers.parseUnits(args.amount, 6);
  
  // Approve escrow contract to spend stablecoins
  const approveTx = await usdc.approve(args.escrowAddress, amount);
  await approveTx.wait();
  
  // Deposit stablecoin
  const depositTx = await escrow.depositFunds(amount);
  await depositTx.wait();
  
  return {
    success: true,
    escrowAddress: args.escrowAddress,
    amount: args.amount,
    txHash: depositTx.hash,
  };
}

async function getTokenBalance(args: BalanceArgs) {
  const provider = getProvider();
  const signer = getSigner(provider);
  const walletAddress = args.walletAddress || signer.address;
  
  if (!args.tokenAddress) {
    // Native AVAX Balance
    const balance = await provider.getBalance(walletAddress);
    return {
      success: true,
      wallet: walletAddress,
      balance: ethers.formatEther(balance),
      symbol: "AVAX",
      decimals: 18,
    };
  }
  
  // ERC-20 Token Balance
  // We can load OnChainDeedLog ABI as it implements standard balanceOf, decimals, symbol
  const artifact = await loadArtifact("OnChainDeedLog");
  const contract = new ethers.Contract(args.tokenAddress, artifact.abi, provider);
  
  const balance = await contract.balanceOf(walletAddress);
  const decimals = args.decimals !== undefined ? args.decimals : await contract.decimals();
  const symbol = await contract.symbol();
  const name = await contract.name();
  
  return {
    success: true,
    wallet: walletAddress,
    token: args.tokenAddress,
    balance: ethers.formatUnits(balance, decimals),
    symbol,
    name,
    decimals: Number(decimals),
  };
}

async function getContractsStatus() {
  const provider = getProvider();
  let deployerAddress = "No Private Key Set";
  let balance = "0";
  
  try {
    const signer = getSigner(provider);
    deployerAddress = signer.address;
    balance = ethers.formatEther(await provider.getBalance(deployerAddress));
  } catch (_e) {
    // Ignore error if key is not configured yet
  }
  
  return {
    success: true,
    chainId: CHAIN_ID,
    chainName: "Avalanche Fuji (C-Chain)",
    rpcUrl: FUJI_RPC_URL,
    deployer: deployerAddress,
    deployerBalance: balance,
  };
}

// ──────────────── Main Handler ────────────────

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      },
    });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }

  try {
    // ──── JWT Verification ────
    const authorization = req.headers.get("Authorization");
    if (!authorization || !authorization.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Missing or invalid Authorization header" }), {
        status: 401,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }
    const jwt = authorization.replace("Bearer ", "");
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const { data: { user }, error: authError } = await supabase.auth.getUser(jwt);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    const { action, ...args } = await req.json();

    if (!action) {
      return new Response(JSON.stringify({ error: "Action is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    let result;

    switch (action) {
      // ──── Deployments ────
      case "deploy-usdc":
        result = await deployMockUSDC();
        break;
      case "deploy-deed":
        result = await deployOnChainDeedLog(args as unknown as DeployDeedArgs);
        break;
      case "deploy-escrow":
        result = await deployAgenticMilestoneEscrow(args as unknown as DeployEscrowArgs);
        break;

      // ──── Balances & Status ────
      case "get-status":
        result = await getContractsStatus();
        break;
      case "get-balance":
        result = await getTokenBalance(args as unknown as BalanceArgs);
        break;

      // ──── Transactions ────
      case "mint-deed":
        result = await mintDeedTokens(args as unknown as MintDeedArgs);
        break;
      case "mint-usdc":
        result = await mintUsdc(args as unknown as MintUsdcArgs);
        break;
      case "deposit-escrow":
        result = await depositEscrowFunds(args as unknown as DepositEscrowArgs);
        break;

      default:
        return new Response(JSON.stringify({ error: `Unknown action: ${action}` }), {
          status: 400,
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
        });
    }

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (err) {
    console.error("Avalanche function error:", err);
    const message = err instanceof Error ? err.message : "An unexpected error occurred";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }
});