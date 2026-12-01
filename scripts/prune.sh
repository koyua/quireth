#!/usr/bin/env bash
# quireth prune — remove MonoCode's agent product, keep its design system.
#
# Dry run by default. Pass --apply to delete.
# Recoverable: source repo is untouched at ~/dev/projects/monocode, and every
# stage is one commit, so `git revert` restores any of it.
#
# ORDER MATTERS: run after the shell replacement, not before. App.tsx is the
# import hub; until it is replaced, every cut pays dozens of type errors here.
set -euo pipefail
cd "$(dirname "$0")/.."
APPLY=0
[ "${1:-}" = "--apply" ] && APPLY=1

# --- features: MonoCode's product, not ours -------------------------------
DROP_FEATURES=(
  monos           # 16.8k - concept kept, rewritten small as `agent`
  inbox           # 20.4k - GitHub/GitLab/Azure work-item triage
  source-control  # 14.6k - git changes panel
  orchestration   # 7.0k - multi-agent orchestration
  connections     # 5.8k - remote machine pairing
  quick-composer  # 5.8k - floating composer
  automations     # 4.1k - scheduled agent runs
  mobile          # 4.1k - mobile client glue
  agent-app       # 3.4k - embedded agent app host
  notes           # 3.0k - MonoCode notes
  artifacts       # 0.7k - artifact viewer
)

# --- harness: every provider except pi ------------------------------------
DROP_PROVIDERS=(
  codex opencode claude cursor devin antigravity grok fx hermes omp
)

DROP_TREES=(
  host            # MonoCode host server
  mobile          # mobile client
  tests           # MonoCode e2e suite
  src/debugMonoScroll.ts
)

# --- deliberately surviving, and why --------------------------------------
# src/styles                     the @theme tokens, glass, backgrounds
# src/shared                     the UI kit (Popover, Modal, ParticleText...)
# src/platform                   tauri bridge
# src/features/settings/model    appearance.ts (1,194 lines, ~90 exports),
#                                workspaceThemes, background effects worker
# src/integrations/harness/core  JSON-RPC / ACP / child-process plumbing
# src/integrations/harness/providers/pi   the only shipped provider
# src/app/shell                  TitleBar, Sidebar, GlassBackdrop (pruned)
# src-tauri/src                  stage 3: surgery down to window + appearance,
#                                not deletion
# src/features/projects          RENAMED to courses, not deleted
# src/app/App.tsx                REPLACED (15,104 lines), not edited

total=0
drop() {
  local p="$1"
  [ -e "$p" ] || { printf '  %-8s %s\n' missing "$p"; return; }
  local loc
  if [ -d "$p" ]; then
    loc=$(find "$p" -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.rs' \
          -o -name '*.js' -o -name '*.mjs' \) -print0 2>/dev/null \
          | xargs -0 wc -l 2>/dev/null | tail -1 | awk '{print $1}')
  else
    loc=$(wc -l < "$p" | tr -d ' ')
  fi
  loc=${loc:-0}
  total=$((total + loc))
  printf '  %-8s %-42s %s\n' "$([ "$APPLY" = 1 ] && echo removed || echo would)" "$p" "$loc"
  if [ "$APPLY" = 1 ]; then rm -rf -- "$p"; fi
}

echo "features:"
for f in "${DROP_FEATURES[@]}"; do drop "src/features/$f"; done
echo "providers:"
for p in "${DROP_PROVIDERS[@]}"; do drop "src/integrations/harness/providers/$p"; done
echo "trees:"
for t in "${DROP_TREES[@]}"; do drop "$t"; done

printf '\n  total lines: %s\n' "$total"
[ "$APPLY" = 1 ] || printf '  dry run - re-run with --apply\n'
