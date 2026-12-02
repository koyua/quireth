import { progressLabel } from "./format";
import type { IngestProgress, IngestResult, IngestStatus } from "./useIngest";

/**
 * Every line here corresponds to work that actually ran. Page progress comes
 * from pdfjs; indexing is a phase without a page count, so it has no bar. The
 * same slot carries honest errors from ingest, the library or generation.
 */
export function IngestNotice({
  status,
  progress,
  result,
  error,
  onDismiss,
}: {
  status: IngestStatus;
  progress: IngestProgress | null;
  result: IngestResult | null;
  error: string | null;
  onDismiss: () => void;
}) {
  const percent = progress
    ? Math.round((progress.done / progress.total) * 100)
    : null;

  if (!error && status === "idle") return null;

  return (
    <div className="mx-auto w-full max-w-[68ch] shrink-0 px-6">
      {error ? (
        <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-stroke/50 pt-3">
          <p className="text-[12px] leading-relaxed text-content/50">{error}</p>
          <button
            type="button"
            onClick={onDismiss}
            className="shrink-0 text-[10.5px] text-content/35 transition-colors hover:text-content/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {status === "picking" ? (
        <p className="mt-4 text-[11px] text-content/35">Choosing a file…</p>
      ) : null}

      {status === "extracting" ? (
        <div className="mt-4">
          <div className="flex justify-between text-[11px] text-content/40 tabular-nums">
            <span>{progressLabel(progress)}</span>
            {percent === null ? null : <span>{percent}%</span>}
          </div>
          <div className="mt-1.5 h-px w-full bg-content/10">
            <div
              className="h-px bg-content/45"
              style={{ width: percent === null ? "0%" : `${percent}%` }}
            />
          </div>
        </div>
      ) : null}

      {status === "indexing" ? (
        <p className="mt-4 text-[11px] text-content/35">
          Indexing the extracted text…
        </p>
      ) : null}

      {!error && status === "done" && result ? (
        <p className="mt-4 border-t border-stroke/50 pt-3 text-[11.5px] text-content/45">
          Ingested {result.doc.name} — {result.doc.pages} pages,{" "}
          {result.emptyPages.length} without text.
        </p>
      ) : null}
    </div>
  );
}
