import { createRoot } from "react-dom/client";
import type { ReactNode } from "react";
import "../../../../styles/index.css";
import type { Course, DocMeta } from "../../model/types";
import { validLesson } from "../../../lesson/model/testLesson";
import { AskPane } from "../AskPane";
import { CourseWorkspace } from "../CourseWorkspace";
import { MaterialPane } from "../MaterialPane";
import { LessonPane } from "../LessonPane";
import { WorkspaceHeader } from "../WorkspaceHeader";

const course: Course = {
  id: "course-1",
  name: "Cost & Management Accounting",
  examTarget: "CA Intermediate",
  createdAt: 1,
  lastOpenedAt: 1,
};

const docs: DocMeta[] = [
  {
    id: "doc-1",
    courseId: course.id,
    name: "Chapter 3 — Costing Methods.pdf",
    path: "/books/costing.pdf",
    pages: 214,
    emptyPages: [],
    addedAt: 1,
  },
  {
    id: "doc-2",
    courseId: course.id,
    name: "Ind AS 16 — Property, Plant and Equipment.pdf",
    path: "/books/ind-as-16.pdf",
    pages: 96,
    emptyPages: [5, 6, 7],
    addedAt: 2,
  },
  {
    id: "doc-3",
    courseId: course.id,
    name: "Scanned Reading Pack.pdf",
    path: "/books/scan.pdf",
    pages: 180,
    emptyPages: Array.from({ length: 121 }, (_, index) => index + 1),
    addedAt: 3,
  },
];

const lessonDocs: DocMeta[] = [
  {
    id: "sfm-2024",
    courseId: course.id,
    name: "Financial Management — SFM 2024.pdf",
    path: "/books/sfm.pdf",
    pages: 320,
    emptyPages: [],
    addedAt: 1,
  },
];

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background-base text-content">
      <aside className="flex w-[232px] shrink-0 flex-col border-r border-stroke/60">
        <div className="h-11 shrink-0" />
        <div className="px-2">
          <div className="px-2 pt-1 pb-2 text-[10.5px] font-medium tracking-[0.1em] text-content/35 uppercase">
            Courses
          </div>
          <div className="rounded-md bg-content/8 px-2 py-1.5 text-[12.5px] text-content/90">
            Cost & Management Accounting
          </div>
          <div className="px-2 py-1.5 text-[12.5px] text-content/40">
            Auditing & Assurance
          </div>
        </div>
        <div className="mt-auto border-t border-stroke/50 px-4 py-3 text-[10.5px] text-content/35">
          no model connected
        </div>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-11 shrink-0 items-center justify-end px-4">
          <span className="text-[12px] tracking-[0.02em] text-content/30">
            quireth
          </span>
        </header>
        <section className="chat-pane-background relative flex min-h-0 flex-1 flex-col">
          {children}
        </section>
      </main>
    </div>
  );
}

function DocsPreview() {
  return (
    <Frame>
      <WorkspaceHeader
        course={course}
        courses={[course, { ...course, id: "course-2", name: "Auditing & Assurance" }]}
        docs={docs}
        tab="documents"
        showTabs
        disabled={false}
        onTab={() => undefined}
        onSelect={() => undefined}
        onNewCourse={() => undefined}
      />
      <MaterialPane
        docs={docs}
        loading={false}
        adding={false}
        working={false}
        canGenerate={false}
        generating={false}
        modelConnected={false}
        onAddPdf={() => undefined}
        onGenerate={() => undefined}
        onRemove={() => undefined}
      />
    </Frame>
  );
}

function LessonPreview() {
  return (
    <Frame>
      <WorkspaceHeader
        course={course}
        courses={[course]}
        docs={lessonDocs}
        tab="lesson"
        showTabs
        disabled={false}
        onTab={() => undefined}
        onSelect={() => undefined}
        onNewCourse={() => undefined}
      />
      <LessonPane lesson={validLesson()} docs={lessonDocs} />
    </Frame>
  );
}

async function* fakeTurn(question: string) {
  const text = `Section 194C applies to contractors and sub-contractors. The payer deducts tax at source when a payment exceeds the threshold in the section, and the rate depends on whether the payee is an individual or a company.\n\nFor this course, the working is: identify the payee, check the threshold, apply the rate, then record the deduction on the date of credit or payment, whichever is earlier.\n\n(A preview answer for ${question.trim()}.)`;
  for (const word of text.split(" ")) {
    await new Promise((resolve) => setTimeout(resolve, 18));
    yield `${word} `;
  }
}

function AskPreview() {
  return (
    <Frame>
      <WorkspaceHeader
        course={course}
        courses={[course]}
        docs={docs}
        tab="ask"
        showTabs
        disabled={false}
        onTab={() => undefined}
        onSelect={() => undefined}
        onNewCourse={() => undefined}
      />
      <AskPane
        runTurn={fakeTurn}
        retrieve={() => [
          {
            docId: "doc-2",
            docName: "Ind AS 16 — Property, Plant and Equipment.pdf",
            page: 42,
            quote:
              "Depreciation is allocated on a systematic basis over the useful life of the asset.",
          },
        ]}
        courseName={course.name}
        documentCount={docs.length}
      />
    </Frame>
  );
}

function AskDisabledPreview() {
  return (
    <Frame>
      <WorkspaceHeader
        course={course}
        courses={[course]}
        docs={docs}
        tab="ask"
        showTabs
        disabled={false}
        onTab={() => undefined}
        onSelect={() => undefined}
        onNewCourse={() => undefined}
      />
      <AskPane courseName={course.name} documentCount={docs.length} />
    </Frame>
  );
}

const view = new URLSearchParams(location.search).get("view") ?? "docs";
const body =
  view === "lesson" ? (
    <LessonPreview />
  ) : view === "ask" ? (
    <AskPreview />
  ) : view === "ask-disabled" ? (
    <AskDisabledPreview />
  ) : view === "empty" ? (
    <Frame>
      <div className="flex min-h-0 flex-1 items-center justify-center px-10 py-12">
        <CourseWorkspace />
      </div>
    </Frame>
  ) : (
    <DocsPreview />
  );

createRoot(document.getElementById("root") as HTMLElement).render(body);
