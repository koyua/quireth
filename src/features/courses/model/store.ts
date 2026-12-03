import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Extraction, Course, DocMeta } from "./types";

/**
 * Course metadata lives in IndexedDB, not in a sidecar file next to the PDFs.
 * The learner's folder is theirs: quireth adds nothing to it, so moving or
 * re-syncing a course never leaves orphaned bookkeeping behind.
 */
interface QuirethDb extends DBSchema {
  courses: { key: string; value: Course };
  docs: { key: string; value: DocMeta; indexes: { courseId: string } };
  extractions: { key: string; value: Extraction };
}

const DB_NAME = "quireth.courses";
const DB_VERSION = 1;

let handle: Promise<IDBPDatabase<QuirethDb>> | null = null;

function db(): Promise<IDBPDatabase<QuirethDb>> {
  handle ??= openDB<QuirethDb>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      database.createObjectStore("courses", { keyPath: "id" });
      const docs = database.createObjectStore("docs", { keyPath: "id" });
      docs.createIndex("courseId", "courseId");
      database.createObjectStore("extractions", { keyPath: "docId" });
    },
  });
  return handle;
}

export async function listCourses(): Promise<Course[]> {
  const all = await (await db()).getAll("courses");
  return all.sort((a, b) => b.lastOpenedAt - a.lastOpenedAt);
}

export async function getCourse(id: string): Promise<Course | undefined> {
  return (await db()).get("courses", id);
}

export async function createCourse(input: {
  name: string;
  examTarget: string;
}): Promise<Course> {
  const now = Date.now();
  const course: Course = {
    id: crypto.randomUUID(),
    name: input.name.trim() || "Untitled course",
    examTarget: input.examTarget,
    createdAt: now,
    lastOpenedAt: now,
  };
  await (await db()).put("courses", course);
  return course;
}

export async function touchCourse(id: string): Promise<void> {
  const store = await db();
  const course = await store.get("courses", id);
  if (!course) return;
  await store.put("courses", { ...course, lastOpenedAt: Date.now() });
}

/** Removes the course and everything derived from it. Never the PDFs. */
export async function deleteCourse(id: string): Promise<void> {
  const store = await db();
  const docs = await store.getAllFromIndex("docs", "courseId", id);
  const tx = store.transaction(["courses", "docs", "extractions"], "readwrite");
  for (const doc of docs) {
    await tx.objectStore("extractions").delete(doc.id);
    await tx.objectStore("docs").delete(doc.id);
  }
  await tx.objectStore("courses").delete(id);
  await tx.done;
}

export async function listDocs(courseId: string): Promise<DocMeta[]> {
  const docs = await (await db()).getAllFromIndex("docs", "courseId", courseId);
  return docs.sort((a, b) => a.addedAt - b.addedAt);
}

export async function addDoc(
  input: Omit<DocMeta, "id" | "addedAt">,
): Promise<DocMeta> {
  const doc: DocMeta = { ...input, id: crypto.randomUUID(), addedAt: Date.now() };
  await (await db()).put("docs", doc);
  return doc;
}

export async function removeDoc(docId: string): Promise<void> {
  const store = await db();
  const tx = store.transaction(["docs", "extractions"], "readwrite");
  await tx.objectStore("extractions").delete(docId);
  await tx.objectStore("docs").delete(docId);
  await tx.done;
}

export async function getExtraction(
  docId: string,
): Promise<Extraction | undefined> {
  return (await db()).get("extractions", docId);
}

export async function putExtraction(extraction: Extraction): Promise<void> {
  await (await db()).put("extractions", extraction);
}

/** Every chunk in a course, for building the search index. */
export async function courseChunks(
  courseId: string,
): Promise<{ docId: string; chunks: Extraction["chunks"] }[]> {
  const docs = await listDocs(courseId);
  const store = await db();
  const out: { docId: string; chunks: Extraction["chunks"] }[] = [];
  for (const doc of docs) {
    const extraction = await store.get("extractions", doc.id);
    if (extraction) out.push({ docId: doc.id, chunks: extraction.chunks });
  }
  return out;
}
