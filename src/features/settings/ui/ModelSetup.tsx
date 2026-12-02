import { useState } from "react";
import { Modal } from "../../../shared/ui/Modal";
import { SecondaryButton } from "../../../shared/ui/SecondaryButton";
import {
  PROVIDER_GROUPS,
  providersInGroup,
  type Provider,
} from "../model/connection";
import { ConnectionStatus } from "./ConnectionStatus";
import { ModelPicker } from "./ModelPicker";
import { useModelConnection, type ModelConnection } from "./useModelConnection";

/** The provider's key page; opened outside the webview when the shell can. */
async function openKeyPage(url: string) {
  try {
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    await openUrl(url);
  } catch {
    void window.open(url, "_blank", "noreferrer");
  }
}

/**
 * The screen that lets quireth stop refusing.
 *
 * A provider is the unit of choice; the model list follows it. The key is per
 * provider, not per model, so switching models never asks for it again. A key
 * the learner pastes is sent to the provider once to check it, and kept only in
 * the OS keychain.
 */
export function ModelSetup({ onClose }: { onClose: () => void }) {
  const connection = useModelConnection();

  return (
    <Modal
      onClose={onClose}
      title="Model connection"
      description="Choose the provider quireth asks, and bring your own key."
      size="md"
      fitViewport
    >
      <div className="px-4 pt-3 pb-4">
        <ConnectionStatus
          connected={connection.configured}
          keyState={connection.keyState}
          busy={connection.keyBusy}
          provider={connection.provider}
          model={connection.model}
          onForget={connection.forget}
          onCheck={() => void connection.checkKey()}
        />

        <p className="mt-2 text-[10.5px] leading-relaxed text-content/30">
          quireth has no server and no account of its own. Your documents go to
          the provider you choose, with the key you paste below; the key itself
          is kept in your OS keychain.
        </p>

        {PROVIDER_GROUPS.map((group) => (
          <section key={group.id} className="mt-5">
            <h3 className="text-[10.5px] font-medium tracking-[0.1em] text-content/35 uppercase">
              {group.label}
            </h3>
            <p className="mt-1 text-[10.5px] text-content/30">{group.note}</p>
            <ul
              role="radiogroup"
              aria-label={group.label}
              className="mt-2 border-t border-stroke/50"
            >
              {providersInGroup(group.id).map((provider) => (
                <ProviderRow
                  key={provider.id}
                  provider={provider}
                  connection={connection}
                />
              ))}
            </ul>
          </section>
        ))}

        <p className="mt-5 border-t border-stroke/50 pt-3 text-[10.5px] leading-relaxed text-content/30">
          The model lists travel with this build. Providers retire ids without
          asking, so a model that has just disappeared is a request the
          provider will reject in its own words.
        </p>
      </div>
    </Modal>
  );
}

function ProviderRow({
  provider,
  connection,
}: {
  provider: Provider;
  connection: ModelConnection;
}) {
  const selected = connection.choice?.providerId === provider.id;
  const modelId = selected ? (connection.choice?.modelId ?? null) : null;

  return (
    <li className="border-b border-stroke/50">
      <label className="flex cursor-pointer items-start gap-2.5 px-1 py-2.5 transition-colors hover:bg-content/4">
        <input
          type="radio"
          name="quireth-provider"
          className="peer sr-only"
          checked={selected}
          onChange={() => connection.selectProvider(provider.id)}
        />
        <span
          aria-hidden="true"
          className={`mt-[4px] grid size-3.5 shrink-0 place-items-center rounded-full border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-content/40 ${
            selected ? "border-content/55" : "border-content/20"
          }`}
        >
          {selected ? (
            <span className="size-1.5 rounded-full bg-content/75" />
          ) : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="truncate text-[12.5px] leading-snug text-content/85">
              {provider.name}
            </span>
            <code className="shrink-0 text-[9.5px] text-content/25">
              {provider.id}
            </code>
          </span>
          <span className="mt-0.5 block text-[10.5px] leading-snug text-content/40">
            {provider.note}
          </span>
        </span>
      </label>

      {selected && modelId != null ? (
        <div className="space-y-2 pr-1 pb-3 pl-[26px]">
          <ModelPicker
            provider={provider}
            value={modelId}
            onChange={connection.selectModel}
          />
          <KeyField provider={provider} connection={connection} />
        </div>
      ) : null}
    </li>
  );
}

function KeyField({
  provider,
  connection,
}: {
  provider: Provider;
  connection: ModelConnection;
}) {
  const [key, setKey] = useState("");
  const stored = connection.keyState === "stored";

  const save = async () => {
    await connection.saveKey(key);
    setKey("");
  };

  return (
    <div className="rounded-md border border-stroke/60 px-2 py-2">
      <div className="flex items-center gap-1.5">
        <input
          type="password"
          value={key}
          onChange={(event) => setKey(event.target.value)}
          autoComplete="off"
          spellCheck={false}
          placeholder={
            stored ? "Paste a new key to replace it" : "Paste your API key"
          }
          aria-label={`${provider.name} API key`}
          className="min-w-0 flex-1 rounded border border-stroke/70 bg-transparent px-2 py-1.5 text-[11px] text-content/85 placeholder:text-content/25 focus:border-content/25 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-content/30"
        />
        <SecondaryButton
          onClick={() => void save()}
          disabled={connection.keyBusy || key.trim().length === 0}
        >
          {connection.keyBusy ? "Saving…" : "Save key"}
        </SecondaryButton>
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-2">
        <p className="text-[10px] leading-relaxed text-content/35">
          {stored ? (
            "A key is stored for this provider."
          ) : (
            <a
              href={provider.consoleUrl}
              onClick={(event) => {
                event.preventDefault();
                void openKeyPage(provider.consoleUrl);
              }}
              className="underline underline-offset-2 hover:text-content/60"
            >
              Get a key from {provider.name}
            </a>
          )}
        </p>
        {stored ? (
          <button
            type="button"
            onClick={() => void connection.removeKey()}
            disabled={connection.keyBusy}
            className="shrink-0 text-[10px] text-content/35 underline underline-offset-2 hover:text-content/65 disabled:opacity-40"
          >
            Remove key
          </button>
        ) : null}
      </div>

      {connection.keyError ? (
        <p className="mt-1.5 text-[10px] leading-relaxed text-content/55">
          {connection.keyError}
        </p>
      ) : connection.keyNotice ? (
        <p className="mt-1.5 text-[10px] leading-relaxed text-content/40">
          {connection.keyNotice}
        </p>
      ) : null}
    </div>
  );
}
