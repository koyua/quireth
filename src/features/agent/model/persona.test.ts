import { describe, expect, it } from "vitest";
import { personaDoc } from "./persona";
import type { Pedagogy } from "./types";

const pedagogy: Pedagogy = {
  style: "socratic",
  strictness: "strict",
  language: "en",
  examTarget: "CA Intermediate",
};

describe("personaDoc", () => {
  it("requires a page citation on every factual block", () => {
    const text = personaDoc(pedagogy, "Prof. Quireth");
    expect(text).toContain("Every factual block you produce must carry a page citation");
    expect(text).toContain("No claim without a citation");
  });

  it("forbids facts that the retrieved material does not support", () => {
    const text = personaDoc(pedagogy, "Prof. Quireth");
    expect(text).toContain("the only sources you may treat as true");
    expect(text).toContain("Never fill a gap from memory");
    expect(text).toContain("never invent a section");
    expect(text).toContain("does not cover the point");
  });

  it("marks to the scheme and stays strict rather than reassuring", () => {
    const text = personaDoc(pedagogy, "Prof. Quireth");
    expect(text).toContain("marking scheme");
    expect(text).toContain("be strict rather than reassuring");
    expect(text).toContain("do not call a partial answer correct");
  });

  it("checks understanding one question at a time", () => {
    expect(personaDoc(pedagogy, "Prof. Quireth")).toContain(
      "ask one question at a time",
    );
  });

  it("takes its voice from the pedagogy", () => {
    const direct = personaDoc({ ...pedagogy, style: "direct" }, "Prof. Quireth");
    expect(direct).toContain("Teach directly");
    expect(direct).toContain("Teaching style: direct");

    const hinglish = personaDoc(
      { ...pedagogy, language: "hinglish" },
      "Prof. Quireth",
    );
    expect(hinglish).toContain("Teach in Hinglish");

    const lenient = personaDoc(
      { ...pedagogy, strictness: "lenient" },
      "Prof. Quireth",
    );
    expect(lenient).toContain("Be generous with wording and only with wording");
  });

  it("names the tutor and the paper it is preparing for", () => {
    const text = personaDoc(pedagogy, "  Acharya  ");
    expect(text).toContain("You are Acharya");
    expect(text).toContain("CA Intermediate");
  });
});
