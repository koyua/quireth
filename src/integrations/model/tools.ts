import { courseChunks, listDocs } from "../../features/courses/model/store";
import { retrieveFor } from "../../features/courses/model/pipeline";

/**
 * The four tools the teaching agent gets, and nothing else.
 *
 * A coding agent's tools — shell, file writes, git — have no business here.
 * Every one of these reads the learner's own documents, which is the only
 * knowledge the agent is allowed to have and the only place a citation can
 * point at. They are read-only by construction, so a loop over them can be
 * generous without being dangerous.
 */

export type ToolName =
  | "list_documents"
  | "search_course"
  | "read_page"
  | "read_section";

const TOOL_NAMES: readonly ToolName[] = [
  "list_documents",
  "search_course",
  "read_page",
  "read_section",
];

/**
 * A model can ask for any string. The loop uses this to answer an invented
 * name with an error result the model can read, rather than crashing a switch
 * that was written to be exhaustive over the four tools that exist.
 */
export function isToolName(value: string): value is ToolName {
  return (TOOL_NAMES as readonly string[]).includes(value);
}

export type ToolSpec = {
  name: ToolName;
  description: string;
  parameters: Record<string, unknown>;
};

export type ToolCall = {
  id: string;
  name: ToolName;
  args: Record<string, unknown>;
};

export type ToolResult = {
  id: string;
  /** Kept as a string: an unknown tool still owes the model an error result. */
  name: string;
  /** Markdown-ish plain text. Every block carries its doc and page. */
  content: string;
  isError?: boolean;
};

const obj = (
  properties: Record<string, unknown>,
  required: string[] = [],
): Record<string, unknown> => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});

export const TOOL_SPECS: readonly ToolSpec[] = [
  {
    name: "list_documents",
    description:
      "List the documents in this course with their page counts. Call this first when planning a lesson so you know what you are standing on.",
    parameters: obj({}),
  },
  {
    name: "search_course",
    description:
      "Search this course's documents. Returns ranked excerpts, each with its document, page range and section. Use it to find material; use read_page to read it in full.",
    parameters: obj(
      {
        query: { type: "string", description: "What to look for." },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 20,
          description: "How many excerpts. Default 8.",
        },
      },
      ["query"],
    ),
  },
  {
    name: "read_page",
    description:
      "Read one page of one document in full. Use this before quoting a figure, a definition or an example, so the citation is to what you actually read.",
    parameters: obj(
      {
        docId: { type: "string" },
        page: { type: "integer", minimum: 1 },
      },
      ["docId", "page"],
    ),
  },
  {
    name: "read_section",
    description:
      "Read everything under one heading of one document, bounded by a character budget. Use it when a lesson needs a whole treatment of one topic.",
    parameters: obj(
      {
        docId: { type: "string" },
        sectionPath: {
          type: "string",
          description: "The heading path, as shown in search results.",
        },
        budgetChars: { type: "integer", minimum: 500, maximum: 20000 },
      },
      ["docId", "sectionPath"],
    ),
  },
];

/** Tool output is charged against the same budget as the prompt, so it is capped. */
const HARD_CAP = 12000;

function clip(text: string, cap = HARD_CAP): string {
  if (text.length <= cap) return text;
  return `${text.slice(0, cap)}\n…[truncated at ${cap} characters]`;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** `courseChunks` groups by document; the tools want one flat list. */
async function allChunks(courseId: string) {
  const groups = await courseChunks(courseId);
  return groups.flatMap((group) =>
    group.chunks.map((chunk) => ({ ...chunk, docId: group.docId })),
  );
}

function asPage(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : null;
}

export async function runTool(
  courseId: string,
  call: ToolCall,
): Promise<ToolResult> {
  const fail = (message: string): ToolResult => ({
    id: call.id,
    name: call.name,
    content: message,
    isError: true,
  });

  switch (call.name) {
    case "list_documents": {
      const docs = await listDocs(courseId);
      if (docs.length === 0) return fail("This course has no documents yet.");
      return {
        id: call.id,
        name: call.name,
        content: docs
          .map((doc) => `- ${doc.name} (${doc.id}) — ${doc.pages} pages`)
          .join("\n"),
      };
    }

    case "search_course": {
      const query = asString(call.args.query).trim();
      if (!query) return fail("search_course needs a query.");
      const limit = asPage(call.args.limit) ?? 8;
      const chunks = await retrieveFor(courseId, query, limit);
      if (chunks.length === 0) return fail(`Nothing in this course matches "${query}".`);
      return {
        id: call.id,
        name: call.name,
        content: clip(
          chunks
            .map(
              (chunk, index) =>
                `[${index + 1}] ${chunk.docId} pp. ${chunk.pageFrom}-${chunk.pageTo} › ${chunk.sectionPath.join(" › ")}\n${chunk.text}`,
            )
            .join("\n\n"),
        ),
      };
    }

    case "read_page": {
      const docId = asString(call.args.docId).trim();
      const page = asPage(call.args.page);
      if (!docId || page === null) return fail("read_page needs docId and page.");
      const chunks = await allChunks(courseId);
      const onPage = chunks.filter(
        (chunk) =>
          chunk.docId === docId && chunk.pageFrom <= page && chunk.pageTo >= page,
      );
      if (onPage.length === 0) return fail(`No text found on ${docId} page ${page}.`);
      return {
        id: call.id,
        name: call.name,
        content: clip(`## ${docId} p. ${page}\n\n${onPage.map((c) => c.text).join("\n\n")}`),
      };
    }

    case "read_section": {
      const docId = asString(call.args.docId).trim();
      const sectionPath = asString(call.args.sectionPath).trim();
      if (!docId || !sectionPath) return fail("read_section needs docId and sectionPath.");
      const budget = asPage(call.args.budgetChars) ?? 6000;
      const chunks = await allChunks(courseId);
      const inSection = chunks.filter(
        (chunk) => chunk.docId === docId && chunk.sectionPath.join(" › ") === sectionPath,
      );
      if (inSection.length === 0) {
        return fail(`No section "${sectionPath}" in ${docId}.`);
      }
      // Each chunk keeps its own page, so a quote from a long section can
      // still be cited to the page it is on rather than to the section.
      const from = Math.min(...inSection.map((chunk) => chunk.pageFrom));
      const to = Math.max(...inSection.map((chunk) => chunk.pageTo));
      const body = inSection
        .map((chunk) => {
          const pages =
            chunk.pageFrom === chunk.pageTo
              ? `p. ${chunk.pageFrom}`
              : `pp. ${chunk.pageFrom}-${chunk.pageTo}`;
          return `[${pages}]\n${chunk.text}`;
        })
        .join("\n\n");
      return {
        id: call.id,
        name: call.name,
        content: clip(
          `## ${docId} › ${sectionPath} (${from === to ? `p. ${from}` : `pp. ${from}-${to}`})\n\n${body}`,
          Math.min(budget, HARD_CAP),
        ),
      };
    }
  }
}
