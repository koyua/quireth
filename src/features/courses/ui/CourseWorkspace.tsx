import { useState } from "react";
import type { Lesson } from "../../lesson/model/schema";
import type { Course, DocMeta } from "../model/types";
import { retrieveFor } from "../model/pipeline";
import { AskPane, type AskRetrieve, type AskTurn } from "./AskPane";
import { EmptyState } from "./EmptyState";
import { IngestNotice } from "./IngestNotice";
import { LessonPane } from "./LessonPane";
import { MaterialPane } from "./MaterialPane";
import { NewCourseForm } from "./NewCourseForm";
import { NoLessonPane } from "./NoLessonPane";
import { WorkspaceHeader, type WorkspaceTab } from "./WorkspaceHeader";
import { citationsFromChunks } from "./citations";
import { courseNameFromFile } from "./format";
import { useCourses } from "./useCourses";
import { useIngest } from "./useIngest";

export type GenerateLesson = (input: { course: Course; docs: readonly DocMeta[] }) => Promise<Lesson>;

/**
 * The course pane. It owns which course is open, the document shelf, and the
 * three surfaces built from those documents. Model work is injected; when the
 * parent has no model, the actions say so instead of rendering sample content.
 */
export function CourseWorkspace({
  runTurn,
  retrieve,
  generateLesson,
}: {
  runTurn?: AskTurn;
  retrieve?: AskRetrieve;
  generateLesson?: GenerateLesson;
}) {
  const library = useCourses();
  const ingest = useIngest();
  const [tab, setTab] = useState<WorkspaceTab>("documents");
  const [adding, setAdding] = useState(false);
  const [firstRunBusy, setFirstRunBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const course = library.course;
  const docs = library.docs;
  const error = ingest.error ?? library.error ?? generateError;
  const working = adding || firstRunBusy || ingest.busy;

  function messageOf(cause: unknown, fallback: string): string {
    return cause instanceof Error && cause.message ? cause.message : fallback;
  }

  function dismissError() {
    if (ingest.error) ingest.reset();
    library.clearError();
    setGenerateError(null);
  }

  async function handleFirstPdf() {
    if (firstRunBusy) return;
    setFirstRunBusy(true);
    try {
      const pdf = await ingest.pick();
      if (!pdf) return;
      const created = await library.create({
        name: courseNameFromFile(pdf.name),
        examTarget: "General",
      });
      if (!created) return;
      const result = await ingest.ingest(created.id, pdf);
      if (result) await library.refreshDocs();
    } finally {
      setFirstRunBusy(false);
    }
  }

  async function handleAddPdf() {
    if (!course || adding) return;
    setAdding(true);
    try {
      const result = await ingest.addPdf(course.id);
      if (result) await library.refreshDocs();
    } finally {
      setAdding(false);
    }
  }

  async function generate() {
    if (!course || !generateLesson || docs.length === 0 || generating) return;
    setGenerating(true);
    setGenerateError(null);
    try {
      const next = await generateLesson({ course, docs });
      setLesson(next);
      setTab("lesson");
    } catch (cause) {
      setGenerateError(messageOf(cause, "Could not generate the lesson."));
    } finally {
      setGenerating(false);
    }
  }

  async function handleSelect(id: string) {
    if (working || generating) return;
    ingest.reset();
    setCreating(false);
    setLesson(null);
    setGenerateError(null);
    setTab("documents");
    await library.select(id);
  }

  async function createCourse(input: {
    name: string;
    examTarget: string;
  }): Promise<boolean> {
    const created = await library.create(input);
    if (!created) return false;
    ingest.reset();
    setLesson(null);
    setGenerateError(null);
    setCreating(false);
    setTab("documents");
    return true;
  }

  if (library.loading) {
    return (
      <section className="flex flex-1 items-center justify-center">
        <p className="text-[12px] text-content/30">Reading your library…</p>
      </section>
    );
  }

  if (!course) {
    return (
      <section className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-10 py-12">
        <div className="w-full max-w-[520px]">
          <EmptyState
            onAddFirstPdf={() => void handleFirstPdf()}
            busy={working}
          />
          {error ? (
            <div className="mt-5 flex items-baseline justify-between gap-4 border-t border-stroke/50 pt-3">
              <p className="text-[12px] leading-relaxed text-content/50">
                {error}
              </p>
              <button
                type="button"
                onClick={dismissError}
                className="shrink-0 text-[10.5px] text-content/35 transition-colors hover:text-content/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40"
              >
                Dismiss
              </button>
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  const canGenerate = Boolean(generateLesson) && docs.length > 0;
  const showTabs = docs.length > 0 || Boolean(lesson);
  const activeTab: WorkspaceTab = showTabs ? tab : "documents";
  const searchCourse: AskRetrieve =
    retrieve ??
    (async (question) =>
      citationsFromChunks(await retrieveFor(course.id, question), docs));

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <WorkspaceHeader
        course={course}
        courses={library.courses}
        docs={docs}
        tab={activeTab}
        showTabs={showTabs && !creating}
        disabled={working || generating}
        onTab={setTab}
        onSelect={(id) => void handleSelect(id)}
        onNewCourse={() => setCreating(true)}
      />
      <IngestNotice
        status={ingest.status}
        progress={ingest.progress}
        result={ingest.result}
        error={error}
        onDismiss={dismissError}
      />
      {creating ? (
        <NewCourseForm onCreate={createCourse} onCancel={() => setCreating(false)} />
      ) : activeTab === "ask" ? null : activeTab === "lesson" && lesson ? (
        <LessonPane
          lesson={lesson}
          docs={docs}
          onRegenerate={generateLesson ? () => void generate() : undefined}
          regenerating={generating}
        />
      ) : activeTab === "lesson" ? (
        <NoLessonPane
          canGenerate={canGenerate}
          generating={generating}
          modelConnected={Boolean(generateLesson)}
          onGenerate={() => void generate()}
        />
      ) : (
        <MaterialPane
          docs={docs}
          loading={library.docsLoading}
          adding={adding}
          working={working || generating}
          canGenerate={canGenerate}
          generating={generating}
          modelConnected={Boolean(generateLesson)}
          onAddPdf={() => void handleAddPdf()}
          onGenerate={() => void generate()}
          onRemove={async (doc) => {
            await library.removeDocument(doc.id);
            setLesson(null);
          }}
          removeDisabled={generating}
        />
      )}

      {docs.length > 0 ? (
        <AskPane
          key={course.id}
          hidden={creating || activeTab !== "ask"}
          runTurn={runTurn}
          retrieve={searchCourse}
          courseName={course.name}
          documentCount={docs.length}
        />
      ) : !creating && activeTab === "ask" ? (
        <div className="mx-auto w-full max-w-[68ch] px-6 pt-10">
          <p className="text-[12.5px] text-content/40">
            Add a document to ask questions about it.
          </p>
        </div>
      ) : null}
    </section>
  );
}
