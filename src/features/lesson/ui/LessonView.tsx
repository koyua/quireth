import type { Lesson } from "../model/schema";
import { BlockView } from "./blocks/BlockView";

/**
 * The reading surface: title, a quiet meta line, then sections of typed blocks
 * on a 68ch measure. It renders whatever the model gives it and nothing it
 * does not — no fallback prose, no placeholder figures.
 */
export function LessonView({ lesson }: { lesson: Lesson }) {
  const sections = lesson.sections.length;

  return (
    <article
      data-lesson-id={lesson.id}
      className="mx-auto w-full max-w-[68ch] px-6 pt-10 pb-24 text-content"
    >
      <header>
        <p className="text-[10.5px] font-medium uppercase tracking-[0.12em] text-content/35">
          {lesson.examTarget} · {lesson.subject}
        </p>
        <h1 className="mt-2.5 text-[30px] leading-[1.15] font-medium tracking-[-0.02em]">
          {lesson.title}
        </h1>
        <p className="mt-2 text-[11.5px] text-content/35 tabular-nums">
          {lesson.estimatedMinutes} min read · {sections}{" "}
          {sections === 1 ? "section" : "sections"}
        </p>
      </header>

      {lesson.sections.map((section, sectionIndex) => (
        <section key={sectionIndex} className="mt-11">
          <div className="flex items-baseline gap-3 border-t border-stroke/60 pt-4">
            <span className="text-[10.5px] font-medium text-content/25 tabular-nums">
              {String(sectionIndex + 1).padStart(2, "0")}
            </span>
            <h2 className="text-[18px] leading-snug font-medium tracking-tight text-content/90">
              {section.title}
            </h2>
          </div>

          <div className="mt-4 space-y-4">
            {section.blocks.map((block, blockIndex) => (
              <BlockView key={blockIndex} block={block} />
            ))}
          </div>
        </section>
      ))}
    </article>
  );
}
