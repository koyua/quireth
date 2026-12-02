import { useCallback, useEffect, useRef, useState } from "react";
import { setActiveCourseId } from "../model/active";
import {
  createCourse as createCourseRecord,
  deleteCourse as deleteCourseRecord,
  listCourses,
  listDocs,
  removeDoc as removeDocRecord,
  touchCourse,
} from "../model/store";
import type { Course, DocMeta } from "../model/types";
import {
  localStore,
  readStoredCourseId,
  writeStoredCourseId,
} from "./selection";

function messageOf(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

/**
 * The course library. Store calls stay here; screens receive plain state and
 * actions. The selected course is remembered across launches, and an id that
 * no longer exists falls back to the most recently opened course rather than
 * showing a phantom selection.
 */
export function useCourses() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // The app layer builds the model calls; it reads the open course from here.
  useEffect(() => {
    setActiveCourseId(selectedId);
  }, [selectedId]);
  const [docs, setDocs] = useState<DocMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [docsLoading, setDocsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectedRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const all = await listCourses();
        if (cancelled) return;
        setCourses(all);
        const stored = readStoredCourseId();
        const initial = all.find((course) => course.id === stored) ?? all[0];
        if (!initial) return;

        selectedRef.current = initial.id;
        setSelectedId(initial.id);
        writeStoredCourseId(localStore(), initial.id);
        setDocsLoading(true);
        await touchCourse(initial.id);
        const initialDocs = await listDocs(initial.id);
        if (!cancelled) setDocs(initialDocs);
      } catch (cause) {
        if (!cancelled) {
          setError(messageOf(cause, "Could not read the course library."));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setDocsLoading(false);
        }
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  const select = useCallback(async (id: string | null) => {
    selectedRef.current = id;
    setSelectedId(id);
    writeStoredCourseId(localStore(), id);
    setDocs([]);
    setError(null);
    if (!id) {
      setDocsLoading(false);
      return;
    }

    setDocsLoading(true);
    try {
      await touchCourse(id);
      const next = await listDocs(id);
      if (selectedRef.current === id) setDocs(next);
    } catch (cause) {
      if (selectedRef.current === id) {
        setError(messageOf(cause, "Could not open that course."));
      }
    } finally {
      if (selectedRef.current === id) setDocsLoading(false);
    }
  }, []);

  const create = useCallback(
    async (input: { name: string; examTarget: string }): Promise<Course | null> => {
      setError(null);
      try {
        const course = await createCourseRecord(input);
        setCourses((previous) => [course, ...previous]);
        selectedRef.current = course.id;
        setSelectedId(course.id);
        writeStoredCourseId(localStore(), course.id);
        setDocs([]);
        setDocsLoading(false);
        return course;
      } catch (cause) {
        setError(messageOf(cause, "Could not create the course."));
        return null;
      }
    },
    [],
  );

  const remove = useCallback(
    async (id: string): Promise<void> => {
      setError(null);
      try {
        await deleteCourseRecord(id);
        const remaining = await listCourses();
        setCourses(remaining);
        if (selectedRef.current === id) {
          await select(remaining[0]?.id ?? null);
        }
      } catch (cause) {
        setError(messageOf(cause, "Could not delete the course."));
      }
    },
    [select],
  );

  const refreshDocs = useCallback(async (): Promise<DocMeta[]> => {
    const id = selectedRef.current;
    if (!id) return [];
    try {
      const next = await listDocs(id);
      if (selectedRef.current === id) setDocs(next);
      return next;
    } catch (cause) {
      setError(messageOf(cause, "Could not read the documents in this course."));
      return [];
    }
  }, []);

  const removeDocument = useCallback(
    async (docId: string): Promise<void> => {
      const id = selectedRef.current;
      if (!id) return;
      setError(null);
      try {
        await removeDocRecord(docId);
        const next = await listDocs(id);
        if (selectedRef.current === id) setDocs(next);
      } catch (cause) {
        setError(messageOf(cause, "Could not remove that document."));
      }
    },
    [],
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    courses,
    course: courses.find((entry) => entry.id === selectedId) ?? null,
    docs,
    loading,
    docsLoading,
    error,
    select,
    create,
    remove,
    removeDocument,
    refreshDocs,
    clearError,
  };
}

export type CoursesApi = ReturnType<typeof useCourses>;
