import { useMemo } from "react";
import { renderToString } from "katex";
import "katex/dist/katex.min.css";

type Props = {
  latex: string;
  /** Display math is centred and set on its own line; inline keeps the baseline. */
  display?: boolean;
  className?: string;
};

/**
 * TeX rendered by KaTeX.
 *
 * The `dangerouslySetInnerHTML` below is safe for one specific reason: KaTeX
 * never passes input HTML through. It parses the TeX into its own syntax tree
 * and serialises that tree to spans, escaping every text run, so `<script>` in
 * `latex` becomes the characters "<script>" and not an element. The string
 * handed to React is produced by KaTeX's serialiser alone; this component
 * never receives prebuilt markup. `latex` is also a plain `string` from the
 * validated lesson model, never an HTML field.
 */
export function Formula({ latex, display = false, className }: Props) {
  const html = useMemo(() => render(latex, display), [latex, display]);

  if (html === null) {
    // KaTeX marks its own parse failures with a `katex-error` node and, with
    // `throwOnError: false`, never throws for bad TeX. Show the source instead
    // of a red smear: a learner can still read `\frac{a}{b}`.
    return (
      <code
        title="Formula could not be typeset; showing its source"
        className={`font-mono text-[0.85em] leading-relaxed text-content/55 ${
          display ? "block py-1 text-center" : "inline"
        } ${className ?? ""}`}
      >
        {latex}
      </code>
    );
  }

  return (
    <span
      className={`${display ? "[&_.katex-display]:my-0" : ""} ${
        className ?? ""
      }`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function render(latex: string, display: boolean): string | null {
  try {
    const html = renderToString(latex, {
      displayMode: display,
      throwOnError: false,
      strict: false,
    });
    return html.includes("katex-error") ? null : html;
  } catch {
    return null;
  }
}
