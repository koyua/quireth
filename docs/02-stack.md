# quireth — stack and architecture

Decisions with the rejection that justified each one. The rejections matter more
than the picks; they stop us re-litigating in a week.

## Base (inherited from MonoCode, keep)

| | |
|---|---|
| Shell | Tauri 2 + Vite 7 + React 19 + TypeScript 5.8 |
| Styling | Tailwind v4 `@theme` tokens (hue/saturation/lightness vars) |
| State | React context + module stores (no redux/zustand in tree; do not add one) |
| Test | vitest + playwright, both already wired |
| Icons | `@hugeicons/react` + generated SVGs |

The appearance engine (`features/settings/model/appearance.ts`, 1,194 lines, ~90
exports) and the background effects worker are inherited untouched. They are the
reason this repo was forked.

## New libraries

### `pdfjs-dist` — PDF text and layout
Gives per-item text with font size, position and transform, which is what makes
structural chunking possible instead of blind token windows.
*Rejected:* pdfium via Rust (forks the code path, loses the web build);
`pdf-parse` (server-shaped, throws away layout).
Scanned PDFs need OCR and are out of scope for v1 — detect a low-text page and
surface it as "this page is an image" rather than silently producing nothing.

### `@huggingface/transformers` (transformers.js) — embeddings
ONNX/WASM, so the desktop webview and the browser run identical code. Model
`Xenova/bge-small-en-v1.5`, 384-dim, ~33MB quantized, cached on first use.
Verified on npm at 4.3.2.
*Rejected:* hosted embeddings (breaks offline and the BYO pitch); `bge-m3` (2.2GB,
too heavy to bundle). Multilingual is a model swap, not an architecture change —
note that for Hindi/Gujarati material and revisit after v1.

### No vector database
Cosine over the course's chunks, computed in a Worker. A 400-page textbook is
~4,000 chunks × 384 dims ≈ 6MB of floats; a full scan is single-digit
milliseconds. An ANN index buys nothing at this scale and adds a dependency plus
a corruption mode.
*Rejected:* `sqlite-vec`, LanceDB, hnswlib-wasm, Chroma.

### `idb` — the index store
IndexedDB via a thin wrapper, used on **both** platforms (the Tauri webview has
it). One code path for the vector store and the chunk table.

### No SQLite (v1)
Rule: **artifacts are files, derived data is disposable.**
Sources and generated lessons live as real files in the course directory on disk.
The index lives in IndexedDB and can be deleted and rebuilt from those files at
any time. Nothing precious exists only in a database.
*Rejected:* `tauri-plugin-sql` with migrations — a schema for a single-user local
app, to store data we can regenerate.

### `ai` (Vercel AI SDK) — the direct provider path
One interface over OpenAI, Anthropic, Google, Groq and OpenAI-compatible local
servers; streaming, tool calls and structured output included. This is the
default inference path and the reason BYO keys work at all. Verified on npm at
7.0.186; provider packages `@ai-sdk/openai` / `anthropic` / `google` at 4.x.

**OpenRouter has no first-party package.** It is reached through
`@ai-sdk/openai-compatible` (base URL `https://openrouter.ai/api/v1`), which is
the supported route and gives one key access to nearly every model. That makes
OpenRouter the cheapest way to cover "BYO anything" at launch.

*Rejected:* hand-rolled fetch per provider — eleven SDKs' worth of auth and
response drift for no benefit.

### `zod` — the lesson contract
Runs as the runtime validator **and** generates the JSON Schema handed to the
model, so there is exactly one definition of the lesson shape.
*Rejected:* `ajv` — JSON Schema only, no TypeScript inference, so the types and
the schema drift.

### `katex` — math
Render to an HTML string with `renderToString`; no React wrapper needed.
*Rejected:* MathJax — larger, slower, awkward to size inline next to 12px body text.

### `ts-fsrs` — review scheduling
FSRS rather than SM-2: better retention per review, and it is a small,
well-tested library. The review queue is core, not a nice-to-have.
*Rejected:* hand-rolled SM-2 (we would get the intervals wrong and never know).

### Figures: hand-rolled SVG, one component per primitive
Fourteen small components, all fed typed data, all reading the theme tokens.
*Rejected:* mermaid — its grammar would become a second language between the
model and the renderer, and it cannot honour our tokens or accessibility rules.
Rejected recharts (heavy, fights custom styling) and visx (a toolkit that costs
more code than writing fourteen primitives).

**Consequence:** `@streamdown/mermaid` is removed for lessons. `streamdown` itself
stays — it is the right thing for streaming the agent's chat transcript.

### `tauri-plugin-keyring` — API key at rest
Desktop keys go to the OS keychain. The web build keeps them in memory for the
session only and never persists them; a BYO key in `localStorage` is a key leak
waiting to happen.

### Not added
`framer-motion` / `motion` (CSS transitions plus the existing `RevealHeight` and
`Shimmer` are enough), any state library, LangChain/LlamaIndex (they obscure the
retrieval we need to control), any component kit (the UI kit is already here).

## Domain model

```
Agent (singleton)        one per install: name, avatar, persona, pedagogy, model
  └ learner memory       atomic facts, grows, per install

Course                   the unit on the rail
  ├ root                 a real directory on disk
  ├ sources[]            the learner's own material
  ├ lessons[]            the rendered document model
  └ progress[]           per-check history, feeds FSRS

Source                   doc, kind, page count, content hash
Session                  a conversation, belongs to a course (cwd = course root)

Index (disposable)       chunks + vectors per course, IndexedDB
```

`Course` absorbs the old `projects` feature — renamed, not rewritten, because
`Session.cwd` is the session container and cannot be removed. `cwd` stays as a
runtime detail; `Course.id` becomes the identity.

## Pipelines

**Ingest** — file → pdf.js items → structural chunker (headings by font size,
definitions by indent, worked examples by marker) → embed → index. Structural
chunks are what let a citation say "page 41, the definition of capital rationing"
rather than "page 41".

**Plan** — the agent proposes an outline from the index *before* writing prose, and
the learner can edit the plan. Generating straight to lessons is how you get a
course nobody wanted.

**Generate** — per lesson: schema-constrained emission → zod validation → one
repair retry with the validator errors → downgrade map → prose-only with a
`degraded` flag. See `01-lesson-schema.md`.

**Grade** — blank-page answer against the rubric, per-point, returning
`{id, awarded, note}[]`. The total is derived, never scored directly, so feedback
always names a specific lost mark.

**Review** — FSRS over check results, per course and globally.

## Feature map

**Keep** — sessions 68.4k, harness 58.8k, files 16.6k, settings 15.1k,
workspace 11.7k, terminal 5.1k, notifications 4.7k, providers 3.9k, skills 3.5k,
search 1.6k.

**Rename** — `projects` → `courses` (7.2k), strip git and mascot assumptions.

**Delete** — `monos` 16.8k, `inbox` 20.4k, `source-control` 14.6k,
`orchestration` 7k, `connections` 5.8k, `quick-composer` 5.8k, `automations` 4.1k,
`mobile` 4.1k, `agent-app` 3.4k, `notes` 3k, `artifacts` 0.7k.

**New** — `agent` (~700), `index` (ingest + chunk + embed + search), `lesson`
(renderer + figures + checks), `grade`, `review`.

## Open questions

1. **Provider list at launch.** Proposed: OpenRouter (covers most BYO keys in one
   place), OpenAI, Anthropic, Google, plus Ollama/LM Studio for local. More is
   cheap with the AI SDK; fewer is better tested.
2. **Web build at launch, or desktop-first?** Desktop-first halves the surface
   (no keychain problem, no IndexedDB quota surprises) and the web build is a
   later port.
3. **Default grading strictness.** The agent ships strict; a friendlier marker
   flatters the learner and hurts them in the exam.
