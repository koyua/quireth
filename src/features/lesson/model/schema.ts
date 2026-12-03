import { z } from "zod";
import { CheckSchema } from "./check";
import { FigureSchema } from "./figure";
import { SourceRefSchema } from "./source";
import { SpanSchema } from "./span";

/**
 * The lesson document model. Generation emits these blocks and the renderer
 * owns their appearance, so a weak model produces *less* structure rather than
 * broken structure — there is no HTML or markdown smuggled through a string.
 */
export const BlockSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("prose"),
    spans: z.array(SpanSchema).min(1),
    cite: SourceRefSchema,
  }),
  z.object({
    kind: z.literal("list"),
    ordered: z.boolean(),
    items: z.array(z.array(SpanSchema).min(1)).min(1),
    cite: SourceRefSchema,
  }),
  z.object({
    kind: z.literal("formula"),
    latex: z.string().min(1),
    caption: z.string().min(1).optional(),
    cite: SourceRefSchema,
  }),
  z.object({
    kind: z.literal("table"),
    headers: z.array(z.string().min(1)).min(1),
    rows: z.array(z.array(z.string())).min(1),
    caption: z.string().min(1).optional(),
    cite: SourceRefSchema,
  }),
  z.object({
    kind: z.literal("figure"),
    figure: FigureSchema,
    caption: z.string().min(1),
    cite: SourceRefSchema,
  }),
  z.object({
    kind: z.literal("callout"),
    tone: z.enum(["note", "warning", "exam"]),
    spans: z.array(SpanSchema).min(1),
    cite: SourceRefSchema,
  }),
  z.object({
    kind: z.literal("check"),
    check: CheckSchema,
    cite: SourceRefSchema,
  }),
]);

export const SectionSchema = z.object({
  title: z.string().min(1),
  blocks: z.array(BlockSchema).min(1),
});

export const LessonSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  subject: z.string().min(1),
  examTarget: z.string().min(1),
  estimatedMinutes: z.number().int().positive(),
  sections: z.array(SectionSchema).min(1),
});

export type Block = z.infer<typeof BlockSchema>;
export type Section = z.infer<typeof SectionSchema>;
export type Lesson = z.infer<typeof LessonSchema>;

/** One member of the block union, narrowed by its `kind`. */
export type BlockOf<K extends Block["kind"]> = Extract<Block, { kind: K }>;

export { SourceRefSchema, type SourceRef } from "./source";
export { SpanSchema, type Span } from "./span";
export { FigureSchema, type FigureSpec } from "./figure";
export {
  CheckSchema,
  RubricSchema,
  type CheckSpec,
  type Rubric,
} from "./check";
