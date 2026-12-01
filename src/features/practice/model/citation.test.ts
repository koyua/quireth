import { describe, expect, it } from "vitest";
import { checkCitations } from "./citation";
import type { GradeResult, SourceRef } from "./types";

const SOURCES: SourceRef[] = [
  {
    id: "s1",
    doc: "companies-act-2013.pdf",
    excerpt: "Section 16 of the Companies Act deals with the financial statements.",
  },
  {
    id: "s2",
    doc: "as-116.pdf",
    excerpt: "Ind AS 116 Leases requires a lessee to recognise a right-of-use asset.",
  },
];

function grade(overrides: Partial<GradeResult> = {}): GradeResult {
  return {
    questionId: "q1",
    totalAwarded: 0,
    totalAvailable: 4,
    awards: [],
    missedPoints: [],
    citationIssues: [],
    verdict: "fail",
    ...overrides,
  };
}

describe("checkCitations", () => {
  it("accepts a provision the cited sources contain", () => {
    const answer =
      "Under Section 16 of the Companies Act, the financial statements must be prepared.";
    expect(checkCitations(grade(), answer, SOURCES)).toEqual([]);
  });

  it("matches Ind AS with different spacing and case", () => {
    const answer = "Ind-AS 116 requires the lessee to recognise a right-of-use asset.";
    expect(checkCitations(grade(), answer, SOURCES)).toEqual([]);
  });

  it("flags a provision no cited source contains", () => {
    const answer = "Section 99 requires the company to disclose the lease.";
    const issues = checkCitations(grade(), answer, SOURCES);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain("Section 99");
    expect(issues[0]).toContain("no cited source");
  });

  it("flags an accounting standard that is not in the sources", () => {
    const answer = "Ind AS 999 governs this transaction.";
    expect(checkCitations(grade(), answer, SOURCES)).toHaveLength(1);
  });

  it("flags a missing citation where the scheme asks for one", () => {
    const answer = "A lease gives the lessee a right-of-use asset.";
    const issues = checkCitations(
      grade({ missedPoints: ["Cite the applicable Ind AS for leases"] }),
      answer,
      SOURCES,
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain("requires a citation");
  });

  it("does not demand a citation for a plain content point", () => {
    const answer = "A lease gives the lessee a right-of-use asset.";
    const issues = checkCitations(
      grade({ missedPoints: ["Recognises a right-of-use asset"] }),
      answer,
      SOURCES,
    );
    expect(issues).toEqual([]);
  });

  it("accepts a named source as a citation", () => {
    const answer = "The Companies Act 2013 requires the financial statements.";
    const issues = checkCitations(
      grade({ missedPoints: ["Reference the governing legislation"] }),
      answer,
      SOURCES,
    );
    expect(issues).toEqual([]);
  });

  it("reports a repeated unsupported provision once", () => {
    const answer = "Section 99 applies. Section 99 also applies here.";
    expect(checkCitations(grade(), answer, SOURCES)).toHaveLength(1);
  });

  it("does not mistake ordinary prose for an accounting standard", () => {
    const answer = "As the lease term is three years, the lessee discounts the payments.";
    expect(checkCitations(grade(), answer, SOURCES)).toEqual([]);
  });

  it("checks each provision against the whole source set", () => {
    const answer = "Section 16 and Ind AS 116 both apply.";
    expect(checkCitations(grade(), answer, SOURCES)).toEqual([]);
  });
});
