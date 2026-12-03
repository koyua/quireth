import { personaDoc } from "./persona";
import type { Message, TurnRequest } from "./types";

/**
 * Characters of prior conversation the tutor is shown. A character budget,
 * not a message count, because one pasted answer can outweigh a dozen short
 * exchanges. Raising it costs latency and context on every turn.
 */
export const HISTORY_BUDGET_CHARS = 6_000;

const ROLE_LABEL: Record<Message["role"], string> = {
  user: "Learner",
  assistant: "Tutor",
  tool: "Tool result",
};

const EMPTY_RETRIEVAL =
  "No retrieved material was supplied. Do not state any fact about the course this turn; tell the learner their material has no relevant passage and ask them to add or select one.";

const CHAT_INSTRUCTION = [
  "## This turn",
  "Answer as the tutor in prose. Teach and check understanding; do not emit lesson JSON or a grade object. Every factual claim carries a page citation, and a claim the supplied material cannot support is a gap, not a guess.",
].join("\n");

function renderMessage(message: Message): string {
  const calls = message.toolCallIds?.length
    ? ` [calls: ${message.toolCallIds.join(", ")}]`
    : "";
  const result = message.toolCallId ? ` [call: ${message.toolCallId}]` : "";
  return `${ROLE_LABEL[message.role]}${calls}${result}: ${message.content.trim()}`;
}

/**
 * Consecutive messages belonging to one learner turn: the learner's message
 * first, then every assistant reply and tool result until the next learner
 * message. A leading group with no learner message is an orphan.
 */
function turnsOf(history: readonly Message[]): Message[][] {
  const turns: Message[][] = [];
  for (const message of history) {
    const open = turns[turns.length - 1];
    if (!open || message.role === "user") turns.push([message]);
    else open.push(message);
  }
  return turns;
}

/**
 * The recent transcript, oldest kept turn first, capped at
 * HISTORY_BUDGET_CHARS. Trimming drops whole turns from the oldest end, so an
 * assistant reply, a tool call and its result never appear without the
 * question that produced them. A turn larger than the entire budget is
 * dropped rather than cut: half a turn would teach the model a conversation
 * that never happened.
 */
export function renderHistory(history: readonly Message[]): string {
  const turns = turnsOf(history);
  const kept: string[] = [];
  let used = 0;
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    const turn = turns[index];
    if (turn[0].role !== "user") continue;
    const block = turn.map(renderMessage).join("\n");
    const cost = kept.length === 0 ? block.length : block.length + 2;
    if (used + cost > HISTORY_BUDGET_CHARS) break;
    kept.unshift(block);
    used += cost;
  }
  return kept.join("\n\n");
}

function lessonSection(contract: string | undefined): string {
  const schema = contract?.trim();
  if (!schema) {
    throw new Error("A lesson turn needs the lesson JSON contract.");
  }
  return [
    "## Lesson contract",
    "Return one lesson JSON document and nothing else: no prose before or after it, no markdown fence, no comments. The schema below is normative; a reply that does not validate has failed the turn.",
    schema,
  ].join("\n");
}

function gradeSection(rubricBlock: string | undefined): string {
  const rubric = rubricBlock?.trim();
  if (!rubric) {
    throw new Error("A grade turn needs the rubric block.");
  }
  return [
    "## Marking contract",
    "Mark with the rubric below and return only the grade JSON it describes. Every awarded point must quote the learner's own words; if you cannot quote it, award nothing.",
    rubric,
  ].join("\n");
}

function modeSection(request: TurnRequest): string {
  switch (request.mode) {
    case "lesson":
      return lessonSection(request.lessonContract);
    case "grade":
      return gradeSection(request.rubricBlock);
    case "chat":
      return CHAT_INSTRUCTION;
  }
}

/**
 * Join everything one turn needs: the persona, the learner's chosen pedagogy,
 * the course, the retrieved sources, the mode's contract, the recent
 * transcript and the message being answered. The contract is selected by mode
 * alone, so a lesson contract can never leak into a chat or a grade turn.
 */
export function composeTurn(request: TurnRequest): {
  system: string;
  user: string;
} {
  const { agent, pedagogy, mode } = request;
  const system = [
    personaDoc(pedagogy, agent.name),
    "",
    "## Teaching settings for this turn",
    `Mode: ${mode}`,
    `Style: ${pedagogy.style}`,
    `Strictness: ${pedagogy.strictness}`,
    `Language: ${pedagogy.language}`,
    `Exam target: ${pedagogy.examTarget}`,
    "",
    "## Course",
    `Name: ${request.courseName.trim() || "Untitled course"}`,
  ].join("\n");

  const sections = [
    "## Retrieved material — the only sources allowed this turn",
    request.retrievedContext.trim() || EMPTY_RETRIEVAL,
    modeSection(request),
  ];
  const transcript = renderHistory(request.history);
  if (transcript.length > 0) {
    sections.push("## Recent conversation", transcript);
  }
  sections.push(
    "## Learner's message",
    request.userMessage.trim() || "(The learner sent no message.)",
  );
  return { system, user: sections.join("\n\n") };
}
