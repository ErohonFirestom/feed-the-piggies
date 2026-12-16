#!/bin/sh
# .claude/hooks/pre-compact.sh
input=$(cat)
trigger=$(echo "$input" | jq -r .trigger)
transcript=$(echo "$input" | jq -r .transcript_path)

cd "$CLAUDE_PROJECT_DIR" || exit 0
dir=.claude/snapshots               # gitignored; docs/STATE.md is never touched
mkdir -p "$dir"
stamp=$(date +%F-%H%M)-$trigger
cp "$transcript" "$dir/$stamp.jsonl"
git status --short > "$dir/$stamp.status"
echo "Keep in the summary: the current task, changed files, open questions."
