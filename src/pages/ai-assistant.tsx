import { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '../providers/auth-provider';
import {
  Bot,
  Send,
  User,
  Sparkles,
  AlertCircle,
  Wallet,
  ExternalLink,
  CheckCircle,
  Loader2,
  ArrowUpRight,
  Users,
  Coins,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { BrowserProvider, Contract, JsonRpcSigner } from 'ethers';
import { PAYROLL_DISBURSER_ABI, TREASURY_VAULT_ABI, ERC20_ABI } from '../lib/abis';

// ──────────────── Types ────────────────

interface TransactionPayload {
  contractAddress: string;
  functionName: string;
  params: unknown[];
  value?: string;
}

interface StagedAction {
  type: 'STAGED_PAYROLL_BATCH' | 'STAGED_TREASURY_TRANSFER' | 'STAGED_VAULT_DEPOSIT' | 'STAGED_VAULT_WITHDRAWAL';
  title: string;
  network: string;
  totalAmount: string;
  recipientCount?: number;
  payload: TransactionPayload;
}

interface AiResponse {
  message: string;
  action?: StagedAction;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  action?: StagedAction;
}

// ──────────────── Constants ────────────────

const AVALANCHE_CHAIN_ID = '0xa86a'; // 43114

const WELCOME_MESSAGE: ChatMessage = {
  role: 'assistant',
  content:
    "Welcome. I'm **PRIVIUM AI**, your enterprise Treasury & Payroll Co-Pilot on the Avalanche blockchain.\n\nI can assist with:\n\n• **Batch Payroll Preparation** — Calculate withholdings, USDC/AVAX conversions, and draft multi-wallet distribution payloads\n• **Treasury Rebalancing** — Analyze yield opportunities, propose vault allocations, and stage transfer transactions\n• **Audit & Anomaly Detection** — Review C-Chain activity, cross-reference block hashes, and flag unusual patterns\n\n**Please note:** I prepare and stage transactions for your review. I cannot sign or execute any on-chain movement — all transactions require your explicit multi-sig approval.\n\nHow can I assist you today?",
};

const SUGGESTIONS = [
  'Prepare payroll for the Engineering team this month',
  'Are there yield opportunities for our idle USDC?',
  'Review recent Avalanche C-Chain activity for anomalies',
  'Analyze our treasury portfolio health',
];

const FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL || 'https://mfxkgqrwwyvpdjvdtuwj.supabase.co'}/functions/v1/ai-assistant`;

// ──────────────── Wallet Helpers ────────────────

/** Request wallet connection and return signer + address */
async function connectWallet(): Promise<{ signer: JsonRpcSigner; address: string }> {
  if (!window.ethereum) {
    throw new Error('No wallet found. Please install Core or MetaMask browser extension.');
  }

  const provider = new BrowserProvider(window.ethereum);
  const accounts: string[] = await provider.send('eth_requestAccounts', []);
  if (!accounts || accounts.length === 0) {
    throw new Error('Wallet connection was rejected.');
  }

  // Switch to Avalanche C-Chain if not already
  const chainId = await provider.send('eth_chainId', []);
  if (chainId.toLowerCase() !== AVALANCHE_CHAIN_ID) {
    try {
      await provider.send('wallet_switchEthereumChain', [{ chainId: AVALANCHE_CHAIN_ID }]);
    } catch {
      // Chain not added yet — try to add it
      try {
        await provider.send('wallet_addEthereumChain', [
          {
            chainId: AVALANCHE_CHAIN_ID,
            chainName: 'Avalanche C-Chain',
            nativeCurrency: { name: 'AVAX', symbol: 'AVAX', decimals: 18 },
            rpcUrls: ['https://api.avax.network/ext/bc/C/rpc'],
            blockExplorerUrls: ['https://snowtrace.io'],
          },
        ]);
      } catch {
        throw new Error('Please switch your wallet to Avalanche C-Chain to continue.');
      }
    }
  }

  const signer = await provider.getSigner();
  return { signer, address: accounts[0] };
}

/** Execute a staged transaction via the user's connected wallet */
async function executeTransaction(
  action: StagedAction,
): Promise<{ hash: string }> {
  const { signer } = await connectWallet();

  // Pick the right ABI based on action type
  let abi: unknown;
  switch (action.type) {
    case 'STAGED_PAYROLL_BATCH':
      abi = PAYROLL_DISBURSER_ABI;
      break;
    case 'STAGED_VAULT_DEPOSIT':
    case 'STAGED_VAULT_WITHDRAWAL':
      abi = TREASURY_VAULT_ABI;
      break;
    case 'STAGED_TREASURY_TRANSFER':
      abi = ERC20_ABI;
      break;
    default:
      throw new Error(`Unknown action type: ${action.type}`);
  }

  const contract = new Contract(action.payload.contractAddress, abi, signer);
  const value = action.payload.value && action.payload.value !== '0'
    ? BigInt(action.payload.value)
    : 0n;

  const tx = await contract[action.payload.functionName](...action.payload.params, {
    value,
  } as never);

  const receipt = await tx.wait();
  return { hash: receipt.hash || tx.hash };
}

// ──────────────── StagedTransactionCard ────────────────

function StagedTransactionCard({
  action,
  onExecute,
  onDismiss,
}: {
  action: StagedAction;
  onExecute: () => void;
  onDismiss: () => void;
}) {
  const [executing, setExecuting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleExecute = useCallback(async () => {
    setExecuting(true);
    setError(null);
    try {
      const result = await executeTransaction(action);
      setTxHash(result.hash);
      setSuccess(true);
      onExecute();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Transaction failed';
      setError(message);
    } finally {
      setExecuting(false);
    }
  }, [action, onExecute]);

  const actionIcon = {
    STAGED_PAYROLL_BATCH: Users,
    STAGED_TREASURY_TRANSFER: ArrowUpRight,
    STAGED_VAULT_DEPOSIT: Coins,
    STAGED_VAULT_WITHDRAWAL: ArrowUpRight,
  }[action.type];

  const Icon = actionIcon || ArrowUpRight;
  const snowtraceUrl = txHash
    ? `https://snowtrace.io/tx/${txHash}`
    : null;

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-privium-500/20 bg-surface-800/60">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-surface-700/50 px-4 py-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-privium-500/10 text-privium-400">
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-surface-100">
            {action.title}
          </p>
          <p className="text-xs text-surface-500">{action.network}</p>
        </div>
        {success && (
          <div className="flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-xs font-medium text-success">
            <CheckCircle className="h-3.5 w-3.5" />
            Executed
          </div>
        )}
      </div>

      {/* Body */}
      <div className="space-y-2 px-4 py-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-surface-500">Total Amount</span>
          <span className="font-semibold text-surface-100">{action.totalAmount}</span>
        </div>
        {action.recipientCount !== undefined && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-surface-500">Recipients</span>
            <span className="text-surface-200">{action.recipientCount}</span>
          </div>
        )}
        <div className="flex items-center justify-between text-sm">
          <span className="text-surface-500">Contract</span>
          <span className="max-w-[160px] truncate font-mono text-xs text-surface-400">
            {action.payload.contractAddress}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-surface-500">Function</span>
          <span className="font-mono text-xs text-privium-400">
            {action.payload.functionName}()
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="border-t border-surface-700/50 px-4 py-3">
        {success && txHash ? (
          <a
            href={snowtraceUrl!}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-lg bg-surface-700/50 px-4 py-2 text-sm font-medium text-privium-400 transition-colors hover:bg-surface-700"
          >
            <ExternalLink className="h-4 w-4" />
            View on Snowtrace
          </a>
        ) : (
          <div className="flex items-center gap-2">
            <Button
              onClick={handleExecute}
              disabled={executing}
              size="sm"
              className="flex-1"
            >
              {executing ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  Signing...
                </>
              ) : (
                <>
                  <Wallet className="mr-1.5 h-4 w-4" />
                  Sign & Execute
                </>
              )}
            </Button>
            <button
              onClick={onDismiss}
              disabled={executing}
              className="rounded-lg px-3 py-2 text-xs text-surface-500 transition-colors hover:text-surface-300 disabled:opacity-50"
            >
              Dismiss
            </button>
          </div>
        )}

        {error && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-danger">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

// ──────────────── Message Bubble ────────────────

function MessageBubble({
  message,
  onDismissAction,
  onActionExecuted,
}: {
  message: ChatMessage;
  onDismissAction?: () => void;
  onActionExecuted?: () => void;
}) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      {/* Avatar */}
      <div
        className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${
          isUser
            ? 'bg-privium-500/10 text-privium-400'
            : 'bg-surface-800 text-privium-400'
        }`}
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>

      {/* Content */}
      <div className="max-w-[80%]">
        <div
          className={`rounded-2xl px-4 py-3 ${
            isUser
              ? 'bg-privium-500 text-white rounded-tr-sm'
              : 'bg-surface-800/80 text-surface-200 rounded-tl-sm border border-surface-700/50'
          }`}
        >
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {message.content}
          </p>
        </div>

        {/* Staged Transaction Card (assistant only) */}
        {!isUser && message.action && (
          <StagedTransactionCard
            action={message.action}
            onExecute={() => onActionExecuted?.()}
            onDismiss={() => onDismissAction?.()}
          />
        )}
      </div>
    </div>
  );
}

// ──────────────── Loading Bubbles ────────────────

function LoadingBubbles() {
  return (
    <div className="flex gap-3">
      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-surface-800 text-privium-400">
        <Bot className="h-4 w-4" />
      </div>
      <div className="max-w-[80%] rounded-2xl rounded-tl-sm border border-surface-700/50 bg-surface-800/80 px-4 py-3">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 animate-bounce rounded-full bg-surface-500 [animation-delay:0ms]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-surface-500 [animation-delay:150ms]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-surface-500 [animation-delay:300ms]" />
        </div>
      </div>
    </div>
  );
}

// ──────────────── Main Page ────────────────

export default function AIAssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { session } = useAuth();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!isLoading) {
      inputRef.current?.focus();
    }
  }, [isLoading]);

  const dismissAction = useCallback((index: number) => {
    setMessages((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], action: undefined };
      return updated;
    });
  }, []);

  const handleActionExecuted = useCallback((_index: number) => {
    // Card shows success state — no additional action needed
  }, []);

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    setError(null);
    const userMessage: ChatMessage = { role: 'user', content: trimmed };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch(FUNCTION_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token
            ? { Authorization: `Bearer ${session.access_token}` }
            : {}),
        },
        body: JSON.stringify({
          message: trimmed,
          history: messages
            .filter((m) => m !== WELCOME_MESSAGE)
            .map((m) => ({
              role: m.role,
              // Send the message content only (strip the action from history)
              content: m.content,
            })),
        }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body?.error || `Request failed (${response.status})`);
      }

      const data = await response.json();
      const parsed: AiResponse | undefined = data?.reply;

      if (!parsed) {
        throw new Error('No response received');
      }

      const assistantMsg: ChatMessage = {
        role: 'assistant',
        content: parsed.message,
        ...(parsed.action ? { action: parsed.action } : {}),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setError(message);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `I'm sorry, I encountered an error: ${message}. Please try again or check your connection.`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSuggestion = (suggestion: string) => {
    setInput(suggestion);
    inputRef.current?.focus();
  };

  const handleRetry = () => {
    const lastUserMessage = [...messages]
      .reverse()
      .find((m) => m.role === 'user');
    if (lastUserMessage) {
      setMessages((prev) => prev.slice(0, -1));
      setInput(lastUserMessage.content);
      setError(null);
    }
  };

  const hasActions = messages.some((m) => m.role === 'assistant' && m.action);

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-surface-800 px-6 py-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-privium-500/10 text-privium-400">
          <Bot className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-surface-100">PRIVIUM AI</h1>
          <p className="text-xs text-surface-500">Treasury & Payroll Co-Pilot • Avalanche</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {hasActions && (
            <span className="hidden rounded-full bg-privium-500/10 px-2.5 py-1 text-xs font-medium text-privium-400 sm:inline-flex">
              Transactions Available
            </span>
          )}
          {error && (
            <button
              onClick={handleRetry}
              className="flex items-center gap-1.5 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/20"
            >
              <AlertCircle className="h-3.5 w-3.5" />
              Retry
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto max-w-3xl space-y-6">
          {messages.map((msg, i) => (
            <MessageBubble
              key={i}
              message={msg}
              onDismissAction={() => dismissAction(i)}
              onActionExecuted={() => handleActionExecuted(i)}
            />
          ))}

          {/* Loading indicator */}
          {isLoading && <LoadingBubbles />}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Suggestions (shown when only welcome message) */}
      {messages.length === 1 && !isLoading && (
        <div className="px-6 pb-4">
          <div className="mx-auto max-w-3xl">
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-surface-500">
              <Sparkles className="h-3.5 w-3.5" />
              Suggested questions
            </div>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => handleSuggestion(suggestion)}
                  className="rounded-full border border-surface-700 bg-surface-800/50 px-3.5 py-1.5 text-xs text-surface-400 transition-all duration-150 hover:border-privium-500/30 hover:bg-privium-500/5 hover:text-privium-400 active:scale-95"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Input area */}
      <div className="border-t border-surface-800 px-6 py-4">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-end gap-3 rounded-xl border border-surface-700 bg-surface-800/50 px-4 py-3 transition-colors focus-within:border-privium-500/40 focus-within:bg-surface-800">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about payroll, treasury, audits, or Avalanche..."
              rows={1}
              className="max-h-32 flex-1 resize-none bg-transparent text-sm text-surface-200 placeholder-surface-500 outline-none"
              disabled={isLoading}
              aria-label="Message input"
            />
            <Button
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              size="sm"
              className="flex-shrink-0"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
          <p className="mt-1.5 text-[10px] text-surface-600">
            PRIVIUM AI produces draft transaction payloads for your review. Transactions require your explicit wallet signature.
          </p>
        </div>
      </div>
    </div>
  );
}