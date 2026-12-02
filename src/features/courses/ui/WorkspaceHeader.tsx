import { ChevronDown, Plus } from "../../../shared/ui/icons";
import type { Course, DocMeta } from "../model/types";
import { summarizeDocs } from "./format";
import { BUTTON_QUIET } from "./styles";

export type WorkspaceTab = "documents" | "ask" | "lesson";

const TABS: readonly (readonly [WorkspaceTab, string])[] = [
  ["documents", "Documents"],
  ["ask", "Ask"],
  ["lesson", "Lesson"],
];

/**
 * Course identity, the switcher, and the three surfaces. The header is dense on
 * purpose: the learner should always know which course and which tab they are
 * in without reading a second line.
 */
export function WorkspaceHeader({
  course,
  courses,
  docs,
  tab,
  showTabs,
  disabled,
  onTab,
  onSelect,
  onNewCourse,
}: {
  course: Course;
  courses: readonly Course[];
  docs: readonly DocMeta[];
  tab: WorkspaceTab;
  showTabs: boolean;
  disabled: boolean;
  onTab: (tab: WorkspaceTab) => void;
  onSelect: (id: string) => void;
  onNewCourse: () => void;
}) {
  const summary = summarizeDocs(docs);

  return (
    <div className="mx-auto w-full max-w-[68ch] shrink-0 px-6 pt-8">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <p className="text-[10.5px] font-medium tracking-[0.12em] text-content/35 uppercase">
            {course.examTarget || "Course"}
          </p>
          <h1 className="mt-1.5 truncate text-[22px] leading-tight font-medium tracking-[-0.02em]">
            {course.name}
          </h1>
          <p className="mt-1.5 text-[11px] text-content/35 tabular-nums">
            {summary.documents}{" "}
            {summary.documents === 1 ? "document" : "documents"} ·{" "}
            {summary.pages} pages
            {summary.emptyPages > 0
              ? ` · ${summary.emptyPages} without text`
              : ""}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {courses.length > 1 ? (
            <div className="relative">
              <select
                aria-label="Switch course"
                title={course.name}
                value={course.id}
                disabled={disabled}
                onChange={(event) => onSelect(event.target.value)}
                className="max-w-[150px] appearance-none truncate rounded-md border border-stroke/80 bg-transparent py-1 pr-6 pl-2 text-[11px] text-content/50 hover:text-content/75 focus:border-content/20 focus:outline-none"
              >
                {courses.map((entry) => (
                  <option
                    key={entry.id}
                    value={entry.id}
                    className="bg-background-base text-content"
                  >
                    {entry.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-1.5 size-3 -translate-y-1/2 text-content/30" />
            </div>
          ) : null}
          <button
            type="button"
            disabled={disabled}
            onClick={onNewCourse}
            className={BUTTON_QUIET}
          >
            <Plus className="size-3.5" />
            New course
          </button>
        </div>
      </div>

      {showTabs ? (
        <nav className="mt-6 flex gap-5 border-b border-stroke/50">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? "page" : undefined}
              onClick={() => onTab(id)}
              className={`-mb-px border-b pb-2 text-[11.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40 ${
                tab === id
                  ? "border-content/55 text-content/90"
                  : "border-transparent text-content/35 hover:text-content/65"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
