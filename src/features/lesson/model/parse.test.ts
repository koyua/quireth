import { describe, expect, it } from "vitest";
import { lessonJsonContract, lessonPrompt } from "./prompt";
import { LessonParseError, parseLesson, safeParseLesson } from "./parse";
import { CITE, TEXT, validLesson, withBlock } from "./testLesson";

describe("parseLesson", () => {
  it("parses a complete lesson and keeps every block kind", () => {
    const lesson = parseLesson(validLesson());

    expect(lesson.title).toBe("Time value of money");
    expect(lesson.sections[0].blocks.map((block) => block.kind)).toEqual([
      "prose",
      "list",
      "formula",
      "table",
      "figure",
      "callout",
      "check",
    ]);
  });

  it("round-trips inline math and a glossed term unchanged", () => {
    const input = validLesson();
    const parsed = parseLesson(input);
    const prose = parsed.sections[0].blocks[0];
    if (prose.kind !== "prose") throw new Error("expected a prose block");

    const term = prose.spans.find((span) => span.kind === "term");
    expect(term).toEqual({
      kind: "term",
      term: "annuity",
      definition: "A series of equal cash flows at fixed intervals.",
      source: { docId: "sfm-2024", page: 214, quote: "annuity" },
    });

    const math = prose.spans.find((span) => span.kind === "math");
    expect(math).toEqual({
      kind: "math",
      latex: "C \\times \\frac{1-(1+r)^{-n}}{r}",
    });

    expect(parsed).toEqual(input);
    expect(parseLesson(JSON.parse(JSON.stringify(parsed)))).toEqual(parsed);
  });

  it("lists every failing path in one error", () => {
    const broken = validLesson();
    broken.sections[0].blocks = [
      { kind: "prose", cite: CITE },
      { kind: "formula", latex: "", cite: CITE },
      { kind: "callout", tone: "exam", spans: [TEXT], cite: CITE },
      { kind: "table", headers: [], rows: [["1"]], cite: CITE },
      { kind: "check", check: { kind: "short", prompt: "Why?" }, cite: CITE },
    ] as never;

    let error: unknown;
    try {
      parseLesson(broken);
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(LessonParseError);
    const parseError = error as LessonParseError;
    expect(parseError.issues).toHaveLength(4);
    expect(parseError.message).toContain("(4 issues)");
    expect(parseError.message).toContain("sections[0].blocks[0].spans");
    expect(parseError.message).toContain("sections[0].blocks[1].latex");
    expect(parseError.message).toContain("sections[0].blocks[4].check");
  });

  const malformed = [
    {
      name: "prose without spans",
      block: { kind: "prose", cite: CITE },
      path: "sections[0].blocks[0].spans",
    },
    {
      name: "a block without a citation",
      block: { kind: "prose", spans: [TEXT] },
      path: "sections[0].blocks[0].cite",
    },
    {
      name: "a list with a non-boolean ordered flag",
      block: { kind: "list", ordered: "yes", items: [[TEXT]], cite: CITE },
      path: "sections[0].blocks[0].ordered",
    },
    {
      name: "a formula with empty latex",
      block: { kind: "formula", latex: "", cite: CITE },
      path: "sections[0].blocks[0].latex",
    },
    {
      name: "a table with no headers",
      block: { kind: "table", headers: [], rows: [["1"]], cite: CITE },
      path: "sections[0].blocks[0].headers",
    },
    {
      name: "a figure without alt text",
      block: {
        kind: "figure",
        figure: { kind: "bars", unit: "₹", items: [{ label: "A", value: 1 }] },
        caption: "Cash flows",
        cite: CITE,
      },
      path: "sections[0].blocks[0].figure",
    },
    {
      name: "a callout with an unknown tone",
      block: { kind: "callout", tone: "danger", spans: [TEXT], cite: CITE },
      path: "sections[0].blocks[0].tone",
    },
    {
      name: "an mcq whose answer is outside its options",
      block: {
        kind: "check",
        check: {
          kind: "mcq",
          prompt: "Which rate applies?",
          options: ["A", "B", "C"],
          answer: 3,
        },
        cite: CITE,
      },
      path: "sections[0].blocks[0].check.answer",
    },
  ];

  it.each(malformed)("rejects $name, naming $path", ({ block, path }) => {
    let message = "";
    try {
      parseLesson(withBlock(block));
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).toContain(path);
    expect(message).toContain("Lesson does not match the schema");
  });

  it("rejects a term glossed twice with different definitions", () => {
    const lesson = validLesson();
    lesson.sections[0].blocks[1] = {
      kind: "prose",
      spans: [
        {
          kind: "term",
          term: "Annuity",
          definition: "A single lump sum paid at maturity.",
          source: CITE,
        },
      ],
      cite: CITE,
    } as never;

    expect(() => parseLesson(lesson)).toThrow(
      /Term "Annuity" is glossed again with a different definition/,
    );
    expect(() => parseLesson(lesson)).toThrow(/sections\[0\]\.blocks\[1\]/);
  });

  it("rejects a rubric whose points do not add up to maxMarks", () => {
    const lesson = withBlock({
      kind: "check",
      check: {
        kind: "short",
        prompt: "Why does the annuity formula hold?",
        rubric: {
          maxMarks: 5,
          points: [
            { id: "a", text: "States the assumption", marks: 2 },
            { id: "b", text: "Shows the derivation", marks: 2 },
          ],
        },
      },
      cite: CITE,
    });

    expect(() => parseLesson(lesson)).toThrow(
      /Rubric points add up to 4, but maxMarks is 5/,
    );
  });
});

describe("safeParseLesson", () => {
  it("returns a discriminated result instead of throwing", () => {
    const success = safeParseLesson(validLesson());
    expect(success.ok).toBe(true);
    if (success.ok) expect(success.lesson.estimatedMinutes).toBe(9);

    const failure = safeParseLesson({ id: "lesson-tvm-01" });
    expect(failure.ok).toBe(false);
    if (!failure.ok) {
      expect(failure.error).toBeInstanceOf(LessonParseError);
      expect(failure.error.issues.length).toBeGreaterThan(0);
    }
  });
});

describe("lessonJsonContract", () => {
  it("embeds every block kind and the recursive span schema", () => {
    const contract = JSON.stringify(lessonJsonContract());

    for (const kind of [
      "prose",
      "list",
      "formula",
      "table",
      "figure",
      "callout",
      "check",
    ]) {
      expect(contract).toContain(`"${kind}"`);
    }
    expect(contract).toContain("$defs");
  });

  it("composes a prompt carrying the sources and the contract", () => {
    const prompt = lessonPrompt({
      subject: "Financial Reporting",
      examTarget: "Semester 4 finals",
      topic: "Lease classification",
      sources: [
        {
          docId: "ind-as-116",
          label: "Ind AS 116.pdf",
          excerpt: "A lease is a contract that conveys the right to use.",
        },
      ],
    });

    expect(prompt).toContain('docId "ind-as-116"');
    expect(prompt).toContain("Ind AS 116.pdf");
    expect(prompt).toContain("JSON Schema:");
    expect(prompt).toContain('"estimatedMinutes"');
  });
});
