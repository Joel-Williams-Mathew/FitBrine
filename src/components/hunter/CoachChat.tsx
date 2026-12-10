import { useEffect, useRef, useState } from "react";
import { Bot, BrainCircuit, RefreshCw, Send, ShieldCheck, Sparkles, User } from "lucide-react";
import {
  COACH_SUGGESTIONS,
  type CoachContext,
  type CoachMessage,
} from "@/domain/coach";
import {
  askCoach,
  isCoachAiConfigured,
  type CoachAiConfig,
  type CoachEngine,
} from "@/lib/coachClient";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

interface ChatEntry {
  id: string;
  role: "user" | "assistant";
  text: string;
  engine?: CoachEngine;
}

interface CoachChatProps {
  context: CoachContext;
  aiConfig: CoachAiConfig | null;
  aiEnabled: boolean;
  onOpenAiSettings: () => void;
}

const WELCOME =
  "System Assistant online. I read your training record on this device and answer from it.\n\n" +
  "A free hosted model is connected with no setup, so you can ask anything — last week's analysis, " +
  "rank outlook, load advice, or something like \"what should I do for my chest day?\". Connect " +
  "your own key for higher quality and reliability.";

let messageSequence = 0;
function nextId(): string {
  messageSequence += 1;
  return `coach-${messageSequence}`;
}

export function CoachChat({ context, aiConfig, aiEnabled, onOpenAiSettings }: CoachChatProps) {
  const aiConfigured = isCoachAiConfigured(aiConfig);
  const [entries, setEntries] = useState<ChatEntry[]>([
    { id: nextId(), role: "assistant", text: WELCOME },
  ]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>(COACH_SUGGESTIONS);
  const [engine, setEngine] = useState<CoachEngine | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [needsAi, setNeedsAi] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setEngine(null);
  }, [aiConfig, aiEnabled]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [entries, pending]);

  const send = async (raw: string) => {
    const question = raw.trim();
    if (!question || pending) return;

    const history: CoachMessage[] = entries.map((entry) => ({
      role: entry.role,
      content: entry.text,
    }));

    setEntries((current) => [
      ...current,
      { id: nextId(), role: "user", text: question },
    ]);
    setInput("");
    setPending(true);
    setConnectionError(null);
    setNeedsAi(false);

    try {
      const reply = await askCoach(question, context, history, aiConfig);
      setEngine(reply.engine);
      setSuggestions(reply.suggestions);
      setConnectionError(reply.error ?? null);
      setNeedsAi(Boolean(reply.needsAi));
      setEntries((current) => [
        ...current,
        {
          id: nextId(),
          role: "assistant",
          text: reply.text,
          engine: reply.engine,
        },
      ]);
    } catch {
      setEntries((current) => [
        ...current,
        {
          id: nextId(),
          role: "assistant",
          text: "Something interrupted that request. Try again, or ask about last week or your rank.",
        },
      ]);
    } finally {
      setPending(false);
    }
  };

  const reset = () => {
    setEntries([{ id: nextId(), role: "assistant", text: WELCOME }]);
    setSuggestions(COACH_SUGGESTIONS);
    setInput("");
    setPending(false);
    setConnectionError(null);
    setNeedsAi(false);
  };

  const badgeLabel =
    engine === "ai"
      ? "AI online"
      : engine === "local"
        ? "Local engine"
        : aiEnabled
          ? aiConfigured
            ? "AI ready"
            : "Free model"
          : "Local engine";
  const live = engine === "ai" || (engine === null && aiEnabled);

  return (
    <div className="panel flex flex-col p-3 sm:p-4">
      <div className="panel-inner flex min-h-0 flex-col">
        <div className="flex items-start justify-between gap-2 border-b border-white/[0.06] pb-3">
          <div className="min-w-0">
            <p className="eyebrow flex items-center gap-2">
              <Sparkles className="h-3 w-3 text-violet" /> System Assistant
            </p>
            <p className="mt-1 text-[10px] text-mist/60">
              Grounded in your logged training — not a generic chatbot.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[8px] font-semibold uppercase tracking-[0.1em]",
                live
                  ? "border-cyan/30 bg-cyan/[0.08] text-cyan"
                  : "border-white/10 bg-white/[0.03] text-mist/60",
              )}
            >
              <span className="h-1 w-1 rounded-full bg-current" />
              {badgeLabel}
            </span>
            <button
              type="button"
              onClick={onOpenAiSettings}
              aria-label="AI connection settings"
              title={aiConfigured ? "Manage AI connection" : "Connect an AI model"}
              className={cn(
                "focus-ring grid h-7 w-7 place-items-center rounded-md border transition",
                aiConfigured
                  ? "border-cyan/25 text-cyan/80 hover:border-cyan/50 hover:text-cyan"
                  : "border-white/[0.07] text-mist/60 hover:border-white/15 hover:text-ice",
              )}
            >
              <BrainCircuit className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={reset}
              aria-label="Start a new conversation"
              className="focus-ring grid h-7 w-7 place-items-center rounded-md border border-white/[0.07] text-mist/60 transition hover:border-white/15 hover:text-ice"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div
          className="mt-3 max-h-[52vh] min-h-[320px] flex-1 space-y-3 overflow-y-auto pr-1"
          aria-live="polite"
          aria-label="Assistant conversation"
        >
          {entries.map((entry) => (
            <Message key={entry.id} entry={entry} />
          ))}
          {pending ? <TypingIndicator /> : null}
          <div ref={endRef} />
        </div>

        <div className="mt-3 space-y-2 border-t border-white/[0.06] pt-3">
          {connectionError ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-400/25 bg-red-500/10 px-3 py-2">
              <p className="min-w-0 flex-1 text-[10px] leading-relaxed text-red-300">
                Connection problem: {connectionError}
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={onOpenAiSettings}
              >
                Check connection
              </Button>
            </div>
          ) : null}

          {needsAi && !aiConfigured ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-violet/25 bg-violet/[0.07] px-3 py-2">
              <p className="min-w-0 flex-1 text-[10px] leading-relaxed text-mist/75">
                I couldn't reach a live model. Connect your own OpenAI, OpenRouter, Gemini or Groq
                key for a reliable connection, or try again in a moment.
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onOpenAiSettings}
              >
                <BrainCircuit className="h-3.5 w-3.5" />
                Connect AI
              </Button>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-1.5">
            {suggestions.slice(0, 4).map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => void send(suggestion)}
                disabled={pending}
                className="focus-ring rounded-full border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 text-[10px] text-mist/75 transition hover:border-cyan/30 hover:text-ice disabled:opacity-40"
              >
                {suggestion}
              </button>
            ))}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void send(input);
            }}
            className="flex items-end gap-2"
          >
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send(input);
                }
              }}
              rows={1}
              placeholder="Ask anything — last week, rank, load, or a workout plan…"
              aria-label="Message the assistant"
              className="focus-ring max-h-28 min-h-[42px] flex-1 resize-none rounded-lg border border-white/[0.08] bg-black/25 px-3 py-2.5 text-[12px] text-ice placeholder:text-mist/35"
            />
            <button
              type="submit"
              disabled={pending || input.trim().length === 0}
              aria-label="Send message"
              className="focus-ring grid h-[42px] w-[42px] shrink-0 place-items-center rounded-lg border border-cyan/30 bg-cyan/[0.12] text-cyan transition hover:bg-cyan/[0.2] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>

          <p className="flex items-center gap-1 text-[8px] leading-relaxed text-mist/35">
            <ShieldCheck className="h-2.5 w-2.5" />
            Estimates from self-reported data, not medical advice. AI mode sends aggregates only —
            never your notes.
          </p>
        </div>
      </div>
    </div>
  );
}

function Message({ entry }: { entry: ChatEntry }) {
  const isUser = entry.role === "user";
  return (
    <div className={cn("flex items-start gap-2", isUser && "flex-row-reverse")}>
      <span
        className={cn(
          "mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border",
          isUser
            ? "border-white/10 bg-white/[0.04] text-mist/70"
            : "border-violet/30 bg-violet/[0.1] text-violet",
        )}
        aria-hidden
      >
        {isUser ? <User className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
      </span>
      <div
        className={cn(
          "max-w-[85%] rounded-xl border px-3 py-2",
          isUser
            ? "border-cyan/20 bg-cyan/[0.07]"
            : "border-white/[0.06] bg-white/[0.02]",
        )}
      >
        <p className="whitespace-pre-wrap break-words text-[12px] leading-relaxed text-ice/90">
          {entry.text}
        </p>
        {!isUser && entry.engine ? (
          <p className="mt-1.5 text-[8px] uppercase tracking-[0.12em] text-mist/35">
            {entry.engine === "ai" ? "AI answer" : "Local model"}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-start gap-2">
      <span
        className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-violet/30 bg-violet/[0.1] text-violet"
        aria-hidden
      >
        <Bot className="h-3.5 w-3.5" />
      </span>
      <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
        <span className="flex items-center gap-1" aria-label="Assistant is thinking">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mist/50 [animation-delay:0ms]" />
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mist/50 [animation-delay:150ms]" />
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mist/50 [animation-delay:300ms]" />
        </span>
      </div>
    </div>
  );
}
