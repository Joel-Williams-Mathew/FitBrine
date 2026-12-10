import { describe, expect, it } from "vitest";
import {
  COACH_PROVIDERS,
  getDefaultCoachAiConfig,
  isCoachAiConfigured,
} from "./coachClient";

describe("coach AI connection", () => {
  it("ships a keyless free provider that is ready by default", () => {
    expect(COACH_PROVIDERS.free.keyOptional).toBe(true);
    const config = getDefaultCoachAiConfig();
    expect(config.provider).toBe("free");
    expect(config.baseUrl).toContain("pollinations");
    expect(isCoachAiConfigured(config)).toBe(true);
  });

  it("requires a key for paid providers", () => {
    const base = { provider: "openai" as const, baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" };
    expect(isCoachAiConfigured({ ...base, apiKey: "" })).toBe(false);
    expect(isCoachAiConfigured({ ...base, apiKey: "sk-test" })).toBe(true);
  });

  it("does not treat a blank custom endpoint as configured", () => {
    expect(
      isCoachAiConfigured({ provider: "custom", baseUrl: "", model: "x", apiKey: "k" }),
    ).toBe(false);
  });
});
