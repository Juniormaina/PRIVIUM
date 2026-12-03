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
PUBLIC_DOCS_DIR = os.path.join(BASE_DIR, "public", "docs")
MILESTONES_FILE = os.path.join(BASE_DIR, "shared", "milestones.json")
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

def hx(h):
    """web3 v7 HexBytes.hex() drops the 0x prefix; explorers and the Hub need it."""
    v = h.hex() if hasattr(h, "hex") else str(h)
    return v if v.startswith("0x") else "0x" + v

FUJI = load_fuji_config()
# FUJI_RPC_URL env override exists for local test chains that also use chain ID 43113.
FUJI_RPC_URL = os.getenv("FUJI_RPC_URL") or FUJI["rpcUrl"]
FUJI_CHAIN_ID = int(FUJI["chainId"])
FUJI_EXPLORER = FUJI.get("explorerUrl", "https://testnet.snowtrace.io")

PRIVATE_KEY = os.getenv("AGENT_PRIVATE_KEY") or os.getenv("AVALANCHE_CHAIN_PRIVATE_KEY")
DRY_RUN = os.getenv("DRY_RUN", "0") == "1" or not PRIVATE_KEY
if not PRIVATE_KEY:
    PRIVATE_KEY = DUMMY_PRIVATE_KEY
    print("[!] AGENT_PRIVATE_KEY / AVALANCHE_CHAIN_PRIVATE_KEY is not set. Dry-run only.")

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
    
    # 3. Read and Ingest compliance reports (scripts/agent/documents, else public/docs)
    docs_dir = DOCS_DIR if os.path.isdir(DOCS_DIR) and any(f.endswith(".txt") for f in os.listdir(DOCS_DIR)) else PUBLIC_DOCS_DIR
    if not os.path.isdir(docs_dir):
        log_step("INGEST_ERROR", f"No documents directory found ({DOCS_DIR} or {PUBLIC_DOCS_DIR}).", "WARNING")
        return False, None, None

    files = [f for f in os.listdir(docs_dir) if f.endswith(".txt") and (not PROPERTY_PREFIX or f.startswith(PROPERTY_PREFIX))]
    if not files:
        log_step("INGEST_ERROR", "No compliance reports found in documents folder.", "WARNING")
        return False, "No documents found", None

    for i, file_name in enumerate(files):
        file_path = os.path.join(docs_dir, file_name)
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
    target_title = TARGET_MILESTONE_TITLE or "Foundation and Structural Groundwork"
    query_text = f"Is Milestone {TARGET_MILESTONE_NUMBER} ({target_title}) 100% complete and certified without defects?"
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

    if checklist["approved"] and str(checklist["milestone_id"]) != str(TARGET_MILESTONE_NUMBER):
        log_step("AUDIT_DECISION", (
            f"Report certifies milestone {checklist['milestone_id']} but the next open on-chain milestone "
            f"is {TARGET_MILESTONE_NUMBER}. Refusing to approve out of order."
        ), "FAILED", checklist)
        return False, None, retrieved_doc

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


STATUS_NAMES = ["Pending", "Approved", "Vetoed", "Released"]

# Set in __main__ from --property and the on-chain schedule.
PROPERTY_ID = "malindi"
PROPERTY_PREFIX = ""
TARGET_MILESTONE_NUMBER = 1
TARGET_MILESTONE_TITLE = ""


def load_schedule():
    with open(MILESTONES_FILE, "r") as f:
        data = json.load(f)
    return {k: v for k, v in data.items() if not k.startswith("_")}


def connect_escrow(property_id):
    """Return (w3, escrow_contract, account) or (None, None, None) with a logged reason."""
    schedule = load_schedule()
    entry = schedule.get(property_id)
    if not entry:
        log_step("ON_CHAIN_ERROR", f"Unknown property '{property_id}'. Known: {', '.join(schedule)}", "ERROR")
        return None, None, None

    addresses = {}
    if os.path.exists(ADDRESSES_FILE):
        with open(ADDRESSES_FILE, "r") as f:
            addresses = json.load(f)
    escrow_address = addresses.get(entry["escrowKey"]) or (addresses.get("AgenticMilestoneEscrow") if property_id == "malindi" else None)
    if not escrow_address:
        log_step("ON_CHAIN_ERROR", f"{entry['escrowKey']} missing from public/addresses.json. Deploy first.", "ERROR")
        return None, None, None

    w3 = Web3(Web3.HTTPProvider(FUJI_RPC_URL))
    if not w3.is_connected():
        log_step("ON_CHAIN_ERROR", "Failed to connect to Avalanche Fuji RPC", "ERROR")
        return None, None, None
    chain_id = w3.eth.chain_id
    if chain_id != FUJI_CHAIN_ID:
        log_step("ON_CHAIN_ERROR", f"Wrong chain {chain_id}; refusing to send.", "ERROR")
        return None, None, None

    with open(os.path.join(ARTIFACTS_DIR, "AgenticMilestoneEscrow.json"), "r") as f:
        abi = json.load(f)["abi"]

    checksum = Web3.to_checksum_address(escrow_address)
    if len(w3.eth.get_code(checksum)) == 0:
        log_step("ON_CHAIN_ERROR", f"No bytecode at {checksum}. Deploy to Fuji first.", "ERROR")
        return None, None, None

    account = None
    if not (DRY_RUN or is_dummy_key(PRIVATE_KEY)):
        account = w3.eth.account.from_key(PRIVATE_KEY)
    return w3, w3.eth.contract(address=checksum, abi=abi), account


def read_next_milestone(escrow):
    """(index, amount, status, title) of the first unreleased milestone, or None if all are released."""
    idx = escrow.functions.nextOpenMilestone().call()
    count = escrow.functions.milestoneCount().call()
    if idx >= count:
        return None
    amount, status, _approved_at, finalizable_at, _proof = escrow.functions.getMilestone(idx).call()
    return idx, amount, status, finalizable_at


def send(w3, account, fn, label):
    if account.address and w3.eth.get_balance(account.address) == 0:
        log_step("ON_CHAIN_ERROR", f"{account.address} has 0 AVAX. Fund it from {FUJI.get('faucetUrl', 'the Fuji faucet')}.", "ERROR")
        return None
    tx = fn.build_transaction({
        "from": account.address,
        "chainId": FUJI_CHAIN_ID,
        "nonce": w3.eth.get_transaction_count(account.address),
        "gasPrice": w3.eth.gas_price,
    })
    try:
        tx["gas"] = int(w3.eth.estimate_gas(tx) * 1.2)
    except Exception as e:
        log_step("TX_FAILED", f"{label} would revert: {e}", "ERROR")
        return None
    signed = w3.eth.account.sign_transaction(tx, PRIVATE_KEY)
    raw = getattr(signed, "raw_transaction", getattr(signed, "rawTransaction", None))
    tx_hash = w3.eth.send_raw_transaction(raw)
    log_step("TX_PENDING", f"{label}: broadcast {hx(tx_hash)}")
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash, timeout=120)
    if receipt.status != 1:
        log_step("TX_FAILED", f"{label} reverted on-chain.", "ERROR", {"tx_hash": hx(tx_hash)})
        return None
    return hx(tx_hash), receipt.blockNumber


def execute_milestone_approval(proof_hash):
    """Agent step: approve the next open milestone. Funds stay locked until the guardian window passes."""
    log_step("ON_CHAIN_EXEC_START", f"Approving next milestone for '{PROPERTY_ID}' on {FUJI.get('name', 'Fuji')}...", "START")
    w3, escrow, account = connect_escrow(PROPERTY_ID)
    if escrow is None:
        return False

    nxt = read_next_milestone(escrow)
    if nxt is None:
        log_step("AUDIT_DECISION", "All milestones already released.", "INFO")
        return False
    idx, amount, status, _ = nxt
    if STATUS_NAMES[status] != "Pending":
        log_step("ON_CHAIN_ERROR", f"Milestone {idx + 1} is {STATUS_NAMES[status]}, not Pending. Nothing to approve.", "WARNING")
        return False

    if account is None:
        log_step("TX_DRY_RUN", "DRY_RUN or no agent key: audit passed, not broadcasting approveMilestone.", "WARNING", {
            "contract_address": escrow.address, "milestone": idx + 1, "proof_hash": proof_hash,
        })
        return False

    contract_agent = escrow.functions.agentAddress().call()
    if contract_agent.lower() != account.address.lower():
        log_step("ON_CHAIN_ERROR", "Agent wallet does not match escrow.agentAddress. Refusing to send.", "ERROR")
        return False

    result = send(w3, account, escrow.functions.approveMilestone(idx, proof_hash), f"approveMilestone({idx})")
    if not result:
        return False
    tx_hash, block = result
    _, _, _, finalizable_at, _ = escrow.functions.getMilestone(idx).call()
    log_step("TX_APPROVED", f"Milestone {idx + 1} approved. Guardian can veto until {datetime.fromtimestamp(finalizable_at).isoformat()}.", "SUCCESS", {
        "property": PROPERTY_ID,
        "contract_address": escrow.address,
        "milestone": idx + 1,
        "amount_usdc": amount / 10**6,
        "proof_hash": proof_hash,
        "tx_hash": tx_hash,
        "block_number": block,
        "finalizable_at": finalizable_at,
        "explorer": f"{FUJI_EXPLORER}/tx/{tx_hash}",
    })
    return True


def execute_finalize():
    """Anyone can finalize once the challenge window has passed. Pays developer 97%, fee 3%."""
    log_step("ON_CHAIN_EXEC_START", f"Checking '{PROPERTY_ID}' for milestones ready to release...", "START")
    w3, escrow, account = connect_escrow(PROPERTY_ID)
    if escrow is None:
        return False
    nxt = read_next_milestone(escrow)
    if nxt is None:
        log_step("AUDIT_DECISION", "All milestones already released.", "INFO")
        return False
    idx, amount, status, finalizable_at = nxt
    if STATUS_NAMES[status] != "Approved":
        log_step("ON_CHAIN_ERROR", f"Milestone {idx + 1} is {STATUS_NAMES[status]}; only Approved milestones can be released.", "WARNING")
        return False
    now = w3.eth.get_block("latest")["timestamp"]
    if now < finalizable_at:
        log_step("ON_CHAIN_ERROR", f"Challenge window open for {finalizable_at - now}s more.", "WARNING")
        return False
    if account is None:
        log_step("TX_DRY_RUN", "DRY_RUN or no key: not broadcasting finalizeMilestone.", "WARNING")
        return False

    result = send(w3, account, escrow.functions.finalizeMilestone(idx), f"finalizeMilestone({idx})")
    if not result:
        return False
    tx_hash, block = result
    fee = amount * 300 // 10000
    log_step("TX_SUCCESS", f"Milestone {idx + 1} released on Fuji.", "SUCCESS", {
        "property": PROPERTY_ID,
        "contract_address": escrow.address,
        "milestone": idx + 1,
        "amount_usdc": amount / 10**6,
        "developer_usdc": (amount - fee) / 10**6,
        "fee_usdc": fee / 10**6,
        "tx_hash": tx_hash,
        "block_number": block,
        "explorer": f"{FUJI_EXPLORER}/tx/{tx_hash}",
    })
    return True


def resolve_target_from_chain():
    """Point the RAG query at the next open on-chain milestone (falls back to the JSON schedule)."""
    global TARGET_MILESTONE_NUMBER, TARGET_MILESTONE_TITLE
    entry = load_schedule().get(PROPERTY_ID, {})
    titles = [m["title"] for m in entry.get("milestones", [])]
    idx = 0
    try:
        _, escrow, _ = connect_escrow(PROPERTY_ID)
        if escrow is not None:
            nxt = read_next_milestone(escrow)
            idx = nxt[0] if nxt else len(titles)
    except Exception:
        pass
    TARGET_MILESTONE_NUMBER = idx + 1
    TARGET_MILESTONE_TITLE = titles[idx] if idx < len(titles) else ""


def arg_value(flag, default=None):
    if flag in sys.argv:
        i = sys.argv.index(flag)
        if i + 1 < len(sys.argv):
            return sys.argv[i + 1]
    return default


# ──────────────── Main ────────────────
# python scripts/agent/auditor_agent.py [--property malindi] [--dry-run]   audit + approveMilestone
# python scripts/agent/auditor_agent.py --property malindi --finalize      release after the guardian window
if __name__ == "__main__":
    if "--dry-run" in sys.argv:
        DRY_RUN = True
        log_step("DRY_RUN_FLAG", "CLI --dry-run: will not broadcast.", "INFO")

    PROPERTY_ID = arg_value("--property", "malindi")
    PROPERTY_PREFIX = arg_value("--docs-prefix", "")

    if "--finalize" in sys.argv:
        sys.exit(0 if execute_finalize() else 1)

    resolve_target_from_chain()
    approved, proof_hash, _doc = run_rag_audit()
    if not approved:
        print("\n[Error] Audit failed. Escrow approval conditions not met.")
        sys.exit(1)
    if execute_milestone_approval(proof_hash):
        print("\n[+] Milestone approved on Fuji. Run with --finalize after the guardian window to release funds.")
    else:
        print("\n[!] Audit passed but approveMilestone was not sent (dry-run, missing gas, wrong state, or not deployed).")
        sys.exit(1)
