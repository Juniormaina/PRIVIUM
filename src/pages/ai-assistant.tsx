import { useState, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../providers/auth-provider';
import {
  Bot,
  Send,
  User,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { AppShell } from '../components/layout/app-shell';
import { FUJI } from '../lib/fuji';
import { buildLiveEscrowContext } from '../lib/escrow-context';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const WELCOME_MESSAGE: ChatMessage = {
  role: 'assistant',
  content:
    "Welcome. I'm the **BlockAcre escrow assistant** on **Avalanche Fuji C-Chain** (chain ID 43113).\n\nI can help you understand:\n\n• **Milestone escrow** — what is deposited, released, and still locked\n• **Auditor checklist** — progress reports and inspector notes the agent reviews\n• **Releases** — the auditor agent approves a milestone, a human guardian can veto during the window, then it releases. This chat cannot move funds.\n\n3% of each release is the platform fee; 97% goes to the developer. Deed shares are Fuji records, not a Kenyan title. There is no APY product.",
};

const SUGGESTIONS = [
  'How does milestone escrow work on Fuji?',
  'What does the auditor check before a release?',
  'How does the guardian veto window work?',
  'What is locked vs released for Malindi Cove?',
];

const FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL || 'https://mfxkgqrwwyvpdjvdtuwj.supabase.co'}/functions/v1/ai-assistant`;


/** Render **bold** spans from the assistant's light markdown, safely (no HTML). */
function renderInline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={i} className="font-semibold">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div
        className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${
          isUser
            ? 'bg-privium-500/10 text-privium-400'
            : 'bg-surface-800 text-privium-400'
        }`}
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>
      <div className="max-w-[88%] sm:max-w-[80%]">
        <div
          className={`rounded-2xl px-4 py-3 ${
            isUser
              ? 'bg-privium-500 text-white rounded-tr-sm'
              : 'bg-surface-800/80 text-surface-200 rounded-tl-sm border border-surface-700/50'
          }`}
        >
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {renderInline(message.content)}
          </p>
        </div>
      </div>
    </div>
  );
}

function LoadingBubbles() {
  return (
    <div className="flex gap-3">
      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-surface-800 text-privium-400">
        <Bot className="h-5 w-5" />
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

export default function AIAssistantPage() {
  const [searchParams] = useSearchParams();
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState(() => searchParams.get('q')?.trim() ?? '');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { session } = useAuth();

  useEffect(() => {
    const q = searchParams.get('q')?.trim();
    if (q) setInput(q);
  }, [searchParams]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!isLoading) {
      inputRef.current?.focus();
    }
  }, [isLoading]);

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
          context: await buildLiveEscrowContext().catch(() => ''),
          history: messages
            .filter((m) => m !== WELCOME_MESSAGE)
            .map((m) => ({
              role: m.role,
              content: m.content,
            })),
        }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body?.error || `Request failed (${response.status})`);
      }

      const data = await response.json();
      const parsed: { message?: string } | undefined = data?.reply;

      if (!parsed?.message) {
        throw new Error('No response received');
      }

      const reply = parsed.message;
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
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

  return (
    <AppShell>
    <div className="flex h-[calc(100vh-8rem)] flex-col">
      <div className="flex items-center gap-3 border-b border-surface-800 px-6 py-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-privium-500/10 text-privium-400">
          <Bot className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-surface-100">BlockAcre escrow assistant</h1>
          <p className="text-xs text-surface-500">Explains escrow only • {FUJI.name}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {error && (
            <button
              onClick={handleRetry}
              className="flex items-center gap-1.5 rounded-lg border border-danger/20 bg-danger/10 px-3 py-1.5 text-xs font-medium text-danger transition-colors hover:bg-danger/20"
            >
              <AlertCircle className="h-3.5 w-3.5" />
              Retry
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6" role="log" aria-live="polite" aria-label="Conversation" tabIndex={0}>
        <div className="mx-auto max-w-3xl space-y-6">
          {messages.map((msg, i) => (
            <MessageBubble key={i} message={msg} />
          ))}
          {isLoading && <LoadingBubbles />}
          <div ref={messagesEndRef} />
        </div>
      </div>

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

      <div className="border-t border-surface-800 px-6 py-4">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-end gap-3 rounded-xl border border-surface-700 bg-surface-800/50 px-4 py-3 transition-colors focus-within:border-privium-500/40 focus-within:bg-surface-800">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about escrow, milestones, or the auditor checklist..."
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
          <p className="mt-1.5 text-[11px] text-surface-500">
            Explanations only. Milestone releases are signed by the auditor agent on Fuji, not this chat.
          </p>
        </div>
      </div>
    </div>
    </AppShell>
  );
}
