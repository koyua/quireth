#!/usr/bin/env bash
# quireth stage-1 prune: remove MonoCode's agent product, keep its design system.
#
# Default is a DRY RUN that prints what would go. Pass --apply to delete.
# Every path here is recoverable: the import commit is 2b7256f, and
# ~/dev/projects/monocode is untouched.
set -euo pipefail

cd "$(dirname "$0")/.."
APPLY=0
[ "${1:-}" = "--apply" ] && APPLY=1

# --- stage 1: whole trees that are the MonoCode agent, not the design ---
DROP=(
  crates/monocode-gpui        # a second native app, 199k lines
  crates/monocode-core        # 77k lines
  crates/mobile-link          # 3.2k lines, mobile pairing
  src/integrations            # 58.7k lines, the agent harness
  src/features/sessions       # 68k
  src/features/inbox          # 20k
  src/features/monos          # 17k
  src/features/files          # 17k
  src/features/source-control # 15k
  src/features/workspace      # 12k
  src/features/projects       # 7k
  src/features/orchestration  # 7k
  src/features/connections    # 6k
  src/features/quick-composer # 6k
  src/features/terminal       # 5k
  src/features/automations    # 4k
  src/features/mobile         # 4k
  src/features/providers      # 4k
  src/features/skills         # 3.5k
  src/features/agent-app      # 3.4k
  src/features/notes          # 3k
  src/features/search         # 1.5k
  src/features/artifacts      # 0.7k
  src/features/settings/ui    # settings screens for the agent; model/ survives
  host                        # MonoCode host server
  mobile                      # mobile client
  tests                       # MonoCode e2e
  src/debugMonoScroll.ts
)

# Deliberately NOT in stage 1, and why:
#   src/styles                  the @theme tokens, glass, everything
#   src/shared                  the UI kit
#   src/platform                tauri bridge
#   src/features/settings/model appearance.ts, workspaceThemes, background effects
#   src/app/shell               pruned to chrome in stage 2
#   src-tauri/src               stage 3, needs surgery not deletion
#   src/app/App.tsx             replaced, not edited (15,104 lines)
#   src/app/model, src/app/hooks
#                               stage 2: session/workspace logic still entangled

total=0
for p in "${DROP[@]}"; do
  [ -e "$p" ] || { printf '  missing  %s\n' "$p"; continue; }
  if [ -d "$p" ]; then
    loc=$(find "$p" -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.rs' -o -name '*.js' \) \
          -print0 2>/dev/null | xargs -0 wc -l 2>/dev/null | tail -1 | awk '{print $1}')
  else
    loc=$(wc -l < "$p" | tr -d ' ')
  fi
  loc=${loc:-0}
  total=$((total + loc))
  printf '  %-8s %-34s %s\n' "$([ "$APPLY" = 1 ] && echo remove || echo would)" "$p" "$loc"
  [ "$APPLY" = 1 ] && rm -rf -- "$p"
done

printf '\n  total lines removed: %s\n' "$total"
[ "$APPLY" = 1 ] || printf '  dry run - re-run with --apply to delete\n'
