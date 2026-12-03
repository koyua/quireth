import { describe, expect, it } from "vitest";
import { extractIdentifiers, hasIdentifier } from "./identifiers";
import type { Identifier } from "./identifiers";

describe("identifiers", () => {
  it("canonicalises every spelling of a section reference to one key", () => {
    const result = extractIdentifiers(
      "Section 194C applies. Sec. 194C also applies. s.194C is the short form, and s. 194C repeats it.",
    );
    expect(result.identifiers).toEqual(["section 194c"]);
    const parsed: Identifier | undefined = result.parsed.get("section 194c");
    expect(parsed).toEqual({ kind: "section", number: "194C" });
  });

  it("extracts the full identifier vocabulary", () => {
    const result = extractIdentifiers(
      "Rule 8D, AS 19, Ind AS 116, IFRS 15, Schedule III, Clause 4.2 and Order 12 Rule 6.",
    );
    expect(result.identifiers).toEqual([
      "rule 8d",
      "as 19",
      "ind as 116",
      "ifrs 15",
      "schedule iii",
      "clause 4.2",
      "order 12 rule 6",
    ]);
    expect(result.parsed.get("rule 8d")).toEqual({
      kind: "rule",
      number: "8D",
    });
    expect(result.parsed.get("ind as 116")).toEqual({
      kind: "ind-as",
      number: "116",
    });
    expect(result.parsed.get("as 19")).toEqual({ kind: "as", number: "19" });
    expect(result.parsed.get("ifrs 15")).toEqual({
      kind: "ifrs",
      number: "15",
    });
    expect(result.parsed.get("schedule iii")).toEqual({
      kind: "schedule",
      number: "III",
    });
    expect(result.parsed.get("clause 4.2")).toEqual({
      kind: "clause",
      number: "4.2",
    });
    expect(result.parsed.get("order 12 rule 6")).toEqual({
      kind: "order",
      number: "12 Rule 6",
    });
  });

  it("does not let Ind AS 116 also match as AS 116", () => {
    const result = extractIdentifiers("Ind AS 116 replaces AS 19 for leases.");
    expect(result.identifiers).toEqual(["ind as 116", "as 19"]);
  });

  it("collapses repeated whitespace and casing", () => {
    const result = extractIdentifiers("SECTION   194C and S. 80C");
    expect(result.identifiers).toEqual(["section 194c", "section 80c"]);
  });

  it("ignores ordinary uses of the same words", () => {
    expect(
      extractIdentifiers(
        "This section covers the rules of the road. As 19 students passed. The schedule was tight. Clause of the contract. Order of the day.",
      ).identifiers,
    ).toEqual([]);
    expect(
      extractIdentifiers("A subsection 3 discussion follows.").identifiers,
    ).toEqual([]);
    expect(hasIdentifier("No identifier here.")).toBe(false);
    expect(hasIdentifier("Section 194C")).toBe(true);
  });

  it("keeps a parenthesised sub-section in the canonical number", () => {
    const result = extractIdentifiers("Section 194C(2) applies.");
    expect(result.identifiers).toEqual(["section 194c(2)"]);
    expect(result.parsed.get("section 194c(2)")?.number).toBe("194C(2)");
  });
});
