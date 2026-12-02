import { useState, type FormEvent } from "react";
import { BUTTON_PRIMARY, BUTTON_QUIET, FIELD } from "./styles";

/**
 * Two fields, because a course needs a name and an exam target. It stays open
 * and keeps its values if creation fails; the error is shown by the workspace
 * above the form.
 */
export function NewCourseForm({
  onCreate,
  onCancel,
}: {
  onCreate: (input: { name: string; examTarget: string }) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [examTarget, setExamTarget] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onCreate({
        name: name.trim(),
        examTarget: examTarget.trim() || "General",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <form
        onSubmit={(event) => void submit(event)}
        className="mx-auto w-full max-w-[68ch] px-6 pt-8 pb-16"
      >
        <div className="border-t border-stroke/60 pt-5">
          <h2 className="text-[10.5px] font-medium tracking-[0.12em] text-content/35 uppercase">
            New course
          </h2>
          <div className="mt-3 space-y-2">
            <input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Course name"
              aria-label="Course name"
              className={FIELD}
            />
            <input
              value={examTarget}
              onChange={(event) => setExamTarget(event.target.value)}
              placeholder="Exam target — e.g. CA Intermediate"
              aria-label="Exam target"
              className={FIELD}
            />
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="submit"
              disabled={!name.trim() || submitting}
              className={BUTTON_PRIMARY}
            >
              {submitting ? "Creating…" : "Create course"}
            </button>
            <button type="button" onClick={onCancel} className={BUTTON_QUIET}>
              Cancel
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
