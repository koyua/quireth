# quireth — handoff

Written at `951ea75`, 2026-12-02. Repo: `Kuureki/quireth` (private), branch **`master`**.

---

## What quireth is

A desktop study tool for Indian professional exams (CA / CS / CMA / CFA). It reads the
learner's own PDFs and turns them into short lessons with inline glossed terms, data-filled
figures, KaTeX, page citations, and graded blank-page practice. BYO content, BYO inference.
Distributed as a tool: no domain, no brand system, desktop only.

MonoCode was forked for its shell (theme engine, glass, background effects) and pruned hard.
MonoCode's agent IDE is gone; its design tokens and 19 `shared/ui` primitives survive.

---

## Current state

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **0 errors** (strict, noUnusedLocals/Parameters) |
| `npx vitest run` | **960 passing**, 83 files |
| `npx vite build` | green |
| `npx tauri build --bundles deb,appimage` | green, ~3m30s incremental |
| Linux artifacts | `quireth_0.1.0_amd64.deb` (16 MB), `quireth_0.1.0_amd64.AppImage` (87 MB) |
| Windows CI (`release.yml`) | **proven green**, artifact `quireth_0.1.0_x64-setup.exe` (9.4 MB) |

Version is **0.1.0** in `package.json`, `package-lock.json`, `tauri.conf.json` and the Cargo
workspace. `npm run set-version` half-fails on the lockfile — set all four by hand.

**Target directory is the repo root**, not `src-tauri/` — `Cargo.toml` is a workspace. All
bundle paths are `target/release/bundle/...`.

---

## Architecture

```
src/app/quireth/          Shell (Study|Practice), wiring.ts (the one model boundary)
src/features/
  courses/model           store (idb), extract (pdfjs dev / parse_pdf shipping), pipeline
                          (ingest → outline → chunks → index → retrieveFor), context, active
  courses/ui              21 components, built on shared/ui primitives
  lesson/model            schema (zod), figure (14 renderer kinds), check, parse, prompt, library
  lesson/ui               block renderers, figures, KaTeX
  practice/model          types, rubric (rubricPrompt/parseGrade), fsrs, citation, store, fromLesson
  practice/ui             PracticeWorkspace, AnswerSheet, MarkedResult, ReviewQueue, usePractice
  settings/model|ui       provider catalog, ModelSetup, ConnectionStatus, useModelConnection
  agent/model             composeTurn, persona, store
  index/model             rank (RRF), MiniSearch
src/integrations/model/   tools.ts  ← new harness being built here
src/integrations/harness/ Legacy pi integration — TO BE DELETED
src-tauri/src/            pdf_parse.rs, harness.rs (4.3k), fs.rs (9.7k), session_store.rs (3.8k)
```

**Data flow:** PDF → `parse_pdf` (Rust, pdf-inspector ~3.1 s per 15 pages) → outline →
chunks → MiniSearch index → `retrieveFor` → `contextFor` (hard char budget) → prompt →
model → `parseLesson` (zod) → lesson blocks → `questionsFromLesson` → practice.

---

## Decisions that were made and why

Fuller reasoning in `docs/04-decisions-log.md`.

- **The renderer's 14 figure kinds won** over the schema's invented 13 — five were undrawable.
  `FIGURE_KINDS` re-exports the renderer's list; the prompt is generated from it, so an
  unrenderable figure cannot be emitted.
- **`z.union`, not `z.discriminatedUnion`** — the mapped `Data[kind]` type defeats narrowing.
- **`pdf-inspector` is the shipping parser.** The pdfjs path stays for the browser dev build.
- **Module stores, not React state**, where async code reads them at call time
  (`courses/model/active.ts`, `lesson/model/library.ts`) — a closure pins the first value.
- **Both shell surfaces stay mounted, one hidden** — swapping throws away the open document.
- **Model actions gated on `modelConfigured()`**, so the UI renders its disabled state
  instead of failing on submit.
- **pi is being replaced by an own harness.** pi is a coding agent: tool loop, shell, skills,
  MCP, 170 MB + a Node runtime — for three single-turn structured jobs. Decision: three wire
  protocols (OpenAI-compatible, Anthropic, Gemini), keys in the OS keychain, and delete the
  harness tree (~20k lines) once the new path is proven.

---

## What is next, in order

1. **`src/integrations/model/protocol.ts`** — shared message / tool-call / stream types.
2. **OpenAI-compatible adapter** (`/chat/completions`) with streaming and native `tools`.
3. **Anthropic Messages** and **Gemini `generateContent`** adapters, same interface.
4. **The loop** — max 8 tool turns, cumulative character budget, clean stop at the cap,
   every tool result carrying `docId` + `page` so citations stay traceable.
5. **Repoint `runTurn`** at the adapters. Prompts (`composeTurn`, `lessonPrompt`,
   `rubricPrompt`) do not move — only what sits underneath.
6. **Provider catalog + keychain.** `{label, baseUrl, protocol, defaultModel}` per row;
   add a provider = one config line. Keys via the `keyring` crate already in Cargo.
7. **Prove it against a real endpoint**, then **delete** `src/integrations/harness/`,
   `harness.rs`, availability probing — as its own commit, after, not before.
8. **Lesson persistence** — lessons are in memory; practice dies on restart. IndexedDB,
   matching `practice/model/store.ts`.

---

## Known gaps, stated honestly

- **`pi` is a user-installed dependency.** `resolve_pi()` searches `~/.local/bin`,
  `~/.npm-global/bin`, `/usr/local/bin`, `/snap/bin`, then login PATH — never the bundle.
  The real package is **`@earendil-works/pi-coding-agent`** (npm `pi-coding-agent` is a
  `0.0.1` placeholder). 1.7.0 is installed here at `/usr/local/bin/pi`. It is JS
  (`dist/bundle/cli.js`, `#!/usr/bin/env node`), so bundling it silently would need a Node
  runtime too — one reason the own harness is the better path.
- **`pi` auth is per-user** (`~/.pi/agent/auth.json`); nothing in the app can do it for them.
- **The packaged window did not paint under Xvfb** in the latest capture — the process stays
  alive and the window is created (1280×800, `WM_CLASS=quireth`), but the frame is blank. The
  same bundle renders correctly in a browser. Treat packaged-UI-as-rendered as **unverified**.
- **`WM_NAME` is still `MonoCode`** while `WM_CLASS` is `quireth` — some `set_title` call in
  Rust outside `tauri.conf.json` (which correctly says `quireth`). Cosmetic, unfound.
- **Dead Rust that compiles**: `azure_devops.rs` (2.4k), `jira.rs` (1.2k), `gitlab.rs` (1.4k),
  `skills.rs` (1.2k), `automations.rs` (1.3k), `checkpoint.rs` (2.2k), `mcp.rs` (1.2k),
  plus `fs.rs` git-author code that still writes `MonoCode` as the committer name.
- **Untested assumptions**: the outline detector has only been run on an arxiv paper, never a
  real CA study text; `runTurn` has never carried a token against a live provider.

---

## Traps worth knowing before editing

- `.env` is protected from `patch`/`write_file`.
- `write_file` refuses files not read in full this session — read first, or it blocks.
- Never chain `rm` with other commands in one terminal call; the guard blocks for approval.
- `EXIT=$?` after a pipe reports the *pipe's* status, not the app's — it will lie about
  a crash. Capture to a file and read it.
- `vite preview` + Chrome must both be killed afterwards, including Xvfb, or they linger.
- `vision_analyze` times out on this box consistently. Use `tesseract` for reading screenshots.

---

## Verification recipes

```bash
# full gate
npx tsc --noEmit && npx vitest run && npx vite build

# Linux bundles
npx tauri build --bundles deb,appimage
ls -lh target/release/bundle/deb/*.deb target/release/bundle/appimage/*.AppImage

# does the packaged binary start, and what does it paint
xvfb-run -a --server-args="-screen 0 1400x900x24" ./target/release/quireth &
sleep 20 && import -window root /tmp/shot.png && tesseract /tmp/shot.png stdout

# Windows release (already green once)
gh workflow run release.yml --ref master
```
