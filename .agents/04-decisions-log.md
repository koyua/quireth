# Decision log

Decisions that reversed an earlier one, and why. `.agents/02-stack.md` states the
current position; this file records what moved and what it cost.

## PDF extraction: pdf-inspector → pdfjs-dist

**Was:** `pdf-inspector` (Firecrawl), the Rust crate, called from a Tauri command.

**Now:** `pdfjs-dist`, in the webview.

**Why:** the machine this was built on has `rustc` but no `webkit2gtk-4.1`, so
no Tauri command could be compiled, let alone run. Shipping Rust in the one
code path that must work, unverified, was worse than a weaker parser that could
be tested. pdfjs returns positioned text with a font size per item, which is
what the outline detector needs; it does not do table detection or tagged-PDF
heading levels.

**Cost:** tables are detected geometrically from row alignment rather than from
drawing operations, so a table with merged cells will chunk badly. Heading
levels come from font-size ratio and bold rather than the structure tree.

**Reversal path:** the extraction boundary is one module
(`features/courses/model/extract.ts`) returning `PageText[]`. A Rust command
returning the same shape replaces it without touching chunking, retrieval or the
lesson schema.

**Reversed back.** The constraint was not real: `libwebkit2gtk-4.1-dev` installs
in a minute, and the Rust side then compiles. `src-tauri/src/pdf_parse.rs` now
exposes a `parse_pdf` command over `pdf-inspector`, and
`extractPdfFile` in `extract.ts` is the shipping path. `extractPdf` (pdfjs)
stays only for the browser dev build, which has no Tauri runtime. The lesson
here is about the estimate, not the parser: "cannot be verified here" should
have been "cannot be verified until the toolchain is installed".

## Retrieval: hybrid with embeddings → lexical only

**Was:** brute-force cosine over `bge-small` vectors, merged with BM25 by RRF.

**Now:** BM25 plus identifier pinning, merged by RRF k=60. No vectors.

**Why:** an embedding runtime means an ONNX/WASM dependency, a model download,
and a second index to keep in step with the first — for a corpus that is one
learner's textbooks, where the queries that matter are named provisions
("Section 194C", "Ind AS 116") that lexical exact-match handles better than
vectors do. Removing the vectors removes the largest piece of infrastructure in
the ingest path for a measurable recall loss that was never quantified.

**Cost:** paraphrased questions retrieve worse. "How is TDS on contractor
payments computed" may miss a section that only says "194C".

**Reversal path:** `rank()` already merges two ranked lists. Embeddings become a
third list merged by the same RRF, and the identifier pinning stays.

## Provider: OpenCode → pi → pi only

**Was:** OpenCode as the single bundled provider, then pi with `claude` kept for
Claude Pro/Max subscribers.

**Now:** pi only.

**Why:** pi covers more plans (ChatGPT, Copilot, SuperGrok, Meta Muse, Kimi,
Z.AI, Qwen, Xiaomi) in fewer lines than OpenCode. Anthropic permits a Claude
plan sign-in only inside Claude Code, so no CLI-shaped harness can serve a
Claude subscription — the second harness bought one plan at the cost of a whole
provider's worth of auth drift. the maintainer's call: do not carry it.

**Cost:** a Claude subscriber cannot use quireth on their plan. They bring an
Anthropic API key or a different plan.

## Sessions: partially kept, not deleted wholesale

**Was:** `sessions` (68k lines) listed as a survivor for its session engine.

**Now:** `ui/`, `hooks/` and `data/` deleted; `model/` kept down to the ten
modules `pi` actually imports.

**Why:** its UI is an agent IDE — panes, transcripts, tool-call cards — and
quireth renders lessons, not diffs. Its `model/` is the harness's shared
vocabulary (`HarnessId`, `Block`, `ToolPreview`, model catalog), which pi speaks.

**Cost:** quireth has no transcript persistence yet; that is now its own work
rather than inherited work.

## Harness: pi → own three-protocol client

**Was:** `pi` as the only way to a model — a coding agent with a tool loop, a
shell, skills, MCP and a Node runtime, invoked as a child process for three
single-turn structured jobs.

**Now:** a protocol layer with three adapters (OpenAI-compatible
`/chat/completions`, Anthropic `/v1/messages`, Gemini
`streamGenerateContent`), a bounded tool loop of eight turns and 40k characters
of tool output, a provider catalog of one line per provider, and keys in the OS
keychain.

**Why:** quireth asked a coding agent to do a tutor's job. Everything pi brought
that a lesson did not need — shell, file writes, git, MCP, a 170 MB bundle and a
Node runtime — was paid for on every machine and carried as an install step the
learner had to get right before quireth could start. Three wire formats are less
code than one harness, and they put the key where the learner expects it: in the
OS keychain, not in `~/.pi/agent/auth.json`.

**Cost:** pi's provider sign-ins are gone. A ChatGPT Plus subscriber now needs
an OpenAI API key rather than a plan login, and a Claude Pro/Max subscriber
needs an Anthropic key — Anthropic allows plan sign-in only inside Claude Code,
so pi never solved that one either. Model lists ship with the build and go
stale; the provider's own error is what the learner sees when one is retired.

**Reversal path:** `protocol.ts` is the whole contract. An adapter that speaks a
new wire format is one file and one `Protocol` value; `createAdapter` is the
only place that chooses one. Nothing above the adapter knows which provider
answered.
