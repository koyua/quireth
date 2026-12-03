# quireth — lesson document model

The contract between generation and rendering. Nothing else in the product works
until this is stable, because every surface (reader, review, export, podcast
script, grading) reads from it.

## Why a model and not markdown

Markdown cannot express a glossed term, a data-filled figure, or a marked
question. Every one of those has to be a first-class node or it becomes HTML
smuggled through a string, which breaks validation, a11y, and restyling.

So: generation emits typed blocks; the renderer owns appearance. The model is
the quality floor — a weak model produces *less* structure, never broken
structure.

## Core

```ts
type Lesson = {
  id: string
  title: string
  goal?: string            // one line: what the learner can do after this
  blocks: Block[]
  sources: SourceRef[]     // what this was generated from
}

type SourceRef = {
  id: string               // stable within a course
  doc: string              // filename or URL
  page?: number
  excerpt?: string         // the covered range, for citation hover
}

type Span =
  | string
  | { b: Span[] }          // bold
  | { i: Span[] }          // italic
  | { math: string }       // inline KaTeX, display=false
  | { term: string; def: string; src?: string }   // the hover word
  | { cite: string }       // -> SourceRef.id, renders as a superscript
```

`term` is the hover word. It is not a link and not a tooltip by accident —
it carries its own definition inline so the lesson stays readable offline and
in export. `src` optionally points at where the term is defined in the source.

## Blocks

```ts
type Block =
  | { t: 'h'; level: 1 | 2; text: string }
  | { t: 'p'; spans: Span[] }
  | { t: 'callout'; kind: 'define' | 'warn' | 'insight' | 'exam'; text: Span[] }
  | { t: 'figure'; spec: Figure }
  | { t: 'check'; spec: Check }
  | { t: 'math'; tex: string; label?: string }
  | { t: 'quote'; text: Span[]; cite?: string }
```

## Figures — data, never drawing

The model never emits an image or an SVG. It picks a primitive and fills it.
That is the whole trick: consistency comes from the renderer, not the prompt.

```ts
type Figure = { title?: string; caption?: string; alt: string; src?: string } & (
  | { kind: 'compare'; columns: { label: string; tone?: 'pos'|'neg'|'neutral';
                                  items: string[] }[] }
  | { kind: 'table'; cols: string[]; rows: string[][]; align?: ('l'|'r')[] }
  | { kind: 'flow'; nodes: { label: string; note?: string }[]; direction?: 'lr'|'td' }
  | { kind: 'ladder'; steps: { n: string; label: string; note?: string }[] }
  | { kind: 'waterfall'; start: { label: string; value: number };
                         deltas: { label: string; value: number }[];
                         end: { label: string; value: number }; unit: string }
  | { kind: 'bars'; unit: string; items: { label: string; value: number;
                                           tone?: 'pos'|'neg' }[] }
  | { kind: 'range'; unit: string; items: { label: string; lo: number;
                                            hi: number; mid?: number }[] }
  | { kind: 'matrix2'; x: string; y: string; quadrants: [string,string,string,string];
                       points?: { label: string; x: number; y: number }[] }
  | { kind: 'timeline'; unit?: string; points: { label: string; at: number;
                                                 note?: string }[] }
  | { kind: 'tree'; root: string; children: { label: string; children?: string[] }[] }
  | { kind: 'cycle'; steps: string[] }
  | { kind: 'stack'; layers: { label: string; share?: number }[] }   // capital, cost build-up
  | { kind: 'annotated'; src: string; pins: { n: number; label: string;
                                              x: number; y: number }[] }
)
```

`compare`, `ladder`, `waterfall`, `matrix2` and `stack` cover nearly every
concept in a finance/management syllabus. `annotated` is the escape hatch for a
real diagram from the source, pinned rather than redrawn.

`animated` is deliberately absent. Motion is the renderer's decision per kind,
not a field the generator sets.

## Checks

```ts
type Check = { prompt: string; src?: string } & (
  | { kind: 'mcq'; options: string[]; answer: number; why?: Span[] }
  | { kind: 'multi'; options: string[]; answer: number[]; why?: Span[] }
  | { kind: 'fill'; before: string; after: string; answer: string[]; why?: Span[] }
  | { kind: 'order'; items: string[]; why?: Span[] }
  | { kind: 'match'; left: string[]; right: string[]; answer: number[]; why?: Span[] }
  | { kind: 'numeric'; unit?: string; answer: number; tol: number; why?: Span[] }
  | { kind: 'short'; rubric: Rubric }        // the one that matters
)

type Rubric = {
  maxMarks: number
  points: { id: string; text: string; marks: number }[]
  model?: Span[][]          // acceptable shape, not a script to memorise
}
```

`short` is the wedge. Everything else tests recognition; this tests production.
The rubric is the marking scheme, so the grader's job is per-point marking, not
a vibe score — it returns `{ id, awarded, note }[]` and the total is derived, so
feedback always points at a specific lost mark.

## The degradation ladder

Binding: every generator call goes through this, and it is what makes BYO
inference safe.

1. Model returns the full model, validated against JSON Schema. Best case.
2. On schema failure, re-ask **once** with the validator errors appended.
3. Still failing: apply a downgrade map — `matrix2|cycle|tree|timeline` →
   `table`; `waterfall|range` → `bars`; `annotated` → `p` + `cite`. Figures
   never disappear into nothing; they degrade to a strictly simpler primitive.
4. Still failing: strip to `p`/`h`/`callout` only, flag the lesson
   `degraded: true`, and surface it in the UI ("simplified for this model").

A lesson that renders plainly is a success. A lesson that renders half-broken
is the failure mode that kills trust, and it is always a schema problem, not a
model problem.

## Validation rules worth enforcing

- `alt` required on every figure. No exceptions.
- `answer` indices must be in range for their `options`.
- `waterfall`: `start + Σdeltas === end` within rounding, else reject.
- `stack.share` values sum to 1 when present.
- A `term` may not be defined twice in the same lesson with different text.
- No lesson block may exceed ~180 words; long prose gets split, so the 3-minute
  reading unit is structural rather than hoped for.

## What this buys

- The reader, the review queue, the podcast outline and the grader all consume
  one shape, so a feature is one query instead of one parser.
- The renderer is model-agnostic — this is the BYO-inference argument.
- Figures are data, so they are searchable, diffable, and testable.
- `cite` everywhere makes source-grounding structural instead of a claim.
