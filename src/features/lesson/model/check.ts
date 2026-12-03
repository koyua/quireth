import { z } from "zod";
import { SpanSchema } from "./span";

/**
 * A rubric is a marking scheme, not a model answer. Every point is one mark
 * band the grader can award or withhold by id, so feedback always points at a
 * specific lost mark instead of a vibe score.
 */
export const RubricSchema = z.object({
  maxMarks: z.number().positive(),
  points: z
    .array(
      z.object({
        id: z.string().min(1),
        text: z.string().min(1),
        marks: z.number().nonnegative(),
      }),
    )
    .min(1),
  model: z.array(z.array(SpanSchema).min(1)).optional(),
});

const base = {
  prompt: z.string().min(1),
  src: z.string().min(1).optional(),
  why: z.array(SpanSchema).min(1).optional(),
};

/**
 * Checks test recognition; `short` tests production and is the one that
 * matters for a written exam. `why` is the explanation shown after answering,
 * never before, so it is data here and not display text.
 */
export const CheckSchema = z.discriminatedUnion("kind", [
  z.object({
    ...base,
    kind: z.literal("mcq"),
    options: z.array(z.string().min(1)).min(2),
    answer: z.number().int().nonnegative(),
  }),
  z.object({
    ...base,
    kind: z.literal("multi"),
    options: z.array(z.string().min(1)).min(2),
    answer: z.array(z.number().int().nonnegative()).min(1),
  }),
  z.object({
    ...base,
    kind: z.literal("fill"),
    before: z.string(),
    after: z.string(),
    answer: z.array(z.string().min(1)).min(1),
  }),
  z.object({
    ...base,
    kind: z.literal("order"),
    items: z.array(z.string().min(1)).min(2),
  }),
  z.object({
    ...base,
    kind: z.literal("match"),
    left: z.array(z.string().min(1)).min(2),
    right: z.array(z.string().min(1)).min(2),
    answer: z.array(z.number().int().nonnegative()).min(2),
  }),
  z.object({
    ...base,
    kind: z.literal("numeric"),
    unit: z.string().min(1).optional(),
    answer: z.number(),
    tol: z.number().nonnegative(),
  }),
  z.object({
    ...base,
    kind: z.literal("short"),
    rubric: RubricSchema,
  }),
]);

export type CheckSpec = z.infer<typeof CheckSchema>;
export type Rubric = z.infer<typeof RubricSchema>;
