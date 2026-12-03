# quireth — handoff

Written at `9401062`, 2026-12-03. Repo: `Kuureki/quireth` (private), branch **`master`**.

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
| `npx vitest run` | **886 passing**, 80 files; 3 live tests skipped without credentials |
| `npx vite build` | green |
| `cargo fmt --check` / `cargo clippy -- -D warnings` / `cargo test` | green, **375 Rust tests** |
| `npx tauri build --bundles deb,appimage` | green |
| Linux artifacts | `quireth_0.1.0_amd64.deb` (15 MB), `quireth_0.1.0_amd64.AppImage` (86 MB) |
| Live proof | OpenAI-compatible text **and a real tool round trip**, plus Anthropic Messages text + usage, against real endpoints |

Version is **0.1.0** in `package.json`, `package-lock.json`, `tauri.conf.json` and the Cargo
workspace. `npm run set-version` half-fails on the lockfile — set all four by hand.

**Target directory is the repo root**, not `src-tauri/` — `Cargo.toml` is a workspace. All
bundle paths are `target/release/bundle/...`.

Two commits did the harness replacement: `c19bae6` (the new client and wiring) and
`5cf9830` (deleting pi and the agent tree).

---

## Architecture

```
src/integrations/model/       The model layer, all of it
  protocol.ts                 messages / tool calls / stream events / stop reasons
  sse.ts                      incremental SSE parser (chunk- and UTF-8-boundary safe)
  http.ts                     POST + the provider's own error words
  openai.ts anthropic.ts gemini.ts
  loop.ts                     8 tool turns · 40k chars · final tool-less answer
  runTurn.ts                  the one function the app calls
  catalog.ts                  one row per provider
  keys.ts                     keychain commands + an in-memory dev fallback
  verify.ts                   does this key work? (the provider's model list)
  tools.ts                    the four read-only course tools
src/app/quireth/              Shell (Study|Practice), wiring.ts (the one model boundary)
src/features/
  courses/model               store (idb), extract (pdfjs dev / parse_pdf shipping), pipeline
  courses/ui                  21 components, built on shared/ui primitives
  lesson/model                schema (zod), figure (14 renderer kinds), check, parse, prompt,
                              library + store (memory + IndexedDB), question extraction
  lesson/ui                   block renderers, figures, KaTeX
  practice/model              types, rubric, fsrs, citation, store, fromLesson
  practice/ui                 PracticeWorkspace, AnswerSheet, MarkedResult, ReviewQueue
  settings/model|ui           provider catalog view, ModelSetup, ConnectionStatus, useModelConnection
  agent/model                 composeTurn, persona, store
  index/model                 rank (RRF), MiniSearch
src-tauri/src/               pdf_parse.rs, model_keys.rs, process.rs, fs.rs, session_store.rs
```

**Data flow:** PDF → `parse_pdf` (Rust, pdf-inspector ~3.1 s per 15 pages) → outline →
chunks → MiniSearch index → `retrieveFor` → `contextFor` (hard char budget) → prompt →
model adapter → `runAgentTurn` (tools when a course is open) → `parseLesson` (zod) →
lesson blocks → IndexedDB → `questionsFromLesson` → practice.

---

## Decisions that were made and why

Fuller reasoning in `docs/04-decisions-log.md`.

- **Three wire protocols beat one harness.** OpenAI-compatible, Anthropic Messages and
  Gemini are each a few hundred lines; pi was 20k lines, a Node runtime and an install step.
- **`protocol.ts` is the whole contract.** An adapter that speaks a fourth format is one
  file and one `Protocol` value; nothing above `createAdapter` knows which one answered.
- **The renderer's 14 figure kinds won** over the schema's invented 13 — five were undrawable.
- **`z.union`, not `z.discriminatedUnion`** — the mapped `Data[kind]` type defeats narrowing.
- **`pdf-inspector` is the shipping parser.** The pdfjs path stays for the browser dev build.
- **Module stores, not React state**, where async code reads them at call time.
- **Both shell surfaces stay mounted, one hidden** — swapping throws away the open document.
- **Model actions gated on `modelConfigured()`**, now meaning a provider + model are chosen
  *and* a key is stored. A missing key refuses before a request is made.
- **The tool loop is bounded**, then asks once more without tools: the cap shortens the
  reading, never the answer.
- **Keys are per provider, in the OS keychain.** No account, no sync, no server. A `0600`
  file in the app config dir is the fallback where Linux has no Secret Service.
- **Lessons persist in IndexedDB**, re-parsed on load; a row an older build wrote is dropped
  rather than rendered half-understood.

---

## What is next, in order

1. **Prove the Gemini adapter against a real endpoint.** It is the only one of the three
   still pinned by fixtures alone; the live test has slots for it, and the protocol was
   written from the documented wire shape.
2. **Verify the packaged window on a real desktop.** The new build's CSP allows `https:` for
   model calls. Under Xvfb the window is now titled `quireth`, but it stays 10×10 and unmapped
   and no `WebKitWebProcess` spawns; this container is not a desktop and cannot answer it.
3. **Expose cancellation.** `runTurn` returns a handle with `cancel()` and a `done` promise;
   the chat screen still has no stop button and the lesson screen no retry.
4. **Regenerate a lesson.** `library.clearLesson` exists; no screen offers it. The prompt and
   schema are stable enough to regenerate one section at a time.
5. **Delete what is still registered but never shown** — `linear.rs`, `devin_usage.rs`,
   `rate_limits.rs`, `notes.rs`, `artifacts.rs`, `reminders.rs`, `mono.rs` /
   `mono_transcript.rs`, `session_store.rs`, `quick_composer`, `control`, `worktrees`
   and most of `fs.rs`'s git and GitHub commands. The quireth screen calls seven
   commands: `parse_pdf`, the four `model_key_*`, and two window-glass setters.
6. **Lesson history, not just the latest.** One row per course means regenerating replaces
   the last lesson silently.

---

## Known gaps, stated honestly

- **Gemini has not carried a live token.** Its adapter is proved by wire fixtures; the other
  two are proved live.
- **The packaged window does not map under Xvfb.** Retested on this build with `openbox`, a
  session bus and `XDG_RUNTIME_DIR`: `WM_NAME` and `WM_CLASS` are now both `quireth`, but the
  window is created at 10×10, never maps, and no `WebKitWebProcess` starts. The process stays
  alive. Treat packaged-UI-as-rendered as unverified until it runs on a real desktop.
- **The keychain fallback is a plaintext `0600` file** in the app config dir, used only when
  the OS Secret Service is absent (headless Linux). It is not encrypted; the keychain is the
  intended home.
- **Model lists travel with the build.** A retired id is rejected by the provider in its own
  words; the catalog is not fetched.
- **No Claude/ChatGPT plan sign-in.** Anthropic allows a Claude plan only inside Claude Code;
  a ChatGPT plan is not an API key. A subscriber brings a key.
- **Dead Rust that compiles**: `linear.rs` (0.9k), `devin_usage.rs` (0.4k),
  `rate_limits.rs` (0.9k), `notes.rs` (1.1k), `artifacts.rs` (0.5k), `reminders.rs`
  (0.6k), `mono.rs`/`mono_transcript.rs` (1.2k), `session_store.rs` (3.8k),
  `quick_composer` (1.4k), `control` (0.8k), `worktrees` (1.2k), and most of `fs.rs`
  (9.7k). `process.rs` is the surviving slice of the old harness: PATH, provider account
  dirs, the Claude MCP commands, and a `HarnessHost` marker with no children.
- **The fork's settings entries** (`features/settings/model/settings.ts`, `mcp.ts`) still exist
  and are not mounted by the quireth shell. They compile; they describe screens that are gone.
- **`docs/03-prune-list.md` is historical.** It describes the MonoCode fork, not the current
  tree. `docs/02-stack.md` has been updated for the model layer.

---

## Traps worth knowing before editing

- **`npx` resolves `node` to Bun in this container.** `/root/.bun/bin/node` is a symlink to
  `bun`, and it precedes nvm on PATH. Vitest under Bun fails with `z is undefined` in every
  zod suite and `window is not defined` in the courses/harness tests. Prefix every command:
  `PATH=/root/.nvm/versions/node/v24.12.0/bin:$PATH`. This is the difference between a green
  suite and 67 phantom failures.
- `.env` is protected from `patch`/`write_file`.
- `write_file` refuses files not read in full this session — read first, or it blocks.
- Never chain `rm` with other commands in one terminal call; the guard blocks for approval.
- `EXIT=$?` after a pipe reports the *pipe's* status, not the app's — capture to a file.
- `vite preview` + Chrome must both be killed afterwards, including Xvfb, or they linger.
- `vision_analyze` times out on this box consistently. Use `tesseract` for screenshots.
- The release build is ~4 minutes; the AppImage adds ~1 minute of compression after the
  binary is already written.

---

## Verification recipes

```bash
export PATH=/root/.nvm/versions/node/v24.12.0/bin:$PATH

# full web gate
npx tsc --noEmit && npx vitest run && npx vite build

# Rust gate
cargo fmt --check && cargo clippy --workspace --all-targets -- -D warnings && cargo test --workspace

# Linux bundles
npx tauri build --bundles deb,appimage
ls -lh target/release/bundle/deb/*.deb target/release/bundle/appimage/*.AppImage

# live proof — skipped by default; set all six for the full run
QUIRETH_LIVE_KEY=... \
QUIRETH_LIVE_BASE_URL=https://... \
QUIRETH_LIVE_MODEL=... \
QUIRETH_LIVE_ANTHROPIC_KEY=... \
QUIRETH_LIVE_ANTHROPIC_BASE_URL=https://... \
QUIRETH_LIVE_ANTHROPIC_MODEL=... \
npx vitest run src/integrations/model/live.test.ts

# does the packaged binary start, and what does it paint
xvfb-run -a --server-args="-screen 0 1400x900x24" ./target/release/quireth &
sleep 20
import -window root /tmp/shot.png
tesseract /tmp/shot.png stdout
xwininfo -root -tree | grep -i quireth
```
