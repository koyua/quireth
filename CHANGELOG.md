# Changelog

All notable changes to quireth are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.3] - 2026-12-03

### Added

- A settings page with General, Appearance, Tutor, Model and About sections,
  reached from the agent dock; the model and appearance modals are now pages.
- The Windows installer sidebar is a quireth banner rather than the inherited
  one.
- Settings sections have a render test; the tutor's target defaults to general
  study.

## [0.1.2] - 2026-12-03

### Changed

- Frame quireth as a general study app in the README, repository description,
  lesson prompt and rubric; the default study target is general rather than a
  named exam.

## [0.1.1] - 2026-12-03

### Changed

- The tutor prompt now names its four read-only tools, fixes the citation form,
  defends against instructions embedded in a PDF, and treats professional
  the learner's own material generally rather than a particular exam system.
- Follow-up questions carry the completed conversation.
- The README is the public landing page; the repo has public releases.

## [0.1.0] - 2026-12-02

The first quireth build. Forked for its shell and design tokens; the agent IDE
was removed.

### Added

- **Courses** — bring PDFs, extract positioned text with `pdf-inspector`, build
  an outline, chunk along it, and index with BM25 plus identifier pinning.
- **Lessons** — one `zod` schema validates and renders prose, lists, tables,
  formulas, glossed terms, callouts, checks and fourteen figure kinds. Every
  block carries a page citation.
- **Practice** — graded blank-page answers, point-by-point marking against a
  rubric, and FSRS revision scheduling.
- **Model access** — OpenAI-compatible, Anthropic Messages and Gemini adapters
  behind one interface; a provider catalog; keys in the OS keychain.
- **A bounded agent loop** — four read-only course tools, eight tool turns and
  a 40k-character tool budget, ending in a tool-less answer rather than a
  truncated one.
- **Persistence** — lessons and practice state survive a restart in IndexedDB.
