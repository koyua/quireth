# quireth

A desktop study tool for Indian professional exams — CA, CS, CMA, CFA.

You bring the material and your own model access. quireth turns a chapter of
*your* textbook into a lesson, and marks your written answers the way an
examiner would.

## What it does

**Teaches from your pages, not from the internet.** Drop a PDF in. quireth
extracts the text with its position and font size, works out the outline, and
chunks the chapter along its own structure. Every factual block in a generated
lesson carries a page citation back into your book, so you can check it.

**Renders a lesson, not a chat log.** Lessons are typed documents — prose,
tables, formulas, glossed terms, and fourteen kinds of figure, from waterfalls
to T-accounts. They are searchable, diffable and testable without a browser.

**Marks you strictly.** A blank-page answer is graded point by point against a
marking scheme. A point is awarded only when you actually made it. The marker is
told to be strict, because a friendly marker costs you marks in the exam.

**Schedules the revision.** Graded attempts feed an FSRS queue, so what you got
wrong comes back sooner.

## What it does not do

- No account, no sync, no telemetry. Your PDFs stay where they are on disk.
- No bundled model. You connect a plan you already pay for — ChatGPT, GitHub
  Copilot, SuperGrok, Meta Muse, Kimi, Z.AI, Qwen or Xiaomi — or an API key.
- No Claude Pro/Max subscription: Anthropic only permits plan sign-in inside
  Claude Code. Use an Anthropic API key instead.

## How it is put together

| | |
|---|---|
| Shell | Tauri 2 · Vite 7 · React 19 · TypeScript 5.8 |
| Design | Tailwind v4 `@theme` tokens, glass and background effects inherited from MonoCode |
| Model | `pi`, one bundled harness, one provider surface |
| Parsing | `pdfjs-dist` in the webview → positioned text with font size |
| Retrieval | BM25 + identifier pinning, merged by reciprocal rank fusion. No vectors. |
| Lesson | `zod` schema → validated document model → renderer with KaTeX |
| Practice | examiner-strict rubric marking · `ts-fsrs` scheduling |
| Storage | IndexedDB for metadata and derived text. PDFs are never moved or copied. |

## Running it

```bash
npm install
npm run tauri:dev
```

Building the desktop binary needs the platform webview toolchain — on Debian or
Ubuntu that is `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `librsvg2-dev`,
`libayatana-appindicator3-dev` and `patchelf`.

```bash
npx tsc --noEmit     # types
npx vitest run       # tests
npx vite build       # frontend bundle
```

## Status

The foundation is built and tested — ingest, chunking, retrieval, the lesson
model and renderer, fourteen figures, grading and scheduling. The screens, the
agent's turn loop and packaging are being wired now. This is a tool, not a
product launch: it ships as a binary you run, with no domain and no account
system behind it.

`docs/01-lesson-schema.md` is the document model. `docs/02-stack.md` is the
stack and the rejected alternatives. `docs/03-prune-list.md` records what came
out of the MonoCode fork and why. `docs/04-decisions-log.md` records the
decisions that reversed, and what each reversal cost.
