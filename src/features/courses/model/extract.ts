import * as pdfjs from "pdfjs-dist";
import workerSrc from "pdfjs-dist/build/pdf.worker.mjs?url";
import type { PageItem, PageText } from "../../index/model/types";

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

/**
 * Counter-clockwise rotation of the page, in degrees. Text transforms are in
 * PDF user space, so a rotated page needs its matrix read the other way or the
 * font size comes out as a shear and heading detection fails on landscape
 * spreads.
 */
function rotationOf(viewport: { transform: number[] }): number {
  const [, , c, d] = viewport.transform;
  return Math.round((Math.atan2(c, d) * 180) / Math.PI);
}

const BOLD = /bold|black|heavy|semibold|demi|\bbd\b|w[6-9]\b/i;

/**
 * Read every page into positioned text items.
 *
 * pdfjs gives a transform matrix per item rather than a font size, so the size
 * is the vertical scale of that matrix. That number is what the outline
 * detector compares against the body size, which is why horizontal scaling
 * (`transform[0]`) must not be used: justified text stretches it.
 */
export async function extractPdf(
  data: Uint8Array,
  onProgress?: (done: number, total: number) => void,
): Promise<PageText[]> {
  const loading = pdfjs.getDocument({ data });
  const doc = await loading.promise;
  const pages: PageText[] = [];

  for (let number = 1; number <= doc.numPages; number += 1) {
    const page = await doc.getPage(number);
    const viewport = page.getViewport({ scale: 1 });
    const rotated = rotationOf(viewport) % 180 !== 0;
    const content = await page.getTextContent();
    const items: PageItem[] = [];

    for (const raw of content.items) {
      if (!("str" in raw) || !raw.str.trim()) continue;
      const [, , c, d, x, y] = raw.transform;
      items.push({
        text: raw.str,
        x: rotated ? y : x,
        y: rotated ? x : y,
        width: raw.width,
        height: raw.height,
        fontSize: Math.hypot(c, d) || Math.abs(d) || 10,
        bold: BOLD.test(raw.fontName ?? ""),
      });
    }

    pages.push({
      page: number,
      items,
      width: viewport.width,
      height: viewport.height,
    });
    onProgress?.(number, doc.numPages);
  }

  await loading.destroy();
  return pages;
}

/** The shape `parse_pdf` returns; keys are camelCase on the Rust side. */
type ParsedPdf = { pages: PageText[] };

/**
 * Parse a PDF through the native parser.
 *
 * This is the shipping path: `pdf-inspector` in Rust reads the tagged
 * structure tree and the page's drawing operations, which is what gets heading
 * levels and tables right in a real textbook. `extractPdf` above stays for the
 * browser dev build, where no Tauri runtime exists.
 */
export async function extractPdfFile(
  path: string,
  onProgress?: (done: number, total: number) => void,
): Promise<PageText[]> {
  const { invoke } = await import("@tauri-apps/api/core");
  const parsed = await invoke<ParsedPdf>("parse_pdf", { path });
  onProgress?.(parsed.pages.length, parsed.pages.length);
  return parsed.pages;
}

/**
 * Read a PDF the learner picked. Tauri serves local files over the asset
 * protocol; there is no filesystem command in the app because nothing else
 * needs one yet.
 */
export async function readPdfFile(path: string): Promise<Uint8Array> {
  const { convertFileSrc } = await import("@tauri-apps/api/core");
  const response = await fetch(convertFileSrc(path));
  if (!response.ok) {
    throw new Error(
      `Could not read ${path} (${response.status}). The file may be outside the app's asset scope.`,
    );
  }
  return new Uint8Array(await response.arrayBuffer());
}
