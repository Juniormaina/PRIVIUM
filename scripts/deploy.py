import os
import sys
import json
from web3 import Web3
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# ──────────────── Paths ────────────────
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARTIFACTS_DIR = os.path.join(BASE_DIR, "supabase", "functions", "avalanche", "contracts")
PUBLIC_ADDRESSES = os.path.join(BASE_DIR, "public", "addresses.json")
SRC_ADDRESSES = os.path.join(BASE_DIR, "src", "lib", "addresses.json")

# ──────────────── Config ────────────────
FUJI_RPC_URL = "https://api.avax-test.network/ext/bc/C/rpc"
PRIVATE_KEY = os.getenv("AVALANCHE_CHAIN_PRIVATE_KEY")

def generate_mock_addresses():
    mock_addresses = {
        "MockUSDC": Web3.to_checksum_address("0x5425890298aed601295a3802fa65be015090aa53"),
        "OnChainDeedLog_Malindi": Web3.to_checksum_address("0x89205A3A3b2A69De6Dbf7f01ED13B2108B2c43e7"),
        "OnChainDeedLog_Watamu": Web3.to_checksum_address("0x4b7f01ED13B2108B2c43e75425890298aed60122"),
        "AgenticMilestoneEscrow": Web3.to_checksum_address("0x1a8c88f7c8c3D6B9A1d9988f7C8b3D6B9A12108B")
    }
    
    # Generate a new random account for the user's convenience
    w3_temp = Web3()
    new_acc = w3_temp.eth.account.create()
    
    print("[!] AVALANCHE_CHAIN_PRIVATE_KEY environment variable is not set.")
    print("[*] BlockAcre is running in SIMULATION MODE.")
    print(f"[+] Generated new developer/agent wallet for you: {new_acc.address}")
    print(f"[+] Private Key: {new_acc.key.hex()}")
    print("[*] To run on-chain: set AVALANCHE_CHAIN_PRIVATE_KEY in your environment and run this script again.")
    print("[*] Fund your wallet using the Avalanche Fuji Faucet: https://core.app/tools/faucet/")
    
    # Save mock addresses
    for path in [PUBLIC_ADDRESSES, SRC_ADDRESSES]:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w") as f:
            json.dump(mock_addresses, f, indent=2)
        print(f"[+] Saved mock addresses to {path}")
    print("[+] Simulation setup completed successfully!")
    sys.exit(0)

if not PRIVATE_KEY:
    generate_mock_addresses()

# Connect to Fuji C-Chain
w3 = Web3(Web3.HTTPProvider(FUJI_RPC_URL))
if not w3.is_connected():
    print("[Error] Failed to connect to Avalanche RPC node.")
    sys.exit(1)

# Setup Deployer Account
deployer_account = w3.eth.account.from_key(PRIVATE_KEY)
deployer_address = deployer_account.address
print(f"[*] Deploying from account: {deployer_address}")
print(f"[+] Balance: {w3.from_wei(w3.eth.get_balance(deployer_address), 'ether')} AVAX")

def load_artifact(name):
    path = os.path.join(ARTIFACTS_DIR, f"{name}.json")
    if not os.path.exists(path):
        print(f"[Error] Compiled contract artifact '{name}' not found at {path}. Run npm run compile or node scripts/compile.cjs first.")
        sys.exit(1)
    with open(path, "r") as f:
        return json.load(f)

def deploy_contract(name, *args):
    print(f"\n[*] Deploying {name}...")
    artifact = load_artifact(name)
    abi = artifact["abi"]
    bytecode = artifact["bytecode"]
    
    contract = w3.eth.contract(abi=abi, bytecode=bytecode)
    
    # Build transaction
    nonce = w3.eth.get_transaction_count(deployer_address)
    gas_price = w3.eth.gas_price
    
    # Estimate gas
    tx_data = contract.constructor(*args).build_transaction({
        'from': deployer_address,
        'nonce': nonce,
        'gasPrice': gas_price
    })
    
    try:
        gas_estimate = w3.eth.estimate_gas(tx_data)
        tx_data['gas'] = int(gas_estimate * 1.2) # Add 20% buffer
    except Exception as e:
        print(f"[!] Gas estimation failed: {e}. Using default 3,000,000 gas.")
        tx_data['gas'] = 3000000

    # Sign transaction
    signed_tx = w3.eth.account.sign_transaction(tx_data, PRIVATE_KEY)
    
    # Send transaction
    tx_hash = w3.eth.send_raw_transaction(signed_tx.rawTransaction)
    print(f"[*] Broadcasted transaction. Hash: {tx_hash.hex()}")
    
    # Wait for receipt
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash, timeout=180)
    contract_address = receipt.contractAddress
    print(f"[+] Deployed {name} to: {contract_address}")
    return contract_address

def main():
    addresses = {}
    
    # 1. Deploy MockUSDC (Stablecoin)
    usdc_address = deploy_contract("MockUSDC")
    addresses["MockUSDC"] = usdc_address
    
    # 2. Deploy OnChainDeedLog for Malindi Cove (BA-MAL)
    # constructor params: name, symbol, location, propertyValue, annualYield, deedHash
    malindi_address = deploy_contract(
        "OnChainDeedLog",
        "Malindi Cove Deed",
        "BA-MAL",
        "Malindi",
        150000, # $150,000
        14,     # 14% yield
        "ipfs://QmT8rQvP2W1vJsd3R1a8c88f7c8u3d6b9a1z9y8x7w6v5u"
    )
    addresses["OnChainDeedLog_Malindi"] = malindi_address
    
    # 3. Deploy OnChainDeedLog for Watamu Heights (BA-WAT)
    watamu_address = deploy_contract(
        "OnChainDeedLog",
        "Watamu Heights Deed",
        "BA-WAT",
        "Watamu",
        250000, # $250,000
        16,     # 16% yield
        "ipfs://QmY4b2vP2W1vJsd3R1a8c88f7c8u3d6b9a1z9y8x7w6v5a"
    )
    addresses["OnChainDeedLog_Watamu"] = watamu_address
    
    # 4. Deploy AgenticMilestoneEscrow
    # For hackathon demonstration, we configure:
    # Stablecoin: USDC
    # Developer address: deployer_address (or mock developer wallet)
    # Agent address: deployer_address (so the auditor agent running with deployer key is verified)
    agent_address = deployer_address # AI agent wallet
    developer_address = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045" # Example Developer wallet (Vitalik's address or a random wallet)
    
    escrow_address = deploy_contract(
        "AgenticMilestoneEscrow",
        usdc_address,
        developer_address,
        agent_address
    )
    addresses["AgenticMilestoneEscrow"] = escrow_address
    
    # Save addresses to JSON files
    for path in [PUBLIC_ADDRESSES, SRC_ADDRESSES]:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w") as f:
            json.dump(addresses, f, indent=2)
        print(f"[+] Saved addresses to {path}")
        
    print("\n[+] Deployment completed successfully!")

if __name__ == "__main__":
    main()
