import { describe, expect, it } from "vitest";
import { validLesson } from "../../lesson/model/testLesson";
import { countShortChecks, questionsFromLesson, spanText } from "./fromLesson";

describe("questionsFromLesson", () => {
  it("turns only rubric-bearing checks into practice questions", () => {
    const lesson = validLesson();
    const questions = questionsFromLesson(lesson);

    expect(questions).toHaveLength(countShortChecks(lesson));
    expect(questions.length).toBeGreaterThan(0);
    for (const question of questions) {
      expect(question.markingPoints.length).toBeGreaterThan(0);
      expect(question.marks).toBeGreaterThan(0);
    }
  });

  it("keeps the exam's marks and every payable point, in order", () => {
    const [question] = questionsFromLesson(validLesson());

    expect(question?.prompt).toBe("Compute the present value of the annuity.");
    expect(question?.marks).toBe(4);
    expect(question?.markingPoints.map((point) => point.id)).toEqual([
      "rate",
      "flows",
    ]);
    expect(
      question?.markingPoints.reduce((sum, point) => sum + point.marks, 0),
    ).toBe(4);
  });

  it("never marks a point required, because the lesson schema cannot say so", () => {
    for (const question of questionsFromLesson(validLesson())) {
      for (const point of question.markingPoints) {
        expect(point.required).toBe(false);
      }
    }
  });

  it("carries the block's citation through to the question", () => {
    const [question] = questionsFromLesson(validLesson());

    expect(question?.cites[0]).toMatchObject({ id: "sfm-2024", page: 214 });
  });

  it("resolves document ids to names when given a lookup", () => {
    const [question] = questionsFromLesson(validLesson(), (docId) =>
      docId === "sfm-2024" ? "SFM 2024.pdf" : docId,
    );

    expect(question?.cites[0]?.doc).toBe("SFM 2024.pdf");
  });

  it("falls back to the id rather than inventing a file name", () => {
    const [question] = questionsFromLesson(validLesson());

    expect(question?.cites[0]?.doc).toBe("sfm-2024");
  });

  it("gives every question a stable, unique id", () => {
    const questions = questionsFromLesson(validLesson());
    const ids = questions.map((question) => question.id);

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toMatch(/^lesson-/);
  });

  it("returns nothing for a lesson with no short checks", () => {
    const lesson = validLesson();
    const stripped = {
      ...lesson,
      sections: lesson.sections.map((section) => ({
        ...section,
        blocks: section.blocks.filter((block) => block.kind !== "check"),
      })),
    };
    const nonEmpty = {
      ...stripped,
      sections: stripped.sections.filter((section) => section.blocks.length > 0),
    };

    expect(questionsFromLesson(nonEmpty)).toEqual([]);
  });
});

describe("spanText", () => {
  it("renders text, terms and maths without markup", () => {
    expect(spanText({ kind: "text", text: "Present value" })).toBe(
      "Present value",
    );
    expect(
      spanText({
        kind: "term",
        term: "annuity",
        definition: "a series",
        source: { docId: "sfm-2024", page: 214 },
      }),
    ).toBe("annuity");
    expect(spanText({ kind: "math", latex: "PV = C/r" })).toBe("PV = C/r");
  });

  it("flattens emphasis back into its words", () => {
    expect(
      spanText({
        kind: "emphasis",
        spans: [
          { kind: "text", text: "not " },
          { kind: "math", latex: "C" },
        ],
      }),
    ).toBe("not C");
  });
});
