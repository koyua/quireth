import { useId } from "react";
import { ChevronDown } from "../../../shared/ui/icons";
import type { Provider } from "../model/connection";

/**
 * The model select for one provider.
 *
 * A native select rather than a custom listbox: arrow keys, Home/End,
 * type-ahead and the platform menu all work without reimplementing them, and
 * it cannot paint underneath the dialog the way a floating list can.
 */
export function ModelPicker({
  provider,
  value,
  onChange,
  disabled = false,
}: {
  provider: Provider;
  value: string | null;
  onChange: (modelId: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const chosen = provider.models.find((model) => model.id === value);

  return (
    <div className="flex min-w-0 items-center gap-2">
      <label htmlFor={id} className="shrink-0 text-[10.5px] text-content/35">
        Model
      </label>
      <div className="relative min-w-0 flex-1">
        <select
          id={id}
          value={value ?? ""}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className="w-full appearance-none truncate rounded-md border border-stroke/80 bg-transparent py-1.5 pr-7 pl-2 text-[11.5px] text-content/75 transition-colors hover:text-content/95 focus:border-content/20 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40 disabled:cursor-default disabled:opacity-40"
        >
          {value ? null : (
            <option
              value=""
              disabled
              className="bg-background-base text-content"
            >
              Choose a model…
            </option>
          )}
          {provider.models.map((model) => (
            <option
              key={model.id}
              value={model.id}
              className="bg-background-base text-content"
            >
              {model.name}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-2 size-3 -translate-y-1/2 text-content/30" />
      </div>
      <span className="hidden w-[150px] shrink-0 truncate text-right text-[10px] text-content/25 sm:block">
        {chosen ? `${provider.id}/${chosen.id}` : provider.name}
      </span>
    </div>
  );
}
