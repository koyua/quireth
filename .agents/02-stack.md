# quireth — stack and architecture

Decisions with the rejection that justified each one. The rejections matter more
than the picks; they stop us re-litigating in a week.

## Base (inherited from the fork, keep)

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

### `pdf-inspector` (Firecrawl) — PDF text, layout and structure
Rust crate, MIT, 20k stars, 1.9M downloads. Node via napi-rs, plus **browser
WebAssembly bindings**, so the single-code-path rule survives. Runs locally —
this is a library, not their API; no document leaves the machine.

It replaces pdf.js for three reasons, and the third is the big one:

1. **Position-aware extraction with font info and X/Y**, plus multi-column
   reading order, RTL, and CID/ToUnicode handling — Indian textbook PDFs
   routinely use Identity-H fonts with broken encodings, and pdf.js gives you
   mojibake where this decodes the CMap.
2. **Scanned vs text classification in 10–50ms** with a confidence score and
   per-page OCR routing. That turns the OCR problem I had marked out of scope
   into a flag we can act on, and it means a scanned chapter degrades honestly
   instead of silently extracting nothing.
3. **Headings H1–H4 by font-size ratio, table detection from PDF drawing ops,
   lists, and page breaks.** That is the structural chunker. It was the hardest
   and least tractable part of ingest — the piece that makes a citation say
   "page 41, the definition of capital rationing" instead of "page 41" — and it
   arrives already implemented and battle-tested.

Caveat to verify before committing: **native and WASM builds are not feature
identical.** Selective OCR (PP-OCRv6 Small) is Rust/Node/Python only, and the
WASM target may not carry the full table heuristics. So the desktop build is the
real one, and the web build gets a reduced feature set — which reinforces
desktop-first.

*Rejected:* `pdfjs-dist` alone — no classification, no table detection from
drawing ops, and weak CID handling; it stays as the browser fallback if WASM
parity disappoints. Rejected pdfium via Rust (does none of the structural work).
`pdf-parse` (server-shaped, throws away layout).

### `@huggingface/transformers` (transformers.js) — embeddings
ONNX/WASM, so the desktop webview and the browser run identical code. Model
`Xenova/bge-small-en-v1.5`, 384-dim, ~33MB quantized, cached on first use.
Verified on npm at 4.3.2.
*Rejected:* hosted embeddings (breaks offline and the BYO pitch); `bge-m3` (2.2GB,
too heavy to bundle). Multilingual is a model swap, not an architecture change —
note that for Hindi/Gujarati material and revisit after v1.

### No vector database
Cosine over the course's chunks, computed in a Worker. A 400-page textbook is
~4,000 chunks × 384 dims ≈ 6MB of floats; even a full CA Final library (~50k
chunks) is tens of milliseconds. An ANN index buys nothing at this scale and
adds a dependency plus a corruption mode.
*Rejected:* `sqlite-vec`, LanceDB, hnswlib-wasm, Chroma.

### Hybrid retrieval: BM25 alongside the vectors
Dense-only retrieval is bad at exact identifiers, and this domain is made of
them — `Section 194C`, `AS 19`, `Ind AS 116`, `Rule 8D`, `Schedule III`. A
384-dim sentence embedding smears `Ind AS 116` and `Ind AS 16` into near
neighbours even though they are different standards about different things. That
is not a ranking annoyance; it is a wrong answer with a confident citation.

So: two indexes per course, both local.

- **Lexical** — `minisearch` 7.2 (BM25+, ~10KB, no dependencies, index
  serialises to JSON so it persists in IndexedDB next to the vectors).
- **Dense** — brute-force cosine over `bge-small` vectors as above.
- **Merge** — reciprocal rank fusion, `score = Σ 1/(60 + rank)`, 20 candidates
  from each, 8–10 into the prompt.

RRF rather than a weighted sum on purpose: BM25 scores and cosine scores are not
commensurable, and any weighted sum needs a normalisation that drifts per corpus
and silently re-tunes itself. RRF is rank-only and needs no tuning.

**Identifier pinning.** At ingest, extract the identifier vocabulary from every
chunk (`Section \d+[A-Z]{0,2}`, `Rule \d+[A-Z]?`, `Ind AS \d+`, `AS \d+`,
`IFRS \d+`, `Schedule [IVX]+`) and store it in a normalised side table. At query
time, extract the same patterns; any hit becomes an **exact filter that pins
those chunks above the fused results**. An explicitly named standard is a hard
constraint, not a soft signal, and it should not be left to a ranker to maybe
notice.

The tokenizer is where this lives or dies: preserve alphanumeric runs, never
strip digits, never stem an identifier, and treat `s.194C`, `Sec 194C` and
`194C` as one key.


### `idb` — the index store
IndexedDB via a thin wrapper, used on **both** platforms (the Tauri webview has
it). One code path for the vector store and the chunk table.

### No SQLite (v1) — but "files" means a store, not a folder
Rule: **artifacts are files wherever the platform has a filesystem, the index is
always disposable, and a course is always exportable as one bundle.**

The original wording ("files in the course directory") was desktop-shaped and
wrong for the other two targets. There is no user-visible filesystem on web, and
mobile gives a sandbox with no browsable directory. So the rule needs a backend
rather than a path:

| target | artifacts | index |
|---|---|---|
| **desktop (v1)** | **real directory, user-visible** | IndexedDB |
| mobile (later) | app sandbox directory | IndexedDB |
| web (later) | OPFS | IndexedDB |

One `CourseStore` interface (`read` / `write` / `list` / `delete` / `hash`) over a
virtual course root. **Desktop ships the real-directory backend only**, because
desktop is the only target in v1 — which is the simplest version of this problem,
not the hardest. OPFS becomes the web backend behind the same interface later.

The consequence worth stating honestly: on web, a course lives in a
browser-managed store the learner cannot open in Finder. So **export/import as a
single zip is not a nicety, it is the portability guarantee** on that target —
and it stays worth building for desktop too, so a course can leave the app.

*Rejected:* `tauri-plugin-sql` with migrations — a schema for a single-user local
app, to store data we can regenerate.

### Model access — three protocols, our own client

No bundled agent and no bundled runtime. The learner pastes a key for a provider
they already pay; quireth speaks that provider's wire format directly.

Three adapters sit behind one interface (`integrations/model/protocol.ts`):

- **OpenAI-compatible** — `/chat/completions` with streaming and native
  `tools`. Covers OpenAI and the gateways that copied it (OpenRouter, Groq,
  Cerebras, DeepSeek, Z.AI, Moonshot, Qwen, Mistral, xAI).
- **Anthropic** — `/v1/messages`, `tool_use` blocks, `input_json_delta`
  fragments, results as `tool_result` in the following user turn.
- **Gemini** — `streamGenerateContent?alt=sse`, `functionCall` /
  `functionResponse`, with the schema dialect's `additionalProperties` removed.

The provider catalog (`integrations/model/catalog.ts`) is one row per provider:
label, base URL, protocol, model ids, key page. Adding a provider on one of the
three formats is a row, not a code path. A provider with a fourth format is one
adapter and one new `Protocol` value.

Keys live in the OS keychain through the `keyring` crate. Where there is no
Secret Service — a headless Linux box — the Rust side falls back to a `0600`
JSON file in the app config dir, so the app works before a desktop session
exists. The key never enters a quireth account because there is no account.

The turn loop is bounded: at most eight tool rounds and 40k characters of tool
output, then one final tool-less request so the answer still lands. The four
tools (`list_documents`, `search_course`, `read_page`, `read_section`) are
read-only and every result names a docId and page, which is what makes the
citations traceable.

**Accepted gaps.** No plan sign-ins: Anthropic permits a Claude plan login only
inside Claude Code, and a ChatGPT plan is not an API key either; a subscriber
pastes a key. Model lists ship with the build and go stale between releases; a
retired id is rejected by the provider in its own words, which the screens
show. There is no Gemini live proof in the repo's gate — the adapter is pinned
by wire fixtures; the other two have been run against real endpoints.

*Rejected:* `pi` and every other coding-agent harness — a shell, a tool loop, a
skill system and a 170 MB Node-runtime dependency for three single-turn
structured jobs. Rejected the Vercel AI SDK — a second abstraction over three
formats that are each a few hundred lines. Rejected a provider per file —
protocols are the code paths, not brands. Rejected server-side proxying — it
would put the learner's documents through someone else's machine and a key in
someone else's database.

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

**Ingest** — file → `pdf-inspector` classify (text / scanned / mixed, with
confidence) → extract with font sizes, coordinates and tables → markdown with
H1–H4, lists and page breaks → chunk **on that structure** (a definition block, a
worked example, a table, a section) → embed + build the BM25 index + record
identifiers → index. Chunks carry their page, their kind, and their identifiers,
which is what a citation renders.

Scanned pages: flag per page and offer OCR on desktop. A chapter we cannot read
says so, rather than producing an empty lesson.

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

**Keep** — sessions 68.4k, harness **15.5k** (see below; both since deleted or
reduced), files 16.6k,
settings 15.1k, workspace 11.7k, terminal 5.1k, notifications 4.7k,
providers 3.9k, skills 3.5k, search 1.6k.

**Harness goes 58.8k → 15.5k, then to 0.** `core` (10,091) and `pi` (5,365)
survived the fork, then the own-client change replaced both. At fork time, drop all
ten others — `codex` 9,629, `opencode` 7,365, `claude` 7,326, `cursor` 3,986,
`devin` 3,853, `antigravity` 3,180, `grok` 3,175, `fx` 2,243, `hermes` 1,577,
`omp` 968. That is **43,302 lines of auth-and-protocol drift we stop owning**, and
the largest single win available after the native app.

**Rename** — `projects` → `courses` (7.2k), strip git and mascot assumptions.

**Delete** — `monos` 16.8k, `inbox` 20.4k, `source-control` 14.6k,
`orchestration` 7k, `connections` 5.8k, `quick-composer` 5.8k, `automations` 4.1k,
`mobile` 4.1k, `agent-app` 3.4k, `notes` 3k, `artifacts` 0.7k.

**New** — `agent` (~700), `index` (ingest + chunk + embed + search), `lesson`
(renderer + figures + checks), `grade`, `review`.

## Open questions

1. ~~**Provider list at launch.**~~ Resolved as pi only, bundled, then reversed:
   three wire protocols behind our own client, keys in the OS keychain.
2. ~~**Web build at launch, or desktop-first?**~~ **Resolved: desktop only.**
   Web and mobile are later backends behind the same `CourseStore` interface.
   This also makes the v1 ingest and key-storage problems strictly simpler.
3. **Default grading strictness.** The agent ships strict; a friendlier marker
   flatters the learner and hurts them in the exam. *Proposed: strict.*
4. ~~**Keep the `claude` harness as the single exception?**~~ Resolved: no
   harness at all. A Claude Pro/Max subscriber uses an Anthropic API key.
