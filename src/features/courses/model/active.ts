/**
 * The course the learner currently has open.
 *
 * `useCourses` owns selection state, but the model-facing calls are built in
 * the app layer and have no hook to read it from. Rather than thread a course
 * id through every prop of the workspace, the hook mirrors its selection here.
 *
 * Deliberately a module-level record and not React state: it is read at call
 * time, inside an async generator, where a stale closure would otherwise pin
 * the first course the learner ever opened.
 */
let active: string | null = null;

export function setActiveCourseId(id: string | null): void {
  active = id;
}

export function activeCourseId(): string | null {
  return active;
}
