import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { ethers } from "npm:ethers@6.13.5";

// ──────────────── Config ────────────────
const FUJI_RPC_URL = "https://api.avax-test.network/ext/bc/C/rpc";
const CHAIN_ID = 43113; // Avalanche Fuji C-Chain — keep in sync with shared/fuji.json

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
  guardianAddress?: string;
  challengeWindowSeconds?: number;
  milestonesUsdc?: string[];
}

interface MintUsdcArgs {
  tokenAddress: string;
  to: string;
  amount: string;
}

interface MintDeedArgs {
  /** Investor's own escrow deposit. Mint is refused unless this tx deposited >= amount from `to`. */
  depositTxHash: string;
  /** mintAuthMessage() signed by `to`, binding the receiving wallet to the signed-in user. */
  walletMessage: string;
  walletSignature: string;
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
function getAdminClient() {
  return createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
}

/** Deploys and escrow funding spend the deployer key, so only listed operators may call them. */
const OPERATOR_ACTIONS = new Set(["deploy-usdc", "deploy-deed", "deploy-escrow", "deposit-escrow"]);

function isOperator(userId: string): boolean {
  const ids = (Deno.env.get("OPERATOR_USER_IDS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return ids.includes(userId);
}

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
  const window = Number(args.challengeWindowSeconds ?? 86400);
  const contract = await factory.deploy(
    args.stablecoinAddress,
    args.developerAddress,
    args.agentAddress,
    args.guardianAddress ?? ethers.ZeroAddress,
    window,
  );
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  const escrow = new ethers.Contract(address, artifact.abi, signer);
  const milestoneTxs: string[] = [];
  for (const amount of args.milestonesUsdc ?? []) {
    const tx = await escrow.addMilestone(ethers.parseUnits(amount, 6));
    await tx.wait();
    milestoneTxs.push(tx.hash);
  }
  return {
    success: true,
    contractName: "AgenticMilestoneEscrow",
    address,
    challengeWindowSeconds: window,
    txHash: contract.deploymentTransaction()?.hash,
    milestoneTxs,
  };
}

interface Listing {
  propertyId: string;
  deed: string;
  escrow: string;
  totalFractions: number;
}

interface ListingsFile {
  usdc: string;
  listings: Listing[];
}

async function loadListingsFile(): Promise<ListingsFile> {
  const text = await Deno.readTextFile(new URL("listings.json", import.meta.url));
  return JSON.parse(text) as ListingsFile;
}

async function loadListings(): Promise<Listing[]> {
  return (await loadListingsFile()).listings;
}

const MINT_AUTH_MAX_AGE_MS = 30 * 60 * 1000;

/** Must match mintAuthMessage() in src/lib/avalanche.ts. */
function mintAuthMessage(userId: string, wallet: string, deed: string, issuedAt: string) {
  return `BlockAcre mint authorization\nUser: ${userId}\nWallet: ${wallet}\nDeed: ${deed}\nIssued: ${issuedAt}`;
}

/** The receiving wallet must have signed for this user, so KYC and claims bind to the right person. */
function verifyWalletBinding(args: MintDeedArgs, userId: string) {
  const issued = /Issued: (.+)$/m.exec(args.walletMessage ?? "")?.[1] ?? "";
  if (args.walletMessage !== mintAuthMessage(userId, args.to, args.deedAddress, issued)) {
    throw new Error("Wallet authorization does not match this user, wallet and deed");
  }
  const age = Date.now() - Date.parse(issued);
  if (!(age >= 0 && age < MINT_AUTH_MAX_AGE_MS)) throw new Error("Wallet authorization expired. Buy again.");
  const signer = ethers.verifyMessage(args.walletMessage, args.walletSignature);
  if (signer.toLowerCase() !== args.to.toLowerCase()) throw new Error("Wallet authorization was not signed by the receiving wallet");
}

const FUNDS_DEPOSITED = ethers.id("FundsDeposited(address,uint256)");

/**
 * Verify that `depositTxHash` is a successful FundsDeposited into the escrow that belongs to
 * `deedAddress`, made by `to`, for at least `amount` USDC. Returns the deposited USDC amount.
 */
async function verifyDeposit(provider: ethers.JsonRpcProvider, args: MintDeedArgs): Promise<Listing> {
  if (!/^0x[0-9a-fA-F]{64}$/.test(args.depositTxHash ?? "")) {
    throw new Error("depositTxHash is required");
  }
  const listings = await loadListings();
  const listing = listings.find((l) => l.deed.toLowerCase() === args.deedAddress.toLowerCase());
  if (!listing) throw new Error("Unknown deed address");

  const receipt = await provider.getTransactionReceipt(args.depositTxHash);
  if (!receipt || receipt.status !== 1) throw new Error("Deposit transaction not found or reverted");

  const log = receipt.logs.find(
    (l) => l.address.toLowerCase() === listing.escrow.toLowerCase() && l.topics[0] === FUNDS_DEPOSITED,
  );
  if (!log) throw new Error("Deposit is not into this property's escrow");

  const depositor = ethers.getAddress("0x" + log.topics[1].slice(26));
  if (depositor.toLowerCase() !== args.to.toLowerCase()) throw new Error("Deposit was made by a different wallet");

  const deposited = BigInt(log.data);
  if (deposited < ethers.parseUnits(args.amount, 6)) throw new Error("Deposit is smaller than the requested shares");
  return listing;
}

async function mintDeedTokens(args: MintDeedArgs, userId: string) {
  verifyWalletBinding(args, userId);
  const admin = getAdminClient();
  if (Deno.env.get("REQUIRE_KYC") === "true") {
    const { data: kyc } = await admin.from("investor_verifications").select("status").eq("user_id", userId).maybeSingle();
    if (kyc?.status !== "verified") {
      throw new Error("Identity verification is required before shares can be minted. Your deposit stays in escrow.");
    }
  }

  const provider = getProvider();
  const signer = getSigner(provider);
  const listing = await verifyDeposit(provider, args);

  const artifact = await loadArtifact("OnChainDeedLog");
  const contract = new ethers.Contract(args.deedAddress, artifact.abi, signer);
  // Deeds have 18 decimals; 1 share per 1 USDC deposited.
  const amount = ethers.parseUnits(args.amount, 18);
  const supply: bigint = await contract.totalSupply();
  if (supply + amount > ethers.parseUnits(String(listing.totalFractions), 18)) {
    throw new Error("Listing is sold out for this amount. Your deposit stays in escrow; contact support.");
  }

  // One mint per deposit. The unique index on deposit_tx_hash makes a replay fail here.
  const { error: claimError } = await admin.from("deed_mint_claims").insert({
    deposit_tx_hash: args.depositTxHash.toLowerCase(),
    user_id: userId,
    deed_address: args.deedAddress,
    wallet_address: args.to,
    shares: args.amount,
  });
  if (claimError) {
    throw new Error(claimError.code === "23505" ? "This deposit has already been used to mint" : `Claim failed: ${claimError.message}`);
  }

  const claimKey = args.depositTxHash.toLowerCase();
  let tx: ethers.ContractTransactionResponse;
  try {
    tx = await contract.mint(args.to, amount);
  } catch (err) {
    // Nothing was broadcast: release the claim so the investor can retry with the same deposit.
    await admin.from("deed_mint_claims").delete().eq("deposit_tx_hash", claimKey).is("mint_tx_hash", null);
    throw err;
  }
  // Broadcast happened: record the hash before waiting so a slow receipt never allows a second mint.
  await admin.from("deed_mint_claims").update({ mint_tx_hash: tx.hash }).eq("deposit_tx_hash", claimKey);
  await tx.wait();

  return {
    success: true,
    deedAddress: args.deedAddress,
    to: args.to,
    amount: args.amount,
    txHash: tx.hash,
  };
}

// ──────────────── Developer workspace (PRIVIUM) ────────────────

interface LinkProjectArgs {
  organizationId: string;
  propertyId: string;
  wallet: string;
  message: string;
  signature: string;
}

interface SyncArgs {
  organizationId: string;
}

const LINK_ROLES = ["admin", "manager"];
const SYNC_ROLES = ["admin", "manager", "finance"];
const LINK_MESSAGE_MAX_AGE_MS = 10 * 60 * 1000;

async function requireOrgRole(userId: string, organizationId: string, roles: string[]) {
  const admin = getAdminClient();
  const { data, error } = await admin
    .from("organization_members")
    .select("role")
    .eq("organization_id", organizationId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data || !roles.includes(String(data.role))) {
    throw new Error(`Requires one of: ${roles.join(", ")} in this organization`);
  }
}

/** Message the developer wallet signs to prove it controls the escrow's developer address. */
function linkMessage(organizationId: string, propertyId: string, wallet: string, issuedAt: string) {
  return `PRIVIUM developer workspace\nLink property: ${propertyId}\nOrganization: ${organizationId}\nWallet: ${wallet}\nIssued: ${issuedAt}`;
}

async function linkProject(args: LinkProjectArgs, userId: string) {
  await requireOrgRole(userId, args.organizationId, LINK_ROLES);
  const listing = (await loadListings()).find((l) => l.propertyId === args.propertyId);
  if (!listing) throw new Error("Unknown property");

  const issued = /Issued: (.+)$/m.exec(args.message)?.[1] ?? "";
  if (args.message !== linkMessage(args.organizationId, args.propertyId, args.wallet, issued)) {
    throw new Error("Link message does not match this organization, property, and wallet");
  }
  const age = Date.now() - Date.parse(issued);
  if (!(age >= 0 && age < LINK_MESSAGE_MAX_AGE_MS)) throw new Error("Link signature expired. Sign again.");

  const signer = ethers.verifyMessage(args.message, args.signature);
  if (signer.toLowerCase() !== args.wallet.toLowerCase()) throw new Error("Signature does not match wallet");

  const provider = getProvider();
  let verifiedOnChain = false;
  if ((await provider.getCode(listing.escrow)) !== "0x") {
    const artifact = await loadArtifact("AgenticMilestoneEscrow");
    const escrow = new ethers.Contract(listing.escrow, artifact.abi, provider);
    const developer: string = await escrow.developer();
    if (developer.toLowerCase() !== signer.toLowerCase()) {
      throw new Error(`This escrow pays ${developer}. Sign with that wallet to link it.`);
    }
    verifiedOnChain = true;
  }

  const admin = getAdminClient();
  const { data, error } = await admin
    .from("developer_projects")
    .upsert({
      organization_id: args.organizationId,
      property_id: args.propertyId,
      escrow_address: listing.escrow,
      developer_wallet: ethers.getAddress(args.wallet),
      verified_on_chain: verifiedOnChain,
      linked_by: userId,
    }, { onConflict: "property_id" })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return { success: true, project: data };
}

async function syncEscrowReleases(args: SyncArgs, userId: string) {
  await requireOrgRole(userId, args.organizationId, SYNC_ROLES);
  const admin = getAdminClient();
  const { data: projects, error } = await admin
    .from("developer_projects")
    .select("*")
    .eq("organization_id", args.organizationId);
  if (error) throw new Error(error.message);

  const provider = getProvider();
  const artifact = await loadArtifact("AgenticMilestoneEscrow");
  const results: Array<{ propertyId: string; recorded: number; skipped: string | null }> = [];

  for (const project of projects ?? []) {
    if (!project.verified_on_chain) {
      results.push({ propertyId: project.property_id, recorded: 0, skipped: "not verified on Fuji" });
      continue;
    }
    if ((await provider.getCode(project.escrow_address)) === "0x") {
      results.push({ propertyId: project.property_id, recorded: 0, skipped: "escrow not deployed" });
      continue;
    }
    const escrow = new ethers.Contract(project.escrow_address, artifact.abi, provider);
    const wallet = String(project.developer_wallet).toLowerCase();

    const feeBps: bigint = await escrow.PLATFORM_FEE_BPS();
    const count = Number(await escrow.milestoneCount());
    let recorded = 0;
    let otherPayee = 0;
    for (let i = 0; i < count; i++) {
      const m = await escrow.getMilestone(i);
      if (Number(m.status) !== 3) continue; // Released
      // Only book releases that were actually paid to this org's wallet.
      const payee: string = await escrow.paidTo(i);
      if (payee.toLowerCase() !== wallet) {
        otherPayee++;
        continue;
      }
      // Same integer math as the contract (micro-USDC, fee rounded down).
      const gross: bigint = m.amount;
      const fee = (gross * feeBps) / 10000n;
      const { data: inserted, error: rpcError } = await admin.rpc("apply_escrow_release", {
        p_project_id: project.id,
        p_milestone_index: i,
        p_amount: ethers.formatUnits(gross - fee, 6),
        p_fee: ethers.formatUnits(fee, 6),
        p_proof_hash: m.proofHash,
        p_tx_hash: null,
        p_actor: userId,
      });
      if (rpcError) throw new Error(rpcError.message);
      if (inserted) recorded++;
    }
    results.push({
      propertyId: project.property_id,
      recorded,
      skipped: otherPayee > 0 ? `${otherPayee} release(s) were paid to a different wallet and were not booked` : null,
    });
  }
  return { success: true, results };
}

const MAX_FAUCET_USDC = 10000;

async function mintUsdc(args: MintUsdcArgs) {
  if (!(Number(args.amount) > 0) || Number(args.amount) > MAX_FAUCET_USDC) {
    throw new Error(`Testnet faucet is limited to ${MAX_FAUCET_USDC} mUSDC per request`);
  }
  const provider = getProvider();
  const signer = getSigner(provider);
  const artifact = await loadArtifact("MockUSDC");
  // Always the listed MockUSDC: the deployer key also owns the deeds, so a caller-chosen
  // token address would let anyone mint deed shares through the faucet.
  const { usdc } = await loadListingsFile();
  const contract = new ethers.Contract(usdc, artifact.abi, signer);
  const amount = ethers.parseUnits(args.amount, 6);
  const tx = await contract.mint(args.to, amount);
  await tx.wait();
  return {
    success: true,
    tokenAddress: usdc,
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

    if (OPERATOR_ACTIONS.has(action) && !isOperator(user.id)) {
      return new Response(JSON.stringify({ error: "Operator only. Add your user id to OPERATOR_USER_IDS." }), {
        status: 403,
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
        result = await mintDeedTokens(args as unknown as MintDeedArgs, user.id);
        break;
      case "mint-usdc":
        result = await mintUsdc(args as unknown as MintUsdcArgs);
        break;
      case "deposit-escrow":
        result = await depositEscrowFunds(args as unknown as DepositEscrowArgs);
        break;

      // ──── Developer workspace ────
      case "link-project":
        result = await linkProject(args as unknown as LinkProjectArgs, user.id);
        break;
      case "sync-escrow-releases":
        result = await syncEscrowReleases(args as unknown as SyncArgs, user.id);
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