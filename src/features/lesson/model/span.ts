import { z } from "zod";
import { SourceRefSchema, type SourceRef } from "./source";

/**
 * The leaf of the document. A span is never HTML and never markdown: text,
 * a glossed term with its definition carried inline, emphasis around other
 * spans, and inline TeX. Keeping the gloss in the text means a lesson stays
 * readable offline, in export, and with no tooltip at all.
 */
export type Span =
  | { kind: "text"; text: string }
  | {
      kind: "term";
      term: string;
      definition: string;
      source: SourceRef;
    }
  | { kind: "emphasis"; spans: Span[] }
  | { kind: "math"; latex: string };

export const SpanSchema: z.ZodType<Span> = z.lazy(() =>
  z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("text"),
      text: z.string().min(1),
    }),
    z.object({
      kind: z.literal("term"),
      term: z.string().min(1),
      definition: z.string().min(1),
      source: SourceRefSchema,
    }),
    z.object({
      kind: z.literal("emphasis"),
      spans: z.array(SpanSchema).min(1),
    }),
    z.object({
      kind: z.literal("math"),
      latex: z.string().min(1),
    }),
  ]),
);
