import { Plus } from "../../shared/ui/icons";

/**
 * The course rail. One kind of item lives here — a course — because quireth has
 * exactly one agent and courses are the only things a learner accumulates.
 */
export function CourseRail() {
  return (
    <div className="flex min-h-0 flex-1 flex-col px-2">
      <div className="flex items-center justify-between px-2 pt-1 pb-2">
        <span className="text-[10.5px] font-medium tracking-[0.1em] text-content/35 uppercase">
          Courses
        </span>
        <button
          type="button"
          aria-label="New course"
          className="grid size-6 place-items-center rounded-md text-content/40 transition-colors hover:bg-content/8 hover:text-content/90"
        >
          <Plus className="size-3.5" />
        </button>
      </div>

      <p className="px-2 py-8 text-center text-[12px] leading-relaxed text-content/30">
        No courses yet.
        <br />
        Add a PDF to begin.
      </p>
    </div>
  );
}
