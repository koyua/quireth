# Contributing

quireth is early and I’m the only maintainer, so small and focused lands much
faster than large and ambitious. Bug reports and fixes are genuinely welcome.

## Get it running

You need Node.js 20+, a current stable Rust toolchain, and the platform webview
toolchain — on Debian or Ubuntu that is `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`,
`librsvg2-dev`, `libayatana-appindicator3-dev` and `patchelf`.

```bash
npm install
npx tauri dev
```

quireth needs no provider CLI and no login of its own. Open **Model**, pick a
provider, and paste a key; the key goes into the OS keychain.

## Where things live

- `src/app/` — application composition, the shell, and `wiring.ts`, the one
  place a screen reaches the model layer
- `src/features/` — product behavior grouped by feature: courses, lesson,
  practice, settings, agent, index
- `src/integrations/model/` — the model layer: `protocol.ts` (the shared
  message and stream types), one adapter per wire format, the bounded tool loop,
  the provider catalog, and the keychain bridge
- `src/platform/tauri/` — browser-to-Tauri adapters for filesystem and
  platform behavior
- `src/shared/` — reusable UI, hooks, and small utilities with no feature
  behavior
- `src-tauri/src/` — PDF parsing, keychain commands, filesystem and git,
  window management, and the process helpers external tools need

## Adding a provider

If the provider speaks OpenAI-compatible `/chat/completions`, add one row to
`src/integrations/model/catalog.ts`: label, base URL, protocol, model ids, and
where its keys live. That is the whole change.

A provider that needs a fourth wire format is one adapter next to `openai.ts`,
`anthropic.ts` and `gemini.ts`, one new `Protocol` value, and a row. Add a wire
fixture beside the adapter; the live test in `live.test.ts` covers the two
protocols that have credentials on the release machine.

## Before you push

```bash
npm run check
```

That runs what CI runs: vitest, `tsc --noEmit`, `cargo fmt`, `cargo clippy`, and
`cargo test`. If it’s green locally it should be green on GitHub.
`npm run check:web` and `npm run check:rust` run the two halves separately when
you only touched one side.

For transcript layout and scrolling changes, also run the real-browser tests:

```bash
npx playwright install chromium webkit
npm run test:browser
```

## Pull requests

Keep a PR to one thing, and say what changed and why. The [PR template](.github/pull_request_template.md)
covers the rest. If it changes the UI, a before/after screenshot helps a lot.

For anything that moves product direction — a new surface, a new provider
protocol, a refactor that changes the shape of the app — open an issue first.
That’s not gatekeeping, I’d just rather you hear “I’m already halfway through
that” before you write it than after.

I might close a PR, ask you to shrink it, or end up implementing the idea
differently. That’s a call about scope and timing, not about the work.

Be kind: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Security reports:
[SECURITY.md](SECURITY.md).
