import { AlertCircle, Check, CircleDashed } from "../../../shared/ui/icons";
import { SecondaryButton } from "../../../shared/ui/SecondaryButton";
import type { ModelOption, Provider } from "../model/connection";
import type { KeyState } from "./useModelConnection";

/**
 * The state line. Every sentence here is checkable against the app: whether a
 * provider and model are chosen, whether a key is stored for that provider,
 * and whether the app layer accepted the result. There is no promise that the
 * key is valid — `Check key` asks the provider; this line only says what is
 * known without spending a request.
 */
export function ConnectionStatus({
  connected,
  keyState,
  busy,
  provider,
  model,
  onForget,
  onCheck,
}: {
  connected: boolean;
  keyState: KeyState;
  busy: boolean;
  provider: Provider | undefined;
  model: ModelOption | undefined;
  onForget: () => void;
  onCheck: () => void;
}) {
  if (!provider) {
    return (
      <div className="rounded-lg border border-stroke/60 px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <CircleDashed className="size-3.5 shrink-0 text-content/25" />
          <p className="text-[12px] text-content/55">
            Not connected — choose a provider and model below.
          </p>
        </div>
      </div>
    );
  }

  if (keyState === "checking") {
    return (
      <div className="rounded-lg border border-stroke/60 px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <CircleDashed className="size-3.5 shrink-0 text-content/25" />
          <p className="text-[12px] text-content/55">
            Checking for a {provider.name} key…
          </p>
        </div>
      </div>
    );
  }

  if (keyState === "missing") {
    return (
      <div className="rounded-lg border border-stroke/60 px-3 py-2.5">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-content/45" />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-content/85">
              Not connected — no {provider.name} key stored
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-content/45">
              Paste a key below. Nothing is sent anywhere until you generate a
              lesson or ask a question.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const detail =
    connected && model
      ? `${provider.name} · ${model.name}`
      : `Applying ${provider.name}${model ? ` · ${model.name}` : ""}…`;

  return (
    <div className="rounded-lg border border-stroke/60 bg-content/4 px-3 py-2.5">
      <div className="flex items-start gap-2.5">
        {connected ? (
          <Check className="mt-0.5 size-3.5 shrink-0 text-content/60" />
        ) : (
          <CircleDashed className="mt-0.5 size-3.5 shrink-0 text-content/25" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[12px] text-content/85">
            {connected ? "Connected" : "Not connected"}
            {connected ? (
              <span className="text-content/30"> · {provider.name}</span>
            ) : null}
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-content/45">
            {detail}
          </p>
          {connected && model ? (
            <p className="mt-1 text-[10px] text-content/30">
              <code>
                {provider.id}/{model.id}
              </code>{" "}
              · the key lives in your OS keychain
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <SecondaryButton onClick={onCheck} disabled={busy}>
            {busy ? "Checking…" : "Check key"}
          </SecondaryButton>
          <SecondaryButton onClick={onForget}>Forget model</SecondaryButton>
        </div>
      </div>
    </div>
  );
}
