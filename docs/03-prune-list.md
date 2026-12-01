# Prune checklist

Deletions are done **by hand, one path at a time, in the order below**, with the
build verified between groups. No script. This file is the record of what goes,
what stays, and why — every path here has a stated reason, so a mistake is
visible before it is made.

Recovery: the source repo at `~/dev/projects/monocode` is untouched, and each
group is one commit, so `git revert` restores it.

**Gate:** do not start until the new shell exists. `App.tsx` is the import hub —
before it is replaced, every cut costs dozens of type errors inside a 15,104-line
file that is being deleted anyway. Lowest inbound-reference count in the tree is
`skills` at 1; `inbox` is 20, `monos` 46, `sessions` 278. There are no leaves.

## Group 1 — features (85,483 lines)

| path | lines | why it goes |
|---|---|---|
| `src/features/monos` | 16,775 | Concept kept, rewritten small as `agent`. The 16.8k is coding-agent UI: FloatingMonoChat, MonoChangesView, MonoProjectCommit, MonoFilePages, monoHabits, mascot libraries. |
| `src/features/inbox` | 20,360 | GitHub / GitLab / Azure work-item triage. |
| `src/features/source-control` | 14,566 | Git changes panel. |
| `src/features/orchestration` | 7,028 | Multi-agent orchestration. |
| `src/features/connections` | 5,820 | Remote-machine pairing. |
| `src/features/quick-composer` | 5,808 | Floating global composer. |
| `src/features/automations` | 4,065 | Scheduled agent runs. |
| `src/features/mobile` | 4,051 | Mobile client glue. |
| `src/features/agent-app` | 3,370 | Embedded agent-app host. |
| `src/features/notes` | 2,951 | MonoCode notes. |
| `src/features/artifacts` | 689 | Artifact viewer. |

## Group 2 — harness providers, keep only `pi` (43,302 lines)

| path | lines |
|---|---|
| `src/integrations/harness/providers/codex` | 9,629 |
| `src/integrations/harness/providers/opencode` | 7,365 |
| `src/integrations/harness/providers/claude` | 7,326 |
| `src/integrations/harness/providers/cursor` | 3,986 |
| `src/integrations/harness/providers/devin` | 3,853 |
| `src/integrations/harness/providers/antigravity` | 3,180 |
| `src/integrations/harness/providers/grok` | 3,175 |
| `src/integrations/harness/providers/fx` | 2,243 |
| `src/integrations/harness/providers/hermes` | 1,577 |
| `src/integrations/harness/providers/omp` | 968 |

`providers/pi` (5,365) and `harness/core` (10,091) stay. Every one of these ten
is a thing that breaks when someone else ships a new login flow; that is the
whole argument for keeping one.

## Group 3 — trees (57,121 lines)

| path | lines | why |
|---|---|---|
| `host` | 11,769 | MonoCode host server. |
| `mobile` | 39,995 | Mobile client. |
| `tests` | 5,189 | MonoCode's own e2e suite; ours gets written fresh. |
| `src/debugMonoScroll.ts` | 45 | Dev shim, temporary by its own comment. |

## Stays, and why

| path | lines | reason |
|---|---|---|
| `src/styles` | 4,360 | `@theme` tokens, glass, hue/saturation variables. |
| `src/shared` | 7,851 | The UI kit — Popover, Modal, ParticleText, Selectable, icons. |
| `src/platform` | 2,000 | Tauri bridge. |
| `src/features/settings/model` | 7,215 | **The reason this repo was forked.** `appearance.ts` (1,194 lines, ~90 exports), `workspaceThemes`, and the background-effects worker with dither / ascii / halftone / scanlines / gradient-blur. |
| `src/integrations/harness/core` | 10,091 | JSON-RPC, ACP, child-process plumbing. |
| `src/integrations/harness/providers/pi` | 5,365 | The only shipped provider. |
| `src/app/shell` | 18,459 | TitleBar, Sidebar, GlassBackdrop — pruned to chrome, not deleted wholesale. |
| `src/features/projects` | 7,196 | **Renamed to `courses`**, not deleted. `Session.cwd` is the session container. |
| `src/app/App.tsx` | 15,104 | **Replaced**, not edited. |
| `src-tauri/src` | 58,129 | Stage 3: surgery down to window + appearance IPC, not deletion. |

## After each group

```
npx tsc --noEmit && npx vite build
```

Commit only on green.
