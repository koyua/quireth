# <img src="public/quireth.png" width="72" alt="quireth"> quireth

[![CI](https://github.com/koyua/quireth/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/koyua/quireth/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Status: 0.1.0 preview](https://img.shields.io/badge/status-0.1.0%20preview-black.svg)](#status)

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
- No bundled model and no inference bill on us. You paste an API key from a
  provider you already pay: OpenAI, Anthropic, Google, or a gateway that
  fronts them. The key goes into your OS keychain, not into a quireth account.
- No Claude Pro/Max subscription. Anthropic permits plan sign-in only inside
  Claude Code; use an Anthropic API key. The same goes for ChatGPT plans.
- No image models. A lesson is text, formulas and vector figures.

## How it is put together

| | |
|---|---|
| Shell | Tauri 2 · Vite 7 · React 19 · TypeScript 5.8 |
| Design | Tailwind v4 `@theme` tokens, glass and background effects inherited from the shell it was forked from |
| Model | three wire protocols — OpenAI Chat Completions, Anthropic Messages, Gemini — behind one adapter interface; keys in the OS keychain |
| Agent | a bounded tool loop over four read-only course tools: list, search, read page, read section |
| Parsing | `parse_pdf` (Rust, `pdf-inspector`) in the packaged app; `pdfjs-dist` for the browser dev build |
| Retrieval | BM25 + identifier pinning, merged by reciprocal rank fusion. No vectors. |
| Lesson | `zod` schema → validated document model → renderer with KaTeX |
| Practice | examiner-strict rubric marking · `ts-fsrs` scheduling |
| Storage | IndexedDB for courses, derived text, lessons and practice state. PDFs are never moved or copied. |

## Running it

```bash
npm install
npx tauri dev
```

Then open **Model** in the sidebar, pick a provider, paste a key, and choose a
model. The key is checked against the provider's model list and stored by the
OS; the choice is the only thing quireth remembers for itself.

Building the desktop binary needs the platform webview toolchain — on Debian or
Ubuntu that is `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `librsvg2-dev`,
`libayatana-appindicator3-dev` and `patchelf`.

0.1.0 releases carry the Linux deb/AppImage and an unsigned Windows installer.
macOS builds from source; there is no notarized bundle yet.

```bash
npx tsc --noEmit     # types
npx vitest run       # tests
npx vite build       # frontend bundle
```

## Status

The whole path is built and tested — ingest, chunking, retrieval, the lesson
model and renderer, fourteen figures, the provider-agnostic turn loop with
course tools, grading, scheduling, and lessons that survive a restart. The
OpenAI-compatible and Anthropic adapters have been proved against live
endpoints; the Gemini adapter is proved against its wire fixtures. This is a
tool, not a product launch: it ships as a binary you run, with no domain and
no account system behind it.

`.agents/01-lesson-schema.md` is the document model. `.agents/02-stack.md` is
the stack and the rejected alternatives. `.agents/03-prune-list.md` records
what came out of the fork and why. `.agents/04-decisions-log.md` records the
decisions that reversed, and what each reversal cost.

Source and releases: [github.com/koyua/quireth](https://github.com/koyua/quireth).
MIT licensed; the notices for bundled work are in [NOTICE](NOTICE).
