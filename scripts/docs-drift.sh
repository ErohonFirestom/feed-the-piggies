#!/bin/sh
# scripts/docs-drift.sh: finds documents in docs/ that are older than the code they describe.
# A document opts in with one marker line (see .claude/skills/docs-sync/SKILL.md):
#   <!-- verified-against: YYYY-MM-DD; describes: src/ scripts/gate.sh -->
# The document is stale when the last commit touching any described path is newer
# than its verified-against date. Files without a marker are listed and skipped.
# Exit 0 = nothing stale, 1 = at least one stale document.
cd "$(git rev-parse --show-toplevel 2>/dev/null || dirname "$0"/..)" || exit 2
stale=0
for f in docs/*.md; do
  [ -f "$f" ] || continue
  mark=$(grep -m1 -o 'verified-against: [0-9-]*; describes: [^>]*' "$f")
  if [ -z "$mark" ]; then echo "skip   $f (no verified-against marker)"; continue; fi
  verified=$(echo "$mark" | sed 's/verified-against: \([0-9-]*\);.*/\1/')
  paths=$(echo "$mark" | sed 's/.*describes: //; s/ *-*$//')
  # shellcheck disable=SC2086  # paths is a space-separated list on purpose
  code=$(git log -1 --format=%cs -- $paths 2>/dev/null)
  if [ -n "$code" ] && [ "$code" \> "$verified" ]; then
    echo "STALE  $f (verified $verified, code changed $code in: $paths)"; stale=1
  else
    echo "ok     $f (verified $verified)"
  fi
done
exit "$stale"
