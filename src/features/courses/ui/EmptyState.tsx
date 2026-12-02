import { Check, FilePlus, Minus } from "../../../shared/ui/icons";

const DOES = [
  "Reads the PDFs already on this machine",
  "Builds short lessons with the page behind every claim",
  "Grades practice against what the source actually says",
];

const DOES_NOT = [
  "No cloud and no upload",
  "No account and no sign-in",
  "No reading leaves this computer",
];

/**
 * The first screen after install. It says what the product is, what it is not,
 * and offers exactly one way forward: choose the first PDF. No sample course,
 * no demo content — the first thing in the library is the learner's own.
 */
export function EmptyState({
  onAddFirstPdf,
  busy = false,
  actionLabel = "Add your first PDF",
  firstRun = true,
}: {
  onAddFirstPdf: () => void;
  busy?: boolean;
  actionLabel?: string;
  firstRun?: boolean;
}) {
  return (
    <div className="mx-auto w-full max-w-[520px]">
      <p className="text-[10.5px] font-medium tracking-[0.12em] text-content/35 uppercase">
        {firstRun ? "First run" : "Empty course"}
      </p>
      <h1 className="mt-3 text-[24px] leading-[1.2] font-medium tracking-[-0.02em]">
        Drop a chapter in.
      </h1>
      <p className="mt-3 max-w-[48ch] text-[13.5px] leading-[1.7] text-content/45">
        quireth turns a chapter, a syllabus or a reading pack into short lessons
        with figures and graded practice. Close the book with a page number for
        every claim it makes.
      </p>

      <div className="mt-8 grid grid-cols-2 gap-x-8 border-t border-stroke/60 pt-5">
        <section>
          <h2 className="text-[10.5px] font-medium tracking-[0.1em] text-content/35 uppercase">
            What it does
          </h2>
          <ul className="mt-2.5 space-y-2">
            {DOES.map((line) => (
              <li
                key={line}
                className="flex gap-2 text-[12px] leading-[1.5] text-content/60"
              >
                <Check className="mt-[3px] size-3 shrink-0 text-content/35" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="text-[10.5px] font-medium tracking-[0.1em] text-content/35 uppercase">
            What it does not
          </h2>
          <ul className="mt-2.5 space-y-2">
            {DOES_NOT.map((line) => (
              <li
                key={line}
                className="flex gap-2 text-[12px] leading-[1.5] text-content/45"
              >
                <Minus className="mt-[3px] size-3 shrink-0 text-content/25" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <button
        type="button"
        onClick={onAddFirstPdf}
        disabled={busy}
        className="mt-8 inline-flex items-center gap-1.5 rounded-md bg-content px-3 py-1.5 text-[12px] font-medium text-background-base transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40 disabled:cursor-default disabled:opacity-35"
      >
        <FilePlus className="size-3.5" />
        {busy ? "Opening…" : actionLabel}
      </button>
      <p className="mt-3 text-[10.5px] text-content/30">
        PDFs stay where they are. quireth only reads them.
      </p>
    </div>
  );
}
