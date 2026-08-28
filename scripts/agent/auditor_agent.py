import os
import sys
import json
from datetime import datetime
import subprocess

# ──────────────── Auto-Dependency Installer ────────────────
def install_dependencies():
    required_packages = {
        "chromadb": "chromadb",
        "web3": "web3",
        "dotenv": "python-dotenv"
    }
    for module_name, pip_name in required_packages.items():
        try:
            __import__(module_name)
        except ImportError:
            print(f"Module '{module_name}' not found. Installing '{pip_name}'...")
            try:
                subprocess.check_call([sys.executable, "-m", "pip", "install", pip_name])
                print(f"Successfully installed '{pip_name}'.")
            except Exception as e:
                print(f"Error installing package '{pip_name}': {e}")

install_dependencies()

from dotenv import load_dotenv
import chromadb
from web3 import Web3

# Load local environment variables
load_dotenv()

# ──────────────── Paths ────────────────
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DOCS_DIR = os.path.join(BASE_DIR, "scripts", "agent", "documents")
LOGS_FILE = os.path.join(BASE_DIR, "public", "agent_logs.json")
ADDRESSES_FILE = os.path.join(BASE_DIR, "public", "addresses.json")
ARTIFACTS_DIR = os.path.join(BASE_DIR, "supabase", "functions", "avalanche", "contracts")
FUJI_CONFIG_FILE = os.path.join(BASE_DIR, "shared", "fuji.json")

DUMMY_PRIVATE_KEY = "0x" + "1" * 64

def load_fuji_config():
    defaults = {
        "chainId": 43113,
        "rpcUrl": "https://api.avax-test.network/ext/bc/C/rpc",
        "explorerUrl": "https://testnet.snowtrace.io",
        "name": "Avalanche Fuji C-Chain",
    }
    if os.path.exists(FUJI_CONFIG_FILE):
        with open(FUJI_CONFIG_FILE, "r") as f:
            defaults.update(json.load(f))
    return defaults

FUJI = load_fuji_config()
FUJI_RPC_URL = FUJI["rpcUrl"]
FUJI_CHAIN_ID = int(FUJI["chainId"])
FUJI_EXPLORER = FUJI.get("explorerUrl", "https://testnet.snowtrace.io")

def get_valid_eth_key(key_str):
    if not key_str:
        return None
    clean = key_str[2:] if key_str.startswith("0x") else key_str
    if len(clean) == 64:
        try:
            int(clean, 16)
            return key_str
        except ValueError:
            pass
    return None

agent_key = get_valid_eth_key(os.getenv("AGENT_PRIVATE_KEY"))
deployer_key = get_valid_eth_key(os.getenv("AVALANCHE_CHAIN_PRIVATE_KEY"))
PRIVATE_KEY = agent_key or deployer_key

DRY_RUN = os.getenv("DRY_RUN", "0") == "1" or not PRIVATE_KEY
if not PRIVATE_KEY:
    PRIVATE_KEY = DUMMY_PRIVATE_KEY
    print("[!] AGENT_PRIVATE_KEY / AVALANCHE_CHAIN_PRIVATE_KEY is not set or invalid. Dry-run only.")

# ──────────────── Helper Functions ────────────────
def log_step(log_type, message, status="INFO", details=None):
    """Logs agent reasoning step to console and to public/agent_logs.json for the frontend UI"""
    timestamp = datetime.now().isoformat()
    log_entry = {
        "timestamp": timestamp,
        "type": log_type,
        "status": status,
        "message": message,
        "details": details or {}
    }
    
    print(f"[{status}] {message}")
    if details:
        print(f"    Details: {details}")

    # Read existing logs
    existing_logs = []
    if os.path.exists(LOGS_FILE):
        try:
            with open(LOGS_FILE, "r") as f:
                existing_logs = json.load(f)
        except Exception:
            existing_logs = []

    existing_logs.append(log_entry)
    
    # Keep only the last 100 logs
    existing_logs = existing_logs[-100:]

    try:
        os.makedirs(os.path.dirname(LOGS_FILE), exist_ok=True)
        with open(LOGS_FILE, "w") as f:
            json.dump(existing_logs, f, indent=2)
    except Exception as e:
        print(f"Failed to write agent logs: {e}")

# ──────────────── RAG Auditing Pipeline ────────────────
def run_rag_audit():
    log_step("AUDIT_START", "Starting Autonomous Escrow Auditor Agent RAG Pipeline", "START")
    
    # 1. Initialize Chroma Client
    log_step("CHROMA_INIT", "Initializing Chroma Vector DB local client...")
    chroma_client = chromadb.PersistentClient(path=os.path.join(BASE_DIR, "scripts", "agent", "chroma_db"))
    
    # 2. Get or Create Collection
    collection_name = "blockacre_developer_compliance"
    try:
        # Delete if exists to force re-indexing of documents
        chroma_client.delete_collection(collection_name)
    except Exception:
        pass
    collection = chroma_client.create_collection(collection_name)
    
    # 3. Read and Ingest compliance reports
    if not os.path.exists(DOCS_DIR):
        os.makedirs(DOCS_DIR, exist_ok=True)
        log_step("INGEST_ERROR", f"Documents directory '{DOCS_DIR}' was missing. Created it.", "WARNING")
        return False, "No documents found", None
        
    files = [f for f in os.listdir(DOCS_DIR) if f.endswith(".txt")]
    if not files:
        log_step("INGEST_ERROR", "No compliance reports found in documents folder.", "WARNING")
        return False, "No documents found", None

    for i, file_name in enumerate(files):
        file_path = os.path.join(DOCS_DIR, file_name)
        log_step("INGEST", f"Ingesting compliance document: {file_name} into ChromaDB")
        with open(file_path, "r", encoding="utf-8") as f:
            content = f.read()
            
        # Ingest document text. Chroma creates simple embeddings automatically
        collection.add(
            documents=[content],
            metadatas=[{"file_name": file_name, "ingested_at": datetime.now().isoformat()}],
            ids=[f"doc_{i}"]
        )
        
    log_step("CHROMA_INGEST_COMPLETE", f"Ingested {len(files)} documents successfully.")

    # 4. RAG Query: Check if foundation is complete
    query_text = "Is Milestone 1 (Foundation and Structural Groundwork) 100% complete and certified without defects?"
    log_step("QUERY", f"Performing vector search in Chroma DB. Query: '{query_text}'")
    
    results = collection.query(
        query_texts=[query_text],
        n_results=1
    )
    
    retrieved_doc = results["documents"][0][0] if results["documents"] else ""
    log_step("RETRIEVAL", "Retrieved relevant text chunks from Chroma DB vector store", "SUCCESS", {
        "source": results["metadatas"][0][0]["file_name"] if results["metadatas"] else "unknown",
        "snippet": retrieved_doc[:150] + "..."
    })

    checklist = parse_milestone_checklist(retrieved_doc)
    log_step("AUDIT_EVAL", "Structured milestone checklist parsed from retrieved document", "INFO", checklist)

    if checklist["approved"]:
        log_step("AUDIT_DECISION", checklist["reasoning"], "SUCCESS", {
            "proof_hash": checklist["proof_hash"],
            "milestone_id": checklist["milestone_id"],
            "inspector": checklist["inspector"],
            "certified": checklist["certified"],
        })
        return True, checklist["proof_hash"], retrieved_doc

    log_step("AUDIT_DECISION", checklist["reasoning"], "FAILED", checklist)
    return False, None, retrieved_doc


def parse_milestone_checklist(doc):
    """Require explicit milestone fields instead of a single keyword match."""
    text = doc or ""
    lower = text.lower()

    milestone_id = "1"
    for line in text.splitlines():
        if "milestone" in line.lower():
            digits = "".join(ch for ch in line if ch.isdigit())
            if digits:
                milestone_id = digits[0]
                break

    certified = "certified" in lower or "signed:" in lower or "signed off" in lower
    complete = "100% complete" in lower or "fully complete" in lower
    no_defects = "no outstanding structural defects" in lower or "no defects" in lower

    inspector = ""
    lines = text.splitlines()
    for i, line in enumerate(lines):
        stripped = line.strip()
        if stripped.lower().startswith("signed:"):
            after = stripped.split(":", 1)[-1].strip()
            inspector = after
            if not inspector and i + 1 < len(lines):
                inspector = lines[i + 1].strip()
            break
        if "county" in stripped.lower() and "inspector" in stripped.lower():
            inspector = stripped
            break

    proof_hash = ""
    for line in text.splitlines():
        if "ipfs://" in line.lower():
            idx = line.lower().index("ipfs://")
            proof_hash = line[idx:].strip()
            break
    if not proof_hash:
        proof_hash = "ipfs://unspecified"

    approved = bool(complete and certified and no_defects and inspector and proof_hash.startswith("ipfs://") and proof_hash != "ipfs://unspecified")

    if approved:
        reasoning = (
            f"Checklist PASS: Milestone {milestone_id} is 100% complete, certified, "
            f"no outstanding defects, inspector '{inspector}', proof {proof_hash}."
        )
    else:
        missing = []
        if not complete:
            missing.append("complete")
        if not certified:
            missing.append("certified")
        if not no_defects:
            missing.append("no_defects")
        if not inspector:
            missing.append("inspector")
        if proof_hash == "ipfs://unspecified":
            missing.append("proof_hash")
        reasoning = f"Checklist FAIL: missing {', '.join(missing)}."

    return {
        "milestone_id": milestone_id,
        "certified": certified,
        "complete": complete,
        "no_defects": no_defects,
        "inspector": inspector,
        "proof_hash": proof_hash,
        "approved": approved,
        "reasoning": reasoning,
    }

# ──────────────── On-Chain Execution ────────────────
def is_dummy_key(key):
    normalized = key.lower()
    if not normalized.startswith("0x"):
        normalized = "0x" + normalized
    return normalized == DUMMY_PRIVATE_KEY.lower()


def execute_milestone_release(proof_hash):
    log_step("ON_CHAIN_EXEC_START", f"Initiating releaseMilestone on {FUJI.get('name', 'Fuji')}...", "START")

    escrow_address = None
    if os.path.exists(ADDRESSES_FILE):
        try:
            with open(ADDRESSES_FILE, "r") as f:
                addresses = json.load(f)
                escrow_address = addresses.get("AgenticMilestoneEscrow")
        except Exception as e:
            print(f"Error reading addresses file: {e}")

    if not escrow_address:
        log_step("ON_CHAIN_ERROR", "Escrow address missing from public/addresses.json. Deploy first.", "ERROR")
        return False

    if DRY_RUN or is_dummy_key(PRIVATE_KEY):
        log_step("TX_DRY_RUN", "DRY_RUN or dummy key: RAG passed, not broadcasting. Set AGENT_PRIVATE_KEY and funded Fuji AVAX to release.", "WARNING", {
            "contract_address": escrow_address,
            "proof_hash": proof_hash,
            "explorer": FUJI_EXPLORER,
        })
        return False

    log_step("ON_CHAIN_CONNECT", f"Connecting to Fuji RPC: {FUJI_RPC_URL}")
    w3 = Web3(Web3.HTTPProvider(FUJI_RPC_URL))

    if not w3.is_connected():
        log_step("ON_CHAIN_ERROR", "Failed to connect to Avalanche Fuji RPC", "ERROR")
        return False

    chain_id = w3.eth.chain_id
    log_step("ON_CHAIN_CONNECT", f"Connected. Chain ID: {chain_id} (expected {FUJI_CHAIN_ID})")
    if chain_id != FUJI_CHAIN_ID:
        log_step("ON_CHAIN_ERROR", f"Wrong chain {chain_id}; refusing to send.", "ERROR")
        return False

    escrow_json_path = os.path.join(ARTIFACTS_DIR, "AgenticMilestoneEscrow.json")
    if not os.path.exists(escrow_json_path):
        log_step("ON_CHAIN_ERROR", f"Contract artifact not found at {escrow_json_path}. Compile first.", "ERROR")
        return False

    with open(escrow_json_path, "r") as f:
        artifact = json.load(f)
        escrow_abi = artifact["abi"]

    try:
        account = w3.eth.account.from_key(PRIVATE_KEY)
        agent_wallet = account.address
        log_step("ON_CHAIN_WALLET", f"AI Agent Wallet Address: {agent_wallet}")
    except Exception as e:
        log_step("ON_CHAIN_ERROR", f"Failed to initialize wallet from private key: {e}", "ERROR")
        return False

    checksum_escrow = Web3.to_checksum_address(escrow_address)
    if len(w3.eth.get_code(checksum_escrow)) == 0:
        log_step("ON_CHAIN_ERROR", f"No bytecode at {checksum_escrow}. Deploy to Fuji first.", "ERROR")
        return False

    escrow_contract = w3.eth.contract(address=checksum_escrow, abi=escrow_abi)

    try:
        contract_agent = escrow_contract.functions.agentAddress().call()
        log_step("ON_CHAIN_VALIDATION", f"On-chain configured agent: {contract_agent}")
        if contract_agent.lower() != agent_wallet.lower():
            log_step("ON_CHAIN_ERROR", "Agent wallet does not match escrow.agentAddress. Refusing to send.", "ERROR")
            return False
    except Exception as e:
        log_step("ON_CHAIN_ERROR", f"Could not read agentAddress from contract: {e}", "ERROR")
        return False

    release_amount = 15000000000  # 15,000 USDC (6 decimals)
    log_step("TX_BUILDING", f"Building releaseMilestone({release_amount}, '{proof_hash}')")

    try:
        agent_avax = w3.eth.get_balance(agent_wallet)
        log_step("TX_GAS_CHECK", f"Agent AVAX: {w3.from_wei(agent_avax, 'ether')} AVAX")
        if agent_avax == 0:
            log_step("ON_CHAIN_ERROR", f"Agent has 0 AVAX. Fund it from {FUJI.get('faucetUrl', 'the Fuji faucet')}.", "ERROR")
            return False

        nonce = w3.eth.get_transaction_count(agent_wallet)
        gas_price = w3.eth.gas_price
        tx = escrow_contract.functions.releaseMilestone(
            release_amount,
            proof_hash
        ).build_transaction({
            'chainId': chain_id,
            'gas': 300000,
            'gasPrice': gas_price,
            'nonce': nonce,
        })

        signed_tx = w3.eth.account.sign_transaction(tx, PRIVATE_KEY)
        raw_tx_bytes = getattr(signed_tx, "raw_transaction", getattr(signed_tx, "rawTransaction", None))
        log_step("TX_BROADCAST", "Broadcasting signed transaction to Avalanche Fuji...")
        tx_hash = w3.eth.send_raw_transaction(raw_tx_bytes)
        explorer_tx = f"{FUJI_EXPLORER}/tx/{tx_hash.hex()}"
        log_step("TX_PENDING", f"Broadcasted {tx_hash.hex()}. Waiting for receipt… {explorer_tx}")

        receipt = w3.eth.wait_for_transaction_receipt(tx_hash, timeout=120)
        if receipt.status == 1:
            log_step("TX_SUCCESS", "Milestone funding released on Fuji.", "SUCCESS", {
                "contract_address": checksum_escrow,
                "amount_usdc": "15,000 USDC",
                "proof_hash": proof_hash,
                "tx_hash": tx_hash.hex(),
                "block_number": receipt.blockNumber,
                "explorer": explorer_tx,
            })
            return True

        log_step("TX_FAILED", "Transaction reverted on-chain.", "ERROR", {"tx_hash": tx_hash.hex()})
        return False
    except Exception as e:
        log_step("TX_FAILED", f"Release failed: {e}", "ERROR")
        return False


# ──────────────── Main Execution Loop ────────────────
if __name__ == "__main__":
    if "--dry-run" in sys.argv:
        DRY_RUN = True
        log_step("DRY_RUN_FLAG", "CLI --dry-run: will not broadcast.", "INFO")

    approved, proof_hash, retrieved_doc = run_rag_audit()
    if approved:
        success = execute_milestone_release(proof_hash)
        if success:
            print("\n[+] Escrow milestone release executed on Fuji.")
        else:
            print("\n[!] Audit passed but on-chain release did not send (dry-run, missing gas, or deploy).")
            sys.exit(1)
    else:
        print("\n[Error] Audit failed. Escrow release conditions not met.")
        sys.exit(1)

