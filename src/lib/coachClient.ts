import {
  answerLocally,
  buildCoachPayload,
  buildCoachSystemPrompt,
  COACH_SUGGESTIONS,
  type CoachContext,
  type CoachMessage,
} from "@/domain/coach";
import { isSupabaseConfigured, supabase } from "./supabase";

export type CoachEngine = "ai" | "local";

export type CoachProviderId =
  | "free"
  | "openai"
  | "openrouter"
  | "gemini"
  | "groq"
  | "ollama"
  | "custom";

export interface CoachProviderPreset {
  label: string;
  baseUrl: string;
  model: string;
  hint: string;
  keyOptional?: boolean;
  /** Path appended to the base URL. Defaults to /chat/completions. */
  endpoint?: string;
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number;
  /** Retry once on 429/5xx responses. */
  retry?: boolean;
}

export const COACH_PROVIDERS: Record<CoachProviderId, CoachProviderPreset> = {
  free: {
    label: "Free model (no key)",
    baseUrl: "https://text.pollinations.ai",
    model: "openai",
    hint: "Keyless hosted demo. Can be busy — add your own key for reliability.",
    keyOptional: true,
    endpoint: "/openai",
    timeoutMs: 25_000,
    retry: true,
  },
  openrouter: {
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openai/gpt-4o-mini",
    hint: "openrouter.ai/keys — free models are available.",
  },
  openai: {
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    hint: "platform.openai.com/api-keys",
  },
  gemini: {
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    model: "gemini-2.0-flash",
    hint: "aistudio.google.com/app/apikey",
  },
  groq: {
    label: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    model: "llama-3.3-70b-versatile",
    hint: "console.groq.com/keys",
  },
  ollama: {
    label: "Ollama (local)",
    baseUrl: "http://localhost:11434/v1",
    model: "llama3.1",
    hint: "Runs on your own machine — no API key required.",
    keyOptional: true,
  },
  custom: {
    label: "Custom OpenAI-compatible",
    baseUrl: "",
    model: "",
    hint: "Any endpoint that implements POST /chat/completions.",
  },
};

export const COACH_PROVIDER_ORDER: CoachProviderId[] = [
  "free",
  "openrouter",
  "openai",
  "gemini",
  "groq",
  "ollama",
  "custom",
];

export interface CoachAiConfig {
  provider: CoachProviderId;
  baseUrl: string;
  model: string;
  apiKey: string;
}

export interface CoachReply {
  text: string;
  engine: CoachEngine;
  suggestions: string[];
  error?: string;
  needsAi?: boolean;
}

const STORAGE_KEY = "fitbrine.coach.ai.v1";
const DISABLED_KEY = "fitbrine.coach.ai.off";
const REQUEST_TIMEOUT_MS = 45_000;

let edgeUnavailable = false;

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** The zero-setup keyless model used when no connection is saved. */
export function getDefaultCoachAiConfig(): CoachAiConfig {
  const preset = COACH_PROVIDERS.free;
  return {
    provider: "free",
    baseUrl: preset.baseUrl,
    model: preset.model,
    apiKey: "",
  };
}

export function isCoachAiConfigured(config: CoachAiConfig | null | undefined): boolean {
  if (!config) return false;
  if (!config.baseUrl.trim() || !config.model.trim()) return false;
  const preset = COACH_PROVIDERS[config.provider];
  if (!preset) return false;
  return preset.keyOptional === true || config.apiKey.trim().length > 0;
}

/** True when the user explicitly turned AI off with Disconnect. */
export function isCoachAiDisabled(): boolean {
  try {
    return storage()?.getItem(DISABLED_KEY) === "1";
  } catch {
    return false;
  }
}

export function readCoachAiConfig(): CoachAiConfig | null {
  if (isCoachAiDisabled()) return null;
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CoachAiConfig>;
    const provider = parsed.provider as CoachProviderId | undefined;
    if (!provider || !(provider in COACH_PROVIDERS)) return null;
    const preset = COACH_PROVIDERS[provider];
    const config: CoachAiConfig = {
      provider,
      baseUrl:
        typeof parsed.baseUrl === "string" && parsed.baseUrl.trim()
          ? parsed.baseUrl.trim()
          : preset.baseUrl,
      model:
        typeof parsed.model === "string" && parsed.model.trim()
          ? parsed.model.trim()
          : preset.model,
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
    };
    return isCoachAiConfigured(config) ? config : null;
  } catch {
    return null;
  }
}

export function saveCoachAiConfig(config: CoachAiConfig): void {
  try {
    const store = storage();
    if (!store) return;
    store.setItem(STORAGE_KEY, JSON.stringify(config));
    store.removeItem(DISABLED_KEY);
  } catch {
    /* Storage is unavailable or full; the connection still works this session. */
  }
}

export function clearCoachAiConfig(): void {
  try {
    const store = storage();
    if (!store) return;
    store.removeItem(STORAGE_KEY);
    store.setItem(DISABLED_KEY, "1");
  } catch {
    /* Nothing to clear. */
  }
}

function isLocalOnly(): boolean {
  return import.meta.env.VITE_COACH_MODE === "local";
}

function describeUpstreamError(status: number, body: string): string {
  try {
    const parsed = JSON.parse(body) as {
      error?: { message?: string } | string;
      message?: string;
    };
    const message =
      typeof parsed.error === "string"
        ? parsed.error
        : parsed.error?.message ?? parsed.message;
    if (message) return `${status}: ${message}`;
  } catch {
    /* Body was not JSON. */
  }
  if (status === 402) return "The free model is out of quota for now.";
  if (status === 429) return "The free model is rate-limited right now.";
  if (status >= 500) return "The free model is busy right now.";
  return `HTTP ${status}`;
}

interface CompletionMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function endpointFor(config: CoachAiConfig): string {
  const preset = COACH_PROVIDERS[config.provider];
  const suffix = preset?.endpoint ?? "/chat/completions";
  const base = config.baseUrl.replace(/\/+$/, "");
  return base.endsWith(suffix) ? base : `${base}${suffix}`;
}

async function requestCompletion(
  config: CoachAiConfig,
  messages: CompletionMessage[],
  options: { maxTokens: number; temperature: number },
): Promise<string> {
  const preset = COACH_PROVIDERS[config.provider];
  const endpoint = endpointFor(config);
  const timeout = preset?.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const attempts = preset?.retry ? 2 : 1;

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.apiKey.trim()) {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  }
  if (config.provider === "openrouter") {
    headers["HTTP-Referer"] =
      typeof window === "undefined" ? "https://fitbrine.vercel.app" : window.location.origin;
    headers["X-Title"] = "FITBRINE";
  }

  let lastError = new Error("The model did not respond.");

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: config.model,
          temperature: options.temperature,
          max_tokens: options.maxTokens,
          messages,
        }),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        const error = new Error(describeUpstreamError(response.status, detail));
        const retryable = response.status === 429 || response.status >= 500;
        if (retryable && attempt < attempts) {
          lastError = error;
          await wait(1200 * attempt);
          continue;
        }
        throw error;
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: unknown } }>;
      };
      const reply = data.choices?.[0]?.message?.content;
      if (typeof reply !== "string" || reply.trim().length === 0) {
        throw new Error("The model returned an empty answer.");
      }
      return reply.trim();
    } catch (error) {
      const aborted = error instanceof DOMException && error.name === "AbortError";
      lastError = aborted
        ? new Error("The model took too long to respond.")
        : error instanceof Error
          ? error
          : new Error("The request failed.");
      if (!aborted && attempt < attempts) {
        await wait(1200 * attempt);
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError;
}

async function callProvider(
  config: CoachAiConfig,
  question: string,
  context: CoachContext,
  history: CoachMessage[],
): Promise<string> {
  return requestCompletion(
    config,
    [
      { role: "system", content: buildCoachSystemPrompt(buildCoachPayload(context)) },
      ...history.slice(-8),
      { role: "user", content: question },
    ],
    { maxTokens: 900, temperature: 0.5 },
  );
}

/** Lightweight connectivity check used by the AI connection dialog. */
export async function testCoachConnection(
  config: CoachAiConfig,
): Promise<{ ok: boolean; message: string }> {
  if (!isCoachAiConfigured(config)) {
    return { ok: false, message: "Fill in the base URL, model and key first." };
  }
  try {
    await requestCompletion(
      config,
      [
        {
          role: "system",
          content: "You are a connection test. Reply with exactly one word: connected.",
        },
        { role: "user", content: "Ping" },
      ],
      { maxTokens: 16, temperature: 0 },
    );
    return { ok: true, message: "Connected. The assistant is ready." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Connection failed.",
    };
  }
}

function isEdgeCoachEnabled(): boolean {
  if (isLocalOnly()) return false;
  if (!isSupabaseConfigured || !supabase) return false;
  if (edgeUnavailable) return false;
  return true;
}

export async function askCoach(
  question: string,
  context: CoachContext,
  history: CoachMessage[] = [],
  config: CoachAiConfig | null = readCoachAiConfig(),
): Promise<CoachReply> {
  const localOnly = isLocalOnly();

  // A saved connection is user intent: surface failures instead of masking them.
  if (!localOnly && isCoachAiConfigured(config) && config) {
    try {
      const text = await callProvider(config, question, context, history);
      return { text, engine: "ai", suggestions: COACH_SUGGESTIONS };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error.";
      return {
        text:
          `I couldn't get a reply from ${COACH_PROVIDERS[config.provider].label}. ${message}\n\n` +
          "Open the AI connection panel to check the key, model and base URL.",
        engine: "local",
        suggestions: ["Analyze last week", "What should I train today?"],
        error: message,
      };
    }
  }

  // No saved connection: try the keyless free model automatically.
  if (!localOnly && !isCoachAiDisabled() && !config) {
    try {
      const text = await callProvider(getDefaultCoachAiConfig(), question, context, history);
      return { text, engine: "ai", suggestions: COACH_SUGGESTIONS };
    } catch {
      /* Free model unavailable — continue to the edge function or local engine. */
    }
  }

  if (isEdgeCoachEnabled() && supabase) {
    try {
      const { data, error } = await supabase.functions.invoke("coach", {
        body: {
          messages: [...history, { role: "user", content: question }].slice(-10),
          context: buildCoachPayload(context),
        },
      });

      if (error) throw error;
      const reply =
        data && typeof (data as { reply?: unknown }).reply === "string"
          ? ((data as { reply: string }).reply).trim()
          : "";

      if (reply) {
        return { text: reply, engine: "ai", suggestions: COACH_SUGGESTIONS };
      }
      throw new Error("Empty coach reply");
    } catch {
      edgeUnavailable = true;
    }
  }

  const local = answerLocally(question, context);
  return {
    text: local.text,
    engine: "local",
    suggestions: local.suggestions,
    needsAi: local.needsAi,
  };
}
