import {
  answerLocally,
  buildCoachPayload,
  COACH_SUGGESTIONS,
  type CoachContext,
  type CoachMessage,
} from "@/domain/coach";
import { isSupabaseConfigured, supabase } from "./supabase";

export type CoachEngine = "ai" | "local";

export interface CoachReply {
  text: string;
  engine: CoachEngine;
  suggestions: string[];
}

/**
 * The edge function is optional. If it is missing, not deployed, or the request
 * fails for any reason, we fall back to the deterministic engine so the assistant
 * never becomes unusable. We also remember a failure for the session to avoid
 * hammering a missing function on every message.
 */
let remoteUnavailable = false;

export function isAiCoachEnabled(): boolean {
  if (!isSupabaseConfigured || !supabase) return false;
  if (remoteUnavailable) return false;
  return import.meta.env.VITE_COACH_MODE !== "local";
}

export async function askCoach(
  question: string,
  context: CoachContext,
  history: CoachMessage[] = [],
): Promise<CoachReply> {
  if (isAiCoachEnabled() && supabase) {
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
      remoteUnavailable = true;
    }
  }

  const local = answerLocally(question, context);
  return { text: local.text, engine: "local", suggestions: local.suggestions };
}
