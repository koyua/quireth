import {
  AlertCircle,
  Check,
  CircleDashed,
  ExternalLink,
} from "../../../shared/ui/icons";
import { SecondaryButton } from "../../../shared/ui/SecondaryButton";
import { Shimmer } from "../../../shared/ui/Shimmer";
import { harnessUnavailableHint } from "../../../integrations/harness/core/availability";
import type { ModelOption, Provider } from "../model/connection";

/** pi's own site; opened outside the webview when the desktop shell can. */
async function openPiSite() {
  try {
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    await openUrl("https://pi.dev");
  } catch {
    void window.open("https://pi.dev", "_blank", "noreferrer");
  }
}

/**
 * The state line. Every sentence here is checkable against the app: whether
 * the pi binary was found, whether a model is stored, and whether the app
 * layer accepted it. There is no "Test connection" button because nothing in
 * quireth can prove pi will answer; the screen can only report what it knows.
 */
export function ConnectionStatus({
  available,
  probed,
  rechecking,
  connected,
  chosen,
  provider,
  model,
  onRecheck,
  onForget,
}: {
  available: boolean;
  probed: boolean;
  rechecking: boolean;
  connected: boolean;
  chosen: boolean;
  provider: Provider | undefined;
  model: ModelOption | undefined;
  onRecheck: () => void;
  onForget: () => void;
}) {
  if (!probed) {
    return (
      <div className="rounded-lg border border-stroke/60 px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <CircleDashed className="size-3.5 shrink-0 text-content/25" />
          <p className="text-[12px] text-content/55">
            <Shimmer>Checking for pi…</Shimmer>
          </p>
        </div>
      </div>
    );
  }

  if (!available) {
    return (
      <div className="rounded-lg border border-stroke/60 px-3 py-2.5">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-content/45" />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-content/85">
              Not connected — pi is not installed on this machine
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-content/45">
              quireth runs pi locally and has no provider of its own. Install
              it, then check again.{" "}
              <a
                href="https://pi.dev"
                onClick={(event) => {
                  event.preventDefault();
                  void openPiSite();
                }}
                className="inline-flex items-center gap-1 text-content/70 underline underline-offset-2 hover:text-content"
              >
                pi.dev
                <ExternalLink className="size-2.5" />
              </a>
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-content/30">
              {harnessUnavailableHint("pi")}
            </p>
          </div>
          <SecondaryButton onClick={onRecheck} disabled={rechecking}>
            {rechecking ? "Checking…" : "Check again"}
          </SecondaryButton>
        </div>
      </div>
    );
  }

  const detail =
    connected && provider && model
      ? `${provider.name} · ${model.name}`
      : chosen && provider && model
        ? `Applying ${provider.name} · ${model.name}…`
        : "Choose a provider and model below. Nothing is sent anywhere until then.";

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
            {connected && provider ? (
              <span className="text-content/30"> · pi asks {provider.name}</span>
            ) : null}
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-content/45">
            {detail}
          </p>
          {connected && provider && model ? (
            <p className="mt-1 text-[10px] text-content/30">
              <code>
                {provider.id}/{model.id}
              </code>{" "}
              · credentials live in pi, not here
            </p>
          ) : null}
        </div>
        {connected ? (
          <SecondaryButton onClick={onForget}>Disconnect</SecondaryButton>
        ) : null}
      </div>
    </div>
  );
}
