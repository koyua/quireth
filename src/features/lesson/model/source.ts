import { z } from "zod";

/**
 * Where a block, or a glossed term, came from.
 *
 * `docId` is stable within a course and names one of the learner's own
 * documents; `page` is the page the material sits on; `quote` is the covered
 * text when the generator can quote it, so a citation can be checked rather
 * than trusted.
 */
export const SourceRefSchema = z.object({
  docId: z.string().min(1),
  page: z.number().int().positive(),
  quote: z.string().min(1).optional(),
});

export type SourceRef = z.infer<typeof SourceRefSchema>;
