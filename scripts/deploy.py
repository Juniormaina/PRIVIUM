import os
import sys
import json
from datetime import datetime, timezone
from web3 import Web3
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARTIFACTS_DIR = os.path.join(BASE_DIR, "supabase", "functions", "avalanche", "contracts")
PUBLIC_ADDRESSES = os.path.join(BASE_DIR, "public", "addresses.json")
SRC_ADDRESSES = os.path.join(BASE_DIR, "src", "lib", "addresses.json")
FUJI_CONFIG_FILE = os.path.join(BASE_DIR, "shared", "fuji.json")
MILESTONES_FILE = os.path.join(BASE_DIR, "shared", "milestones.json")
DEPLOYMENT_RECORD = os.path.join(BASE_DIR, "public", "deployments", "fuji.json")
EDGE_LISTINGS = os.path.join(BASE_DIR, "supabase", "functions", "avalanche", "listings.json")

def load_fuji_config():
    defaults = {
        "chainId": 43113,
        "rpcUrl": "https://api.avax-test.network/ext/bc/C/rpc",
        "explorerUrl": "https://testnet.snowtrace.io",
        "name": "Avalanche Fuji C-Chain",
        "faucetUrl": "https://core.app/tools/faucet/",
    }
    if os.path.exists(FUJI_CONFIG_FILE):
        with open(FUJI_CONFIG_FILE, "r") as f:
            defaults.update(json.load(f))
    return defaults

def hx(h):
    """web3 v7 HexBytes.hex() drops the 0x prefix; explorers and the Hub need it."""
    v = h.hex() if hasattr(h, "hex") else str(h)
    return v if v.startswith("0x") else "0x" + v

FUJI = load_fuji_config()
FUJI_RPC_URL = os.getenv("FUJI_RPC_URL") or FUJI["rpcUrl"]  # override only for local 43113 test chains
FUJI_CHAIN_ID = int(FUJI["chainId"])
EXPLORER = FUJI.get("explorerUrl", "https://testnet.snowtrace.io")

PRIVATE_KEY = os.getenv("AVALANCHE_CHAIN_PRIVATE_KEY")

PLACEHOLDER_ADDRESSES = {
    "MockUSDC": "0x00000000000000000000000000000000000A5cdc",
    "OnChainDeedLog_Malindi": "0x00000000000000000000000000000000000ba001",
    "OnChainDeedLog_MalindiCove": "0x00000000000000000000000000000000000ba001",
    "OnChainDeedLog_WatamuVilla": "0x00000000000000000000000000000000000ba002",
    "OnChainDeedLog_MalindiComm": "0x00000000000000000000000000000000000ba003",
    "OnChainDeedLog_Watamu": "0x00000000000000000000000000000000000ba004",
    "OnChainDeedLog_WatamuHeights": "0x00000000000000000000000000000000000ba004",
    "AgenticMilestoneEscrow": "0x00000000000000000000000000000000000e5c01",
    "AgenticMilestoneEscrow_MalindiCove": "0x00000000000000000000000000000000000e5c01",
    "AgenticMilestoneEscrow_WatamuVilla": "0x00000000000000000000000000000000000e5c02",
    "AgenticMilestoneEscrow_MalindiComm": "0x00000000000000000000000000000000000e5c03",
    "AgenticMilestoneEscrow_WatamuHeights": "0x00000000000000000000000000000000000e5c04",
}


def load_schedule():
    with open(MILESTONES_FILE, "r") as f:
        data = json.load(f)
    return {k: v for k, v in data.items() if not k.startswith("_")}

def write_addresses(addresses):
    for path in [PUBLIC_ADDRESSES, SRC_ADDRESSES]:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w") as f:
            json.dump(addresses, f, indent=2)
        print(f"[+] Saved addresses to {path}")

def write_edge_listings(addresses):
    """Deed -> escrow map the avalanche edge function uses to verify deposits before minting."""
    listings = []
    for property_id, entry in load_schedule().items():
        listings.append({
            "propertyId": property_id,
            "deed": addresses[entry["deedKey"]],
            "escrow": addresses[entry["escrowKey"]],
            "totalFractions": entry["totalFractions"],
        })
    with open(EDGE_LISTINGS, "w") as f:
        json.dump({"usdc": addresses["MockUSDC"], "listings": listings}, f, indent=2)
    print(f"[+] Saved edge listings to {EDGE_LISTINGS}")

def write_deployment_record(payload):
    os.makedirs(os.path.dirname(DEPLOYMENT_RECORD), exist_ok=True)
    with open(DEPLOYMENT_RECORD, "w") as f:
        json.dump(payload, f, indent=2)
    print(f"[+] Saved deployment record to {DEPLOYMENT_RECORD}")

def generate_mock_addresses():
    print("[!] AVALANCHE_CHAIN_PRIVATE_KEY environment variable is not set.")
    print("[*] BlockAcre is running in SIMULATION MODE (no Fuji bytecode).")
    w3_temp = Web3()
    new_acc = w3_temp.eth.account.create()
    print(f"[+] Generated wallet: {new_acc.address}")
    print(f"[+] Private Key: {new_acc.key.hex()}")
    print("[*] To run on-chain: set AVALANCHE_CHAIN_PRIVATE_KEY, fund via the Fuji faucet, run this script again.")
    print(f"[*] Faucet: {FUJI.get('faucetUrl')}")

    write_addresses(PLACEHOLDER_ADDRESSES)
    write_edge_listings(PLACEHOLDER_ADDRESSES)
    write_deployment_record({
        "live": False,
        "chainId": FUJI_CHAIN_ID,
        "network": FUJI.get("name"),
        "explorerUrl": EXPLORER,
        "note": "Placeholder addresses. Set AVALANCHE_CHAIN_PRIVATE_KEY and redeploy.",
        "contracts": {},
    })
    print("[+] Simulation setup completed successfully!")
    sys.exit(0)

if not PRIVATE_KEY:
    generate_mock_addresses()

w3 = Web3(Web3.HTTPProvider(FUJI_RPC_URL))
if not w3.is_connected():
    print("[Error] Failed to connect to Avalanche Fuji RPC node.")
    sys.exit(1)

chain_id = w3.eth.chain_id
if chain_id != FUJI_CHAIN_ID:
    print(f"[Error] Connected to chain {chain_id}, expected Fuji {FUJI_CHAIN_ID}.")
    sys.exit(1)

deployer_account = w3.eth.account.from_key(PRIVATE_KEY)
deployer_address = deployer_account.address
print(f"[*] Deploying from account: {deployer_address}")
print(f"[+] Balance: {w3.from_wei(w3.eth.get_balance(deployer_address), 'ether')} AVAX")
print(f"[*] Network: {FUJI.get('name')} ({chain_id})")

def load_artifact(name):
    path = os.path.join(ARTIFACTS_DIR, f"{name}.json")
    if not os.path.exists(path):
        print(f"[Error] Compiled contract artifact '{name}' not found at {path}. Run node scripts/compile.cjs first.")
        sys.exit(1)
    with open(path, "r") as f:
        return json.load(f)

def deploy_contract(name, *args):
    print(f"\n[*] Deploying {name}...")
    artifact = load_artifact(name)
    abi = artifact["abi"]
    bytecode = artifact["bytecode"]

    contract = w3.eth.contract(abi=abi, bytecode=bytecode)

    nonce = w3.eth.get_transaction_count(deployer_address)
    gas_price = w3.eth.gas_price

    tx_data = contract.constructor(*args).build_transaction({
        'from': deployer_address,
        'nonce': nonce,
        'gasPrice': gas_price,
        'chainId': chain_id,
    })

    try:
        gas_estimate = w3.eth.estimate_gas(tx_data)
        tx_data['gas'] = int(gas_estimate * 1.2)
    except Exception as e:
        print(f"[!] Gas estimation failed: {e}. Using default 3,000,000 gas.")
        tx_data['gas'] = 3000000

    signed_tx = w3.eth.account.sign_transaction(tx_data, PRIVATE_KEY)
    raw = getattr(signed_tx, "raw_transaction", getattr(signed_tx, "rawTransaction", None))
    tx_hash = w3.eth.send_raw_transaction(raw)
    print(f"[*] Broadcasted transaction. Hash: {hx(tx_hash)}")
    print(f"    {EXPLORER}/tx/{hx(tx_hash)}")

    receipt = w3.eth.wait_for_transaction_receipt(tx_hash, timeout=180)
    contract_address = receipt.contractAddress
    print(f"[+] Deployed {name} to: {contract_address}")
    print(f"    {EXPLORER}/address/{contract_address}")
    return contract_address, hx(tx_hash), receipt.blockNumber

def send_tx(fn, label):
    nonce = w3.eth.get_transaction_count(deployer_address)
    tx = fn.build_transaction({
        'from': deployer_address,
        'nonce': nonce,
        'gasPrice': w3.eth.gas_price,
        'chainId': chain_id,
    })
    try:
        tx['gas'] = int(w3.eth.estimate_gas(tx) * 1.2)
    except Exception:
        tx['gas'] = 300000
    signed = w3.eth.account.sign_transaction(tx, PRIVATE_KEY)
    raw = getattr(signed, "raw_transaction", getattr(signed, "rawTransaction", None))
    tx_hash = w3.eth.send_raw_transaction(raw)
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash, timeout=180)
    if receipt.status != 1:
        print(f"[Error] {label} reverted: {hx(tx_hash)}")
        sys.exit(1)
    print(f"[+] {label}: {EXPLORER}/tx/{hx(tx_hash)}")
    return hx(tx_hash)

def main():
    addresses = {}
    txs = {}

    usdc_address, usdc_tx, usdc_block = deploy_contract("MockUSDC")
    addresses["MockUSDC"] = usdc_address
    txs["MockUSDC"] = {"txHash": usdc_tx, "block": usdc_block, "address": usdc_address}

    deeds = [
        ("OnChainDeedLog_MalindiCove", "Malindi Cove Deed", "BA-MAL-COVE", "Malindi, Kilifi County", 150000, 14, "ipfs://QmT8rQvP2W1vJsd3R1a8c88f7c8u3d6b9a1z9y8x7w6v5u"),
        ("OnChainDeedLog_WatamuVilla", "Watamu Villa Deed", "BA-WAT-VILLA", "Watamu, Kilifi County", 350000, 16, "ipfs://QmWatamuVillaDeedHash0000000000000000000001"),
        ("OnChainDeedLog_MalindiComm", "Malindi Commercial Deed", "BA-MAL-COMM", "Malindi CBD, Kilifi County", 200000, 12, "ipfs://QmMalindiCommDeedHash0000000000000000000001"),
        ("OnChainDeedLog_WatamuHeights", "Watamu Heights Deed", "BA-WAT-HGT", "Watamu, Kilifi County", 250000, 16, "ipfs://QmY4b2vP2W1vJsd3R1a8c88f7c8u3d6b9a1z9y8x7w6v5a"),
    ]

    for key, name, symbol, location, value, yield_pct, deed_hash in deeds:
        addr, txh, block = deploy_contract(
            "OnChainDeedLog",
            name,
            symbol,
            location,
            value,
            yield_pct,
            deed_hash,
        )
        addresses[key] = addr
        txs[key] = {"txHash": txh, "block": block, "address": addr}

    addresses["OnChainDeedLog_Malindi"] = addresses["OnChainDeedLog_MalindiCove"]
    addresses["OnChainDeedLog_Watamu"] = addresses["OnChainDeedLog_WatamuHeights"]

    agent_key = os.getenv("AGENT_PRIVATE_KEY") or PRIVATE_KEY
    agent_address = w3.eth.account.from_key(agent_key).address
    developer_address = os.getenv("DEVELOPER_ADDRESS") or deployer_address
    guardian_address = os.getenv("GUARDIAN_ADDRESS") or deployer_address
    if guardian_address.lower() == deployer_address.lower():
        print("[!] GUARDIAN_ADDRESS is the deployer. For real funds use a separate (ideally cold or multisig) guardian,")
        print("    otherwise one leaked key can propose and confirm a new developer.")
    challenge_window = int(os.getenv("CHALLENGE_WINDOW_SECONDS", "86400"))

    escrow_artifact = load_artifact("AgenticMilestoneEscrow")
    schedule = load_schedule()
    for property_id, entry in schedule.items():
        key = entry["escrowKey"]
        escrow_address, escrow_tx, escrow_block = deploy_contract(
            "AgenticMilestoneEscrow",
            usdc_address,
            developer_address,
            agent_address,
            guardian_address,
            challenge_window,
        )
        addresses[key] = escrow_address
        txs[key] = {"txHash": escrow_tx, "block": escrow_block, "address": escrow_address, "milestones": []}

        escrow = w3.eth.contract(address=escrow_address, abi=escrow_artifact["abi"])
        for m in entry["milestones"]:
            amount = int(m["amountUsdc"]) * 10**6
            txh = send_tx(escrow.functions.addMilestone(amount), f"{key}.addMilestone({m['id']})")
            txs[key]["milestones"].append({"id": m["id"], "amountUsdc": m["amountUsdc"], "txHash": txh})

    # Backward-compatible alias: older UI paths read a single escrow address.
    addresses["AgenticMilestoneEscrow"] = addresses["AgenticMilestoneEscrow_MalindiCove"]

    write_addresses(addresses)
    write_edge_listings(addresses)
    write_deployment_record({
        "live": True,
        "chainId": FUJI_CHAIN_ID,
        "network": FUJI.get("name"),
        "rpcUrl": FUJI_RPC_URL,
        "explorerUrl": EXPLORER,
        "deployedAt": datetime.now(timezone.utc).isoformat(),
        "deployer": deployer_address,
        "developer": developer_address,
        "agent": agent_address,
        "guardian": guardian_address,
        "challengeWindowSeconds": challenge_window,
        "contracts": txs,
    })

    print("\n[+] Fuji deployment completed successfully!")
    print(f"[*] Agent (approveMilestone): {agent_address}")
    print(f"[*] Guardian (vetoMilestone): {guardian_address}")
    print(f"[*] Challenge window: {challenge_window}s")
    print(f"[*] Developer: {developer_address}")

if __name__ == "__main__":
    main()
