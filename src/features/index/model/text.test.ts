import { describe, expect, it } from "vitest";
import { buildTextDrafts, splitSentences, wordCount } from "./text";
import type { Sentence } from "./text";

function sentenceList(
  count: number,
  words: number,
  listish = false,
): Sentence[] {
  return Array.from({ length: count }, (_, index) => {
    const fillers = Array.from({ length: words - 2 }, () => "filler");
    return {
      text: `Sentence ${index} ${fillers.join(" ")}.`,
      page: 1 + Math.floor(index / 20),
      listish,
    };
  });
}

describe("text", () => {
  it("splits sentences without breaking abbreviations", () => {
    expect(
      splitSentences(
        "Section 194C applies to contractors. Sec. 194C covers payments. Rs. 500 is the threshold. The next section follows.",
      ),
    ).toEqual([
      "Section 194C applies to contractors.",
      "Sec. 194C covers payments.",
      "Rs. 500 is the threshold.",
      "The next section follows.",
    ]);
  });

  it("keeps a long section inside the 250-450 word band with one sentence overlap", () => {
    const sentences = sentenceList(30, 21);
    const drafts = buildTextDrafts(sentences);
    expect(drafts.length).toBe(2);
    for (const draft of drafts) {
      expect(wordCount(draft.text)).toBeGreaterThanOrEqual(250);
      expect(wordCount(draft.text)).toBeLessThanOrEqual(450);
      expect(draft.kind).toBe("prose");
    }
    const firstSentences = splitSentences(drafts[0].text);
    const lastOfFirst = firstSentences[firstSentences.length - 1];
    expect(drafts[1].text.startsWith(lastOfFirst)).toBe(true);
  });

  it("does not pad a short section to the minimum", () => {
    const drafts = buildTextDrafts(sentenceList(4, 8));
    expect(drafts).toHaveLength(1);
    expect(wordCount(drafts[0].text)).toBeLessThan(250);
  });

  it("marks a majority-list draft as a list", () => {
    const drafts = buildTextDrafts(sentenceList(4, 8, true));
    expect(drafts[0].kind).toBe("list");
  });

  it("counts hyphenated and identifier tokens as one word each", () => {
    expect(wordCount("pre-paid s.194C 1,200")).toBe(3);
  });
});
