import type { GenerateLesson } from "../../features/courses/ui/CourseWorkspace";
import type {
  AskRetrieve,
  AskTurnHistory,
} from "../../features/courses/ui/AskPane";
import { citationsFromChunks } from "../../features/courses/ui/citations";
import { activeCourseId } from "../../features/courses/model/active";
import { listCourses, listDocs } from "../../features/courses/model/store";
import { contextFor } from "../../features/courses/model/context";
import { retrieveFor } from "../../features/courses/model/pipeline";
import { loadAgent, loadPedagogy } from "../../features/agent/model/store";
import { composeTurn } from "../../features/agent/model/compose";
import { lessonPrompt } from "../../features/lesson/model/prompt";
import { parseLesson } from "../../features/lesson/model/parse";
import { setLesson } from "../../features/lesson/model/library";
import { runTurn } from "../../integrations/model/runTurn";
import type { RankedChunk } from "../../features/index/model/rank";
import type {
  GradeResult,
  Question,
  SourceRef,
} from "../../features/practice/model/types";
import { parseGrade, rubricPrompt } from "../../features/practice/model/rubric";

/** The shape `PracticeWorkspace` injects, named once so wiring can type it. */
export type GradeAnswer = (input: {
  question: Question;
  answer: string;
  sourceChunks: readonly SourceRef[];
}) => Promise<GradeResult>;

/**
 * The app layer's binding of the workspace's model-shaped props.
 *
 * The workspace was built to receive its model work rather than reach for it,
 * so the screens can render with no model at all. This file is the one place
 * that decides what "no model" means: `modelId` stays empty until the learner
 * connects a plan, and every entry point below refuses clearly rather than
 * streaming an apology from a model that was never called.
 */

let modelId = "";

const listeners = new Set<() => void>();

/** Lets the shell re-render the moment a plan is connected. */
export function subscribeModel(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function configureModel(next: { modelId: string }): void {
  modelId = next.modelId;
  for (const listener of listeners) listener();
}

export function modelConfigured(): boolean {
  return modelId.length > 0;
}

function requireModel(): string {
  if (!modelId) throw new Error("No model connected. Choose a provider and add a key in settings first.");
  return modelId;
}

/** Enough material for a lesson or an answer, cut at a chunk boundary. */
const CONTEXT_BUDGET_CHARS = 12_000;

async function gather(question: string): Promise<RankedChunk[]> {
  const courseId = activeCourseId();
  if (!courseId) return [];
  return retrieveFor(courseId, question);
}

export const askRetrieve: AskRetrieve = async (question) => {
  const courseId = activeCourseId();
  if (!courseId) return [];
  const [chunks, docs] = await Promise.all([
    retrieveFor(courseId, question),
    listDocs(courseId),
  ]);
  return citationsFromChunks(chunks, docs);
};

/**
 * Stream one answer. Yields text as it arrives; the queue exists because the
 * harness reports deltas through a callback while the UI consumes an async
 * iterator, and a single-threaded loop is the simplest honest bridge.
 */
export async function* askTurn(
  question: string,
  history: readonly AskTurnHistory[] = [],
): AsyncIterable<string> {
  const model = requireModel();
  const courseId = activeCourseId();
  const chunks = await gather(question);
  const courses = courseId ? await listCourses() : [];
  const courseName = courses.find((course) => course.id === courseId)?.name ?? "this course";

  const messages = history.flatMap((exchange) => [
    { role: "user" as const, content: exchange.question },
    { role: "assistant" as const, content: exchange.answer },
  ]);

  const { system, user } = composeTurn({
    agent: await loadAgent(),
    pedagogy: loadPedagogy(),
    mode: "chat",
    courseName,
    history: messages,
    userMessage: question,
    retrievedContext: contextFor(chunks, CONTEXT_BUDGET_CHARS),
  });

  const queue: string[] = [];
  let done = false;
  let failure: Error | undefined;
  let wake: (() => void) | undefined;

  const nudge = () => {
    const resume = wake;
    wake = undefined;
    resume?.();
  };

  await runTurn({
    system,
    user,
    model,
    courseId: courseId ?? undefined,
    onDelta: (text) => {
      queue.push(text);
      nudge();
    },
    onDone: () => {
      done = true;
      nudge();
    },
    onError: (message) => {
      failure = new Error(message);
      done = true;
      nudge();
    },
  });

  while (!done || queue.length > 0) {
    if (queue.length > 0) {
      yield queue.shift() as string;
      continue;
    }
    if (done) break;
    await new Promise<void>((resolve) => {
      wake = resolve;
    });
  }

  if (failure) throw failure;
}

/** Pull a JSON object out of a reply that may be fenced or preceded by prose. */
function jsonFrom(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error("The model replied without a lesson document.");
  }
  return JSON.parse(body.slice(start, end + 1));
}

export const generateLesson: GenerateLesson = async ({ course, docs }) => {
  const model = requireModel();
  const chunks = await retrieveFor(course.id, `${course.name} outline and key topics`);

  const { system, user } = composeTurn({
    agent: await loadAgent(),
    pedagogy: loadPedagogy(),
    mode: "chat",
    courseName: course.name,
    history: [],
    // The lesson prompt already carries the JSON contract, so the composer is
    // used in plain mode rather than attaching a second copy of it.
    userMessage: lessonPrompt({
      subject: course.name,
      examTarget: course.examTarget,
      topic: docs.map((doc) => doc.name).join(", "),
      sources: chunks.map((chunk) => ({
        docId: chunk.docId,
        label: `${chunk.docId} pp. ${chunk.pageFrom}-${chunk.pageTo}`,
        excerpt: chunk.text,
      })),
    }),
    retrievedContext: contextFor(chunks, CONTEXT_BUDGET_CHARS),
  });

  let reply = "";
  let failure: Error | undefined;
  const turn = await runTurn({
    system,
    user,
    model,
    courseId: course.id,
    onDelta: (text) => {
      reply += text;
    },
    onDone: () => undefined,
    onError: (message) => {
      failure = new Error(message);
    },
  });
  await turn.done;
  if (failure) throw failure;

  const lesson = parseLesson(jsonFrom(reply));
  // Practice is a sibling of the workspace, so the lesson goes where both can
  // see it rather than into the pane that happened to request it.
  setLesson(course.id, lesson);
  return lesson;
};

/**
 * Blank-page marking. The prompt is the rubric, so the model is never asked to
 * decide what is worth a mark — only whether the learner wrote each point.
 * `parseGrade` then clamps every award against the scheme, which means a
 * wandering reply still produces a verdict that matches the exam.
 */
export const gradeAnswer: GradeAnswer = async ({
  question,
  answer,
  sourceChunks,
}) => {
  const model = requireModel();

  const { system, user } = composeTurn({
    agent: await loadAgent(),
    pedagogy: loadPedagogy(),
    mode: "chat",
    courseName: "",
    history: [],
    userMessage: rubricPrompt({ question, answer, strictness: "strict" }),
    retrievedContext: sourceChunks
      .map(
        (chunk) =>
          `${chunk.doc}${chunk.page ? ` p. ${chunk.page}` : ""}\n${
            chunk.excerpt ?? ""
          }`,
      )
      .join("\n\n"),
  });

  let reply = "";
  let failure: Error | undefined;
  const turn = await runTurn({
    system,
    user,
    model,
    onDelta: (text) => {
      reply += text;
    },
    onDone: () => undefined,
    onError: (message) => {
      failure = new Error(message);
    },
  });
  await turn.done;
  if (failure) throw failure;

  return parseGrade(reply, question, "strict");
};
