/**
 * The agent is a singleton: one tutor per install, configured once and spoken
 * to for every course. There is deliberately no roster and no id to choose
 * between, so the types carry identity, not selection.
 */

export type Agent = {
  /** Fixed by the store: there is exactly one agent record. */
  id: string;
  name: string;
  createdAt: number;
};

export type PedagogyStyle = "socratic" | "direct" | "worked-example";

export type PedagogyStrictness = "strict" | "balanced" | "lenient";

export type PedagogyLanguage = "en" | "hi" | "hinglish";

export type Pedagogy = {
  style: PedagogyStyle;
  strictness: PedagogyStrictness;
  language: PedagogyLanguage;
  /** The paper the learner is actually sitting, e.g. "Semester 4 finals". */
  examTarget: string;
};

export type AgentTurnMode = "lesson" | "grade" | "chat";

export type MessageRole = "user" | "assistant" | "tool";

/**
 * One message in the transcript handed to the composer. Tool calls and their
 * results are kept as separate messages, with the ids that tie them to the
 * assistant turn that requested them, so trimming can preserve the pair.
 */
export type Message = {
  role: MessageRole;
  content: string;
  /** On an assistant message: the tool calls it made, in order. */
  toolCallIds?: string[];
  /** On a tool message: the assistant call this result answers. */
  toolCallId?: string;
};

export type TurnRequest = {
  agent: Agent;
  pedagogy: Pedagogy;
  mode: AgentTurnMode;
  courseName: string;
  /** Prior turns, oldest first. The composer trims from that end. */
  history: Message[];
  userMessage: string;
  /** Passages retrieved for this turn: the only sources the tutor may use. */
  retrievedContext: string;
  /** The lesson JSON Schema, required for mode "lesson". */
  lessonContract?: string;
  /** The rubric prompt, required for mode "grade". */
  rubricBlock?: string;
};
