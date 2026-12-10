import { useEffect, useState } from "react";
import { CircleCheck, Eye, EyeOff, KeyRound, ShieldCheck, Wifi } from "lucide-react";
import {
  COACH_PROVIDER_ORDER,
  COACH_PROVIDERS,
  testCoachConnection,
  type CoachAiConfig,
  type CoachProviderId,
} from "@/lib/coachClient";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { cn } from "@/lib/utils";

interface CoachAiDialogProps {
  open: boolean;
  onClose: () => void;
  config: CoachAiConfig | null;
  onSave: (config: CoachAiConfig) => void;
  onClear: () => void;
}

type TestState = { ok: boolean; message: string } | null;

export function CoachAiDialog({ open, onClose, config, onSave, onClear }: CoachAiDialogProps) {
  const [provider, setProvider] = useState<CoachProviderId>("free");
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [test, setTest] = useState<TestState>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const preset = config ? COACH_PROVIDERS[config.provider] : COACH_PROVIDERS.free;
    setProvider(config?.provider ?? "free");
    setBaseUrl(config?.baseUrl ?? preset.baseUrl);
    setModel(config?.model ?? preset.model);
    setApiKey(config?.apiKey ?? "");
    setShowKey(false);
    setError(null);
    setTest(null);
    setTesting(false);
  }, [open, config]);

  const preset = COACH_PROVIDERS[provider];
  const draft: CoachAiConfig = {
    provider,
    baseUrl: baseUrl.trim(),
    model: model.trim(),
    apiKey: apiKey.trim(),
  };

  const changeProvider = (next: CoachProviderId) => {
    setProvider(next);
    const nextPreset = COACH_PROVIDERS[next];
    setBaseUrl(nextPreset.baseUrl);
    setModel(nextPreset.model);
    setError(null);
    setTest(null);
  };

  const validate = (): string | null => {
    if (!draft.baseUrl) return "Enter the API base URL.";
    if (!/^https?:\/\//i.test(draft.baseUrl)) {
      return "The base URL must start with http:// or https://.";
    }
    if (!draft.model) return "Enter a model name.";
    if (!preset.keyOptional && !draft.apiKey) {
      return `Enter your ${preset.label} API key.`;
    }
    return null;
  };

  const handleTest = async () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      setTest(null);
      return;
    }
    setError(null);
    setTesting(true);
    setTest(null);
    const result = await testCoachConnection(draft);
    setTest(result);
    setTesting(false);
  };

  const handleSave = () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    onSave(draft);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="NEURAL LINK"
      title="Connect an AI model"
      subtitle="Add a provider key so the assistant can answer open-ended questions. The key stays in this browser."
      size="md"
      accent="#8B5CF6"
      footer={
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {config ? (
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                onClear();
                onClose();
              }}
            >
              Disconnect
            </Button>
          ) : (
            <span className="text-[10px] text-mist/45">
              Without a saved connection the free model is used automatically.
            </span>
          )}
          <div className="flex items-center gap-2 sm:justify-end">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handleTest()}
              loading={testing}
            >
              <Wifi className="h-3.5 w-3.5" />
              Test
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={handleSave}>
              <CircleCheck className="h-3.5 w-3.5" />
              Save &amp; connect
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-violet/20 bg-violet/[0.06] p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-violet">
            <KeyRound className="h-3.5 w-3.5" /> Works out of the box
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-mist/65">
            The <strong className="font-semibold text-ice">Free model</strong> needs no key and is
            used automatically. It can be busy, so add your own key for reliability. Either way,
            only aggregate training numbers are sent — never your notes, record ids or personal
            details.
          </p>
        </div>

        <Field label="Provider" htmlFor="coach-provider">
          <Select
            id="coach-provider"
            value={provider}
            onChange={(event) => changeProvider(event.target.value as CoachProviderId)}
          >
            {COACH_PROVIDER_ORDER.map((id) => (
              <option key={id} value={id}>
                {COACH_PROVIDERS[id].label}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Base URL"
          htmlFor="coach-base-url"
          hint="Requests go to {base URL}/chat/completions."
        >
          <Input
            id="coach-base-url"
            value={baseUrl}
            onChange={(event) => {
              setBaseUrl(event.target.value);
              setTest(null);
            }}
            placeholder="https://api.openai.com/v1"
            spellCheck={false}
            autoComplete="off"
          />
        </Field>

        <Field label="Model" htmlFor="coach-model" hint={preset.hint}>
          <Input
            id="coach-model"
            value={model}
            onChange={(event) => {
              setModel(event.target.value);
              setTest(null);
            }}
            placeholder={preset.model || "model-name"}
            spellCheck={false}
            autoComplete="off"
          />
        </Field>

        <Field
          label="API key"
          htmlFor="coach-api-key"
          optional={preset.keyOptional}
          hint={
            preset.keyOptional
              ? "Not required for this provider."
              : "Stored in this browser's local storage."
          }
        >
          <div className="relative">
            <Input
              id="coach-api-key"
              type={showKey ? "text" : "password"}
              value={apiKey}
              onChange={(event) => {
                setApiKey(event.target.value);
                setTest(null);
              }}
              placeholder={preset.keyOptional ? "Not required" : "sk-…"}
              spellCheck={false}
              autoComplete="off"
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowKey((value) => !value)}
              aria-label={showKey ? "Hide API key" : "Show API key"}
              className="focus-ring absolute right-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md text-mist/55 transition hover:text-ice"
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        {error ? (
          <p className="rounded-md border border-red-400/25 bg-red-500/10 px-3 py-2 text-[11px] leading-relaxed text-red-300">
            {error}
          </p>
        ) : null}

        {test ? (
          <p
            className={cn(
              "rounded-md border px-3 py-2 text-[11px] leading-relaxed",
              test.ok
                ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-300"
                : "border-red-400/25 bg-red-500/10 text-red-300",
            )}
          >
            {test.message}
          </p>
        ) : null}

        <p className="flex items-start gap-1.5 text-[9px] leading-relaxed text-mist/40">
          <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0" />
          For a production deployment, keep the key server-side in the Supabase Edge Function
          instead. This in-app connection is a convenience for instant use.
        </p>
      </div>
    </Modal>
  );
}
