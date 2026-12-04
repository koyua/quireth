import { useEffect, useState } from "react";
import {
  loadAgent,
  loadPedagogy,
  renameAgent,
  savePedagogy,
} from "../../agent/model/store";
import type {
  Pedagogy,
  PedagogyLanguage,
  PedagogyStrictness,
  PedagogyStyle,
} from "../../agent/model/types";
import { Field, Group, Segmented } from "./controls";

const STYLE_LABEL: Record<PedagogyStyle, string> = {
  socratic: "Socratic",
  direct: "Direct",
  "worked-example": "Worked example",
};

const STRICTNESS_LABEL: Record<PedagogyStrictness, string> = {
  strict: "Strict",
  balanced: "Balanced",
  lenient: "Lenient",
};

const LANGUAGE_LABEL: Record<PedagogyLanguage, string> = {
  en: "English",
  hi: "Hindi",
  hinglish: "Hinglish",
};

/** The single agent's voice, held apart from the model that runs it. */
export function TutorSettings() {
  const [name, setName] = useState("");
  const [pedagogy, setPedagogy] = useState<Pedagogy>(loadPedagogy);

  useEffect(() => {
    let live = true;
    void loadAgent().then((agent) => {
      if (live) setName(agent.name);
    });
    return () => {
      live = false;
    };
  }, []);

  function patch(next: Partial<Pedagogy>) {
    setPedagogy(savePedagogy(next));
  }

  return (
    <div className="space-y-7">
      <Group
        title="Tutor"
        note="One tutor for every course. Its name is a label, never a different model."
      >
        <Field label="Name">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => {
              const trimmed = name.trim();
              if (trimmed) void renameAgent(trimmed);
            }}
            aria-label="Tutor name"
            className="w-[220px] rounded-md border border-stroke/70 bg-transparent px-2 py-1.5 text-[11.5px] text-content/85 focus:border-content/25 focus:outline-none"
          />
        </Field>
      </Group>

      <Group title="Teaching style" note="How the tutor moves through a topic.">
        <Field label="Style">
          <Segmented
            value={pedagogy.style}
            options={(
              ["socratic", "direct", "worked-example"] as const
            ).map((id) => [id, STYLE_LABEL[id]] as const)}
            onChange={(style) => patch({ style })}
          />
        </Field>
      </Group>

      <Group title="Marking" note="How much benefit of the doubt a written answer gets.">
        <Field label="Strictness">
          <Segmented
            value={pedagogy.strictness}
            options={(
              ["strict", "balanced", "lenient"] as const
            ).map((id) => [id, STRICTNESS_LABEL[id]] as const)}
            onChange={(strictness) => patch({ strictness })}
          />
        </Field>
      </Group>

      <Group title="Language" note="The paper's own terms stay in English either way.">
        <Field label="Language">
          <Segmented
            value={pedagogy.language}
            options={(
              ["en", "hi", "hinglish"] as const
            ).map((id) => [id, LANGUAGE_LABEL[id]] as const)}
            onChange={(language) => patch({ language })}
          />
        </Field>
      </Group>

      <Group
        title="Study target"
        note="What the learner is working towards. The tutor uses it to pitch the material."
      >
        <Field label="Target">
          <input
            value={pedagogy.examTarget}
            onChange={(event) => patch({ examTarget: event.target.value })}
            placeholder="e.g. Semester 4 finals"
            aria-label="Study target"
            className="w-[220px] rounded-md border border-stroke/70 bg-transparent px-2 py-1.5 text-[11.5px] text-content/85 placeholder:text-content/20 focus:border-content/25 focus:outline-none"
          />
        </Field>
        <p className="text-[10.5px] leading-relaxed text-content/30">
          Changes apply to the next turn; a lesson already on screen is untouched.
        </p>
      </Group>
    </div>
  );
}
