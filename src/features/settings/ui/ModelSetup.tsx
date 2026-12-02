import { Modal } from "../../../shared/ui/Modal";
import {
  PROVIDER_GROUPS,
  providersInGroup,
  type Provider,
} from "../model/connection";
import { ConnectionStatus } from "./ConnectionStatus";
import { ModelPicker } from "./ModelPicker";
import { useModelConnection, type ModelConnection } from "./useModelConnection";

/**
 * The screen that lets quireth stop refusing.
 *
 * One row per provider, grouped by how the learner pays for it. A row is the
 * unit of choice: selecting it picks the provider and opens that provider's
 * model picker; choosing a model applies it immediately. Nothing here collects
 * a credential — pi owns sign-ins and keys — and nothing performs a connection
 * test, because pi answering is the only proof there can be.
 */
export function ModelSetup({ onClose }: { onClose: () => void }) {
  const connection = useModelConnection();
  const disabled = !connection.available;

  return (
    <Modal
      onClose={onClose}
      title="Model connection"
      description="Choose the provider and model quireth asks pi for."
      size="md"
      fitViewport
    >
      <div className="px-4 pt-3 pb-4">
        <ConnectionStatus
          available={connection.available}
          probed={connection.probed}
          rechecking={connection.rechecking}
          connected={connection.configured}
          chosen={connection.choice != null}
          provider={connection.provider}
          model={connection.model}
          onRecheck={connection.recheck}
          onForget={connection.forget}
        />

        <p className="mt-2 text-[10.5px] leading-relaxed text-content/30">
          Credentials are never entered here. pi keeps sign-ins and keys in{" "}
          <code className="text-content/45">~/.pi/agent</code>; quireth stores
          only the provider and model you pick below.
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
                  disabled={disabled}
                />
              ))}
            </ul>
          </section>
        ))}

        <p className="mt-5 border-t border-stroke/50 pt-3 text-[10.5px] leading-relaxed text-content/30">
          This catalog mirrors the providers pi ships with.{" "}
          <code className="text-content/45">pi --list-models</code> is the
          source of truth; models added or retired since this build will not
          appear here.
        </p>
      </div>
    </Modal>
  );
}

function ProviderRow({
  provider,
  connection,
  disabled,
}: {
  provider: Provider;
  connection: ModelConnection;
  disabled: boolean;
}) {
  const selected = connection.choice?.providerId === provider.id;
  const modelId = selected ? (connection.choice?.modelId ?? null) : null;

  return (
    <li className="border-b border-stroke/50">
      <label className="flex cursor-pointer items-start gap-2.5 px-1 py-2.5 transition-colors has-[:disabled]:cursor-default has-[:disabled]:opacity-45 hover:bg-content/4">
        <input
          type="radio"
          name="quireth-provider"
          className="peer sr-only"
          checked={selected}
          disabled={disabled}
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
            {provider.plan}
          </span>
        </span>
      </label>

      {selected && modelId != null ? (
        <div className="pr-1 pb-3 pl-[26px]">
          <ModelPicker
            provider={provider}
            value={modelId}
            onChange={connection.selectModel}
            disabled={disabled}
          />
        </div>
      ) : null}
    </li>
  );
}
