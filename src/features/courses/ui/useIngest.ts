import { useCallback, useEffect, useRef, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { ingestDocument } from "../model/pipeline";
import type { DocMeta } from "../model/types";

export type IngestStatus =
  | "idle"
  | "picking"
  | "extracting"
  | "indexing"
  | "done"
  | "error";

export type IngestProgress = { done: number; total: number };

export type PickedPdf = { path: string; name: string };

export type IngestResult = {
  doc: DocMeta;
  emptyPages: number[];
  textPages: number;
};

function messageOf(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

function inTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/**
 * Ingest state around the pipeline's `ingestDocument`. Every status is a phase
 * that actually ran: pdfjs reports extraction page by page, and outline,
 * chunking and storage are the pipeline's own indexing stages. There is no
 * indeterminate fill-in bar.
 */
export function useIngest() {
  const [status, setStatus] = useState<IngestStatus>("idle");
  const [progress, setProgress] = useState<IngestProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<IngestResult | null>(null);
  const busy = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const pick = useCallback(async (): Promise<PickedPdf | null> => {
    if (busy.current) return null;
    busy.current = true;
    setError(null);
    setProgress(null);
    setResult(null);
    setStatus("picking");

    try {
      if (!inTauri()) {
        setStatus("error");
        setError("The file picker is only available in the desktop app.");
        return null;
      }
      const path = await open({
        multiple: false,
        directory: false,
        filters: [{ name: "PDF", extensions: ["pdf"] }],
      });
      if (!path) {
        setStatus("idle");
        return null;
      }
      const name = path.split(/[\\/]/).pop() || "document.pdf";
      setStatus("idle");
      return { path, name };
    } catch (cause) {
      setStatus("error");
      setError(messageOf(cause, "Could not open the file picker."));
      return null;
    } finally {
      busy.current = false;
    }
  }, []);

  const ingest = useCallback(
    async (
      courseId: string,
      pdf: PickedPdf,
    ): Promise<IngestResult | null> => {
      if (busy.current) return null;
      busy.current = true;
      setError(null);
      setProgress(null);
      setResult(null);
      setStatus("extracting");

      try {
        const doc = await ingestDocument({
          courseId,
          path: pdf.path,
          name: pdf.name,
          onProgress: (stage, done, total) => {
            if (!alive.current) return;
            if (stage === "extract") {
              setStatus("extracting");
              setProgress({ done, total });
            } else if (stage !== "read") {
              setStatus("indexing");
            }
          },
        });
        const next: IngestResult = {
          doc,
          emptyPages: doc.emptyPages,
          textPages: doc.pages - doc.emptyPages.length,
        };
        if (alive.current) {
          setResult(next);
          setStatus("done");
        }
        return next;
      } catch (cause) {
        if (alive.current) {
          setStatus("error");
          setError(messageOf(cause, "Could not read that PDF."));
        }
        return null;
      } finally {
        busy.current = false;
      }
    },
    [],
  );

  const addPdf = useCallback(
    async (courseId: string): Promise<IngestResult | null> => {
      const pdf = await pick();
      if (!pdf) return null;
      return ingest(courseId, pdf);
    },
    [pick, ingest],
  );

  const reset = useCallback(() => {
    if (busy.current) return;
    setStatus("idle");
    setProgress(null);
    setError(null);
    setResult(null);
  }, []);

  return {
    status,
    progress,
    error,
    result,
    pick,
    ingest,
    addPdf,
    reset,
    busy:
      status === "picking" ||
      status === "extracting" ||
      status === "indexing",
  };
}

export type IngestApi = ReturnType<typeof useIngest>;
