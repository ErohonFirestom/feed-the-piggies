#!/bin/sh
# .claude/hooks/stop-gate.sh: a red gate sends the agent back twice per turn,
# the third red result is let through and logged (needs jq)
input=$(cat)
cd "$CLAUDE_PROJECT_DIR" || exit 0
dir=.claude/snapshots; mkdir -p "$dir"          # gitignored
id=$(echo "$input" | jq -r '.session_id // empty' 2>/dev/null)
count="$dir/gate-${id:-session}.count"            # fixed name when the id is missing
[ "$(echo "$input" | jq -r .stop_hook_active 2>/dev/null)" = "true" ] || {
  rm -f "$count"                                  # new turn: this session starts at zero
  find "$dir" -name 'gate-*.count' -mtime +0 -exec rm -f {} +; }   # stale (over a day)
out=$(scripts/gate.sh 2>&1) && { rm -f "$count" "$dir/gate-red.txt"; exit 0; }
n=$(( $(cat "$count" 2>/dev/null || echo 0) + 1 ))
if [ "$n" -lt 3 ]; then echo "$n" > "$count"; echo "$out" | tail -40 >&2; exit 2; fi
rm -f "$count"; echo "$out" | tail -40 > "$dir/gate-red.txt"
echo "Gate still red after 3 runs: see $dir/gate-red.txt" >&2; exit 0
