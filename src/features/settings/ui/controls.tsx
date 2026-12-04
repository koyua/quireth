import type { ReactNode } from "react";

/** A titled block in a settings page. */
export function Group({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h3 className="text-[12.5px] font-medium text-content/85">{title}</h3>
      {note ? (
        <p className="mt-0.5 max-w-[62ch] text-[10.5px] leading-relaxed text-content/35">
          {note}
        </p>
      ) : null}
      <div className="mt-3 space-y-3 border-t border-stroke/50 pt-3">
        {children}
      </div>
    </section>
  );
}

/** One label on the left, its control on the right. */
export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="flex items-center justify-between gap-4">
      <span className="min-w-0">
        <span className="block text-[11.5px] text-content/70">{label}</span>
        {hint ? (
          <span className="mt-0.5 block text-[10px] leading-relaxed text-content/30">
            {hint}
          </span>
        ) : null}
      </span>
      <span className="shrink-0">{children}</span>
    </label>
  );
}

/** Three or four mutually exclusive choices, as one compact rail. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <span className="flex items-center gap-px rounded-md border border-stroke/70 p-px">
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          aria-pressed={value === id}
          className={`rounded-[5px] px-2 py-1 text-[11px] transition-colors ${
            value === id
              ? "bg-content/10 text-content"
              : "text-content/45 hover:bg-content/5 hover:text-content/80"
          }`}
        >
          {label}
        </button>
      ))}
    </span>
  );
}
