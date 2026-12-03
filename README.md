<h1 align="center">quireth</h1>

<p align="center">
  <img src="public/quireth.png" width="86" alt="quireth" />
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme-typing-svg.herokuapp.com?font=Fira+Code&pause=1000&color=F7F7F7&center=true&vCenter=true&width=560&lines=Your+textbook%2C+turned+into+a+lesson.;Your+lesson%2C+turned+into+marks.;Bring+your+own+pages.+Bring+your+own+key." />
    <img src="https://readme-typing-svg.herokuapp.com?font=Fira+Code&pause=1000&color=1C1C1C&center=true&vCenter=true&width=560&lines=Your+textbook%2C+turned+into+a+lesson.;Your+lesson%2C+turned+into+marks.;Bring+your+own+pages.+Bring+your+own+key." alt="Your textbook, turned into a lesson." />
  </picture>
</p>

<p align="center">
  <sub>A desktop study tool for professional papers — CA, CS, CMA, CFA, and any exam with a textbook.</sub>
</p>

<p align="center">
  <a href="https://github.com/koyua/quireth/releases/latest"><img src="https://img.shields.io/badge/Download_latest-101010?style=for-the-badge&logo=github&logoColor=white" alt="Download the latest release" /></a>
  <a href="https://github.com/koyua/quireth/actions/workflows/ci.yml"><img src="https://github.com/koyua/quireth/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-101010?style=for-the-badge" alt="MIT" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tauri-101010?style=for-the-badge&logo=tauri&logoColor=white" />
  <img src="https://img.shields.io/badge/React-101010?style=for-the-badge&logo=react&logoColor=white" />
  <img src="https://img.shields.io/badge/TypeScript-101010?style=for-the-badge&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/Rust-101010?style=for-the-badge&logo=rust&logoColor=white" />
  <br />
  <img src="https://img.shields.io/badge/Tailwind_CSS-101010?style=for-the-badge&logo=tailwind-css&logoColor=white" />
  <img src="https://img.shields.io/badge/Vite-101010?style=for-the-badge&logo=vite&logoColor=white" />
  <img src="https://img.shields.io/badge/KaTeX-101010?style=for-the-badge&logo=katex&logoColor=white" />
  <img src="https://img.shields.io/badge/Vitest-101010?style=for-the-badge&logo=vitest&logoColor=white" />
</p>

<p align="center">
  <img src="https://github-readme-stats.vercel.app/api/pin/?username=koyua&repo=quireth&show_owner=true&hide_border=true&bg_color=101010&title_color=ffffff&text_color=ffffff&icon_color=ffffff" height="120" alt="quireth repository card" />
</p>

<hr />

<h3 align="center">What it does</h3>

| | |
|---|---|
| **Reads your book** | Drop in the PDFs you already study from. quireth extracts positioned text, finds the outline and chunks along the chapter's own structure. The file never leaves your disk. |
| **Builds a lesson, not a chat log** | Lessons are typed documents: prose, lists, tables, formulas, glossed terms, callouts, checks and fourteen kinds of figure. Every factual block carries the page it came from. |
| **Marks like an examiner** | A blank-page answer is graded point by point against a scheme. A point is earned only when it is stated; a synonym is not a mark. |
| **Schedules the revision** | Graded attempts feed an FSRS queue, so what you got wrong comes back first. Lessons and practice survive a restart. |

<p align="center"><sub>CA, CS, CMA and CFA are the papers this was built against. Nothing in the pipeline knows the exam's name — if it has a textbook, a syllabus and a marking scheme, it is in scope.</sub></p>

<h3 align="center">How it works</h3>

```text
PDF
 └─ parse_pdf ─ outline ─ chunks ─ BM25 + identifier pinning
      └─ retrieved pages ─ tutor ─ four read-only tools
           └─ lesson (zod) ─ practice (examiner rubric + FSRS)
```

The tutor talks to the provider you choose through one adapter interface: OpenAI-compatible
chat completions, Anthropic Messages, or Gemini. It gets four read-only course tools —
`list_documents`, `search_course`, `read_page`, `read_section` — and a bounded loop.
Every tool result names a document and page, so a citation always points at something
that was actually read.

<h3 align="center">Download</h3>

<p align="center">
  <a href="https://github.com/koyua/quireth/releases/latest"><img src="https://img.shields.io/badge/Windows-101010?style=for-the-badge&logo=windows&logoColor=white" alt="Windows installer" /></a>
  <a href="https://github.com/koyua/quireth/releases/latest"><img src="https://img.shields.io/badge/Linux_deb-101010?style=for-the-badge&logo=debian&logoColor=white" alt="Debian package" /></a>
  <a href="https://github.com/koyua/quireth/releases/latest"><img src="https://img.shields.io/badge/Linux_AppImage-101010?style=for-the-badge&logo=linux&logoColor=white" alt="AppImage" /></a>
  <a href="https://github.com/koyua/quireth/releases/latest"><img src="https://img.shields.io/badge/macOS_from_source-101010?style=for-the-badge&logo=apple&logoColor=white" alt="macOS from source" /></a>
</p>

Windows is an unsigned NSIS installer, so SmartScreen will warn on first run. Linux ships
a `.deb` and an AppImage for x86_64; the AppImage uses the host's WebKitGTK. macOS builds
from source until there is a notarized bundle.

<h3 align="center">Run it</h3>

Requires Node.js 24+, a stable Rust toolchain, and the platform webview toolchain — on
Debian or Ubuntu that is `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `librsvg2-dev`,
`libayatana-appindicator3-dev` and `patchelf`.

```bash
git clone https://github.com/koyua/quireth.git
cd quireth
npm install
npx tauri dev
```

Open **Model** in the sidebar, pick a provider, paste a key. The key is checked against
the provider's model list and stored in the OS keychain; the choice is the only thing
quireth remembers for itself. There is no account and no quireth server.

```bash
npx tsc --noEmit     # types
npx vitest run       # 431 tests
npx vite build       # frontend bundle
```

<h3 align="center">What it does not do</h3>

- **No account, no sync, no telemetry.** Your PDFs stay where they are on disk.
- **No bundled model and no inference bill on us.** You paste a key from a provider you
  already pay. No Claude or ChatGPT plan sign-in — those plans do not expose an API.
- **No image models.** A lesson is text, formulas and vector figures.

<h3 align="center">Status</h3>

0.1.1, public preview. The pipeline is built and tested: ingest, chunking, retrieval, the
lesson model and renderer, fourteen figures, the three provider adapters, examiner marking,
FSRS scheduling and persistence. Known limits: one lesson per course (regenerating replaces
it), no stop button on a streaming answer, and the Gemini adapter is proved by fixtures
rather than a live credential.

<h3 align="center">Docs</h3>

- [Lesson schema](.agents/01-lesson-schema.md) — the document model every lesson validates against.
- [Stack](.agents/02-stack.md) — the picks and the alternatives they beat.
- [Prune list](.agents/03-prune-list.md) — what came out of the fork, and why.
- [Decisions](.agents/04-decisions-log.md) — reversals and what each one cost.
- [Handoff](.agents/05-handoff.md) — where the work stands.

<hr />

<p align="center">
  <sub>MIT licensed · <a href="https://github.com/koyua/quireth">source</a> · <a href="https://github.com/koyua/quireth/releases">releases</a> · <a href="NOTICE">third-party notices</a></sub>
</p>
