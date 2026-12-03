import { describe, expect, it } from "vitest";
import { parseGrade, rubricPrompt } from "./rubric";
import type { Question } from "./types";

const question: Question = {
  id: "q1",
  prompt: "Explain the accounting treatment of a lease under Ind AS 116.",
  marks: 6,
  cites: [
    {
      id: "s1",
      doc: "as-116.pdf",
      page: 12,
      excerpt: "Ind AS 116 prescribes the lessee accounting model.",
    },
  ],
  markingPoints: [
    {
      id: "p1",
      text: "Identifies the contract as a lease",
      marks: 2,
      required: true,
    },
    {
      id: "p2",
      text: "Recognises a right-of-use asset",
      marks: 2,
      required: false,
    },
    {
      id: "p3",
      text: "Measures the lease liability at present value",
      marks: 2,
      required: false,
    },
  ],
};

const ANSWER =
  "A contract that conveys the right to control the use of an identified asset is a lease. " +
  "The lessee recognises a right-of-use asset and measures the lease liability at the present value of the lease payments.";

function award(
  pointId: string,
  marks: number,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    pointId,
    awarded: true,
    marks,
    evidence: `quote for ${pointId}`,
    comment: "Earned.",
    ...extra,
  };
}

function reply(
  awards: unknown[],
  totalAwarded = 0,
  citationIssues?: string[],
): string {
  return JSON.stringify({ awards, totalAwarded, citationIssues });
}

describe("rubricPrompt", () => {
  it("carries the scheme, the answer, the strictness and the output shape", () => {
    const prompt = rubricPrompt({ question, answer: ANSWER });
    expect(prompt).toContain(question.prompt);
    expect(prompt).toContain("[p1]");
    expect(prompt).toContain("(2 marks, required)");
    expect(prompt).toContain("Recognises a right-of-use asset");
    expect(prompt).toContain(ANSWER);
    expect(prompt).toContain("Strictness: strict");
    expect(prompt).toContain("merely implied");
    expect(prompt).toContain('"pointId"');
    expect(prompt).toContain('"evidence"');
    expect(prompt).toContain('"totalAwarded"');
    expect(prompt).toContain("as-116.pdf");
  });

  it("switches the examiner posture with the setting", () => {
    expect(rubricPrompt({ question, answer: ANSWER, strictness: "strict" })).toContain(
      "Mark strictly",
    );
    expect(
      rubricPrompt({ question, answer: ANSWER, strictness: "lenient" }),
    ).toContain("Mark leniently on wording only");
  });
});

describe("parseGrade", () => {
  it("reads plain JSON and derives totals from the awards", () => {
    const raw = reply(
      [
        award("p1", 2),
        {
          pointId: "p2",
          awarded: false,
          marks: 0,
          evidence: null,
          comment: "Not mentioned.",
        },
        award("p3", 2),
      ],
      4,
    );
    const result = parseGrade(raw, question, "strict");
    expect(result.questionId).toBe("q1");
    expect(result.totalAwarded).toBe(4);
    expect(result.totalAvailable).toBe(6);
    expect(result.awards.map((item) => item.marks)).toEqual([2, 0, 2]);
    expect(result.missedPoints).toEqual(["Recognises a right-of-use asset"]);
    expect(result.verdict).toBe("pass");
  });

  it("extracts JSON from a fenced block", () => {
    const fenced = `\`\`\`json\n${reply([award("p1", 2)], 2)}\n\`\`\``;
    expect(parseGrade(fenced, question, "strict").totalAwarded).toBe(2);
  });

  it("extracts JSON wrapped in prose, including braces in the prose", () => {
    const raw = `Here is the grade {as requested}:\n${reply(
      [award("p1", 2), award("p2", 2), award("p3", 2)],
      6,
    )}\nThat is all.`;
    const result = parseGrade(raw, question, "strict");
    expect(result.totalAwarded).toBe(6);
    expect(result.verdict).toBe("pass");
  });

  it("ignores a total the model got wrong", () => {
    const raw = reply([award("p1", 2), award("p2", 2)], 99);
    const result = parseGrade(raw, question, "strict");
    expect(result.totalAwarded).toBe(4);
    expect(result.verdict).toBe("pass");
  });

  it("clamps marks to the point allowance and never goes negative", () => {
    const raw = reply([
      award("p1", 7),
      award("p2", -3),
    ]);
    const result = parseGrade(raw, question, "strict");
    expect(result.awards[0].marks).toBe(2);
    expect(result.awards[1].awarded).toBe(false);
    expect(result.awards[1].marks).toBe(0);
    expect(result.totalAwarded).toBe(2);
  });

  it("refuses an implied point under strict marking", () => {
    const raw = reply([
      award("p1", 2),
      award("p2", 2, { evidence: null, comment: "Implied by the ROU asset." }),
    ]);
    const strict = parseGrade(raw, question, "strict");
    expect(strict.awards[1].awarded).toBe(false);
    expect(strict.awards[1].marks).toBe(0);
    expect(strict.awards[1].comment).toContain("quote");
    expect(strict.totalAwarded).toBe(2);

    const balanced = parseGrade(raw, question, "balanced");
    expect(balanced.awards[1].awarded).toBe(true);
    expect(balanced.totalAwarded).toBe(4);
  });

  it("tolerates null marks on an unawarded point", () => {
    const raw = reply([
      { pointId: "p1", awarded: false, marks: null, evidence: null, comment: null },
    ]);
    const result = parseGrade(raw, question, "strict");
    expect(result.awards[0].marks).toBe(0);
    expect(result.awards[0].comment).toBe(
      "The answer does not state this point.",
    );
  });

  it("treats a point the model never answered as a miss", () => {
    const raw = reply([award("p1", 2)]);
    const result = parseGrade(raw, question, "strict");
    expect(result.awards[1].awarded).toBe(false);
    expect(result.awards[1].comment).toContain("No award returned");
    expect(result.missedPoints).toHaveLength(2);
  });

  it("ignores point ids that are not in the scheme", () => {
    const raw = reply([award("p1", 2), award("invented", 100)], 102);
    const result = parseGrade(raw, question, "strict");
    expect(result.totalAwarded).toBe(2);
    expect(result.awards).toHaveLength(question.markingPoints.length);
  });

  it("caps a high total at borderline when a required point is missed", () => {
    const raw = reply([
      {
        pointId: "p1",
        awarded: false,
        marks: 0,
        evidence: null,
        comment: "No definition of a lease.",
      },
      award("p2", 2),
      award("p3", 2),
    ]);
    const result = parseGrade(raw, question, "strict");
    expect(result.totalAwarded / result.totalAvailable).toBeGreaterThan(0.6);
    expect(result.verdict).toBe("borderline");
  });

  it("fails an answer that misses most of the scheme", () => {
    const result = parseGrade(reply([award("p1", 2)]), question, "strict");
    expect(result.verdict).toBe("fail");
  });

  it("keeps only non-empty citation issues", () => {
    const raw = reply(
      [award("p1", 2)],
      2,
      ["  Section 99 is not in the source.  ", "   "],
    );
    expect(parseGrade(raw, question, "strict").citationIssues).toEqual([
      "Section 99 is not in the source.",
    ]);
  });

  it("never reports evidence for a point that was not awarded", () => {
    const raw = reply([
      {
        pointId: "p1",
        awarded: false,
        marks: 0,
        evidence: "a lease is a contract",
        comment: "Insufficient.",
      },
    ]);
    expect(parseGrade(raw, question, "strict").awards[0].evidence).toBeNull();
  });

  it("throws when the reply has no grade object", () => {
    expect(() => parseGrade("I cannot grade this answer.", question, "strict")).toThrow(
      /awards/,
    );
  });
});
