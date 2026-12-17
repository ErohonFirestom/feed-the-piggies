#!/bin/sh
# .claude/hooks/pre-tool-guard.sh: PreToolUse guard for Bash commands.
# Blocks: rm with recursive+force flags (any spelling), git push with --force,
# --force-with-lease, -f or a +refspec, and commands that touch .env files
# (samples like .env.example are allowed), a secrets/ directory or key files.
# It matches command TEXT: it cannot see through variables, globs like .e* or
# aliases. It is a guardrail next to permissions.deny and the sandbox, not a wall.
# Fails closed: missing jq, unparsable input or an internal error -> exit 2.
# No temp files, no here-documents.

command -v jq >/dev/null 2>&1 || { echo "pre-tool-guard: jq not found, blocking" >&2; exit 2; }
command -v awk >/dev/null 2>&1 || { echo "pre-tool-guard: awk not found, blocking" >&2; exit 2; }

input=$(cat) || { echo "pre-tool-guard: cannot read input" >&2; exit 2; }
tool=$(printf '%s' "$input" | jq -er '.tool_name | strings') \
  || { echo "pre-tool-guard: cannot parse hook input" >&2; exit 2; }
[ "$tool" = "Bash" ] || exit 0
cmd=$(printf '%s' "$input" | jq -er '.tool_input.command | strings') \
  || { echo "pre-tool-guard: no command in hook input" >&2; exit 2; }

verdict=$(GUARD_CMD="$cmd" awk '
function pathhit(v,   rest, p, left, right, suf, last, n, parts) {
  rest = v
  while ((p = index(rest, ".env")) > 0) {
    left = (p > 1) ? substr(rest, p - 1, 1) : ""
    right = substr(rest, p + 4, 1)
    if (left !~ /[A-Za-z0-9_.-]/ && right !~ /[A-Za-z0-9_-]/) {
      if (right != ".") return ".env file"
      suf = substr(rest, p + 5); match(suf, /^[A-Za-z0-9_.-]*/); suf = substr(suf, 1, RLENGTH)
      n = split(suf, parts, "."); last = parts[n]
      if (last !~ /^(example|sample|template|dist)$/) return ".env file (" ".env." suf ")"
    }
    rest = substr(rest, p + 4)
  }
  if (v ~ /(^|[^A-Za-z0-9_.-])secrets(\/|$|[^A-Za-z0-9_.-])/) return "secrets directory"
  if (v ~ /\.pem($|[^A-Za-z0-9_])/) return "key file (.pem)"
  if (keyfile(v)) return "key file (.key)"
  if (v ~ /(^|[^A-Za-z0-9_])id_(rsa|ed25519)/) return "SSH key file"
  return ""
}
# .key is also a common code property (e.key, event.key), so only file-like
# names count: a path (/ or ~), a stem with a digit or dash, or a typical key name.
# Known trade-offs: a bare "foo.key" passes (permissions.deny still covers Read),
# and a sed s/x.key/.../ expression is blocked as a path: use another delimiter.
function keyfile(v,   rest, path, stem) {
  rest = v
  while (match(rest, /[A-Za-z0-9_.\/~-]*\.key($|[^A-Za-z0-9_])/)) {
    path = substr(rest, RSTART, RLENGTH); sub(/[^A-Za-z0-9_]$/, "", path)
    if (path ~ /[\/~]/) return 1
    stem = path; sub(/\.key$/, "", stem)
    if (stem ~ /[-0-9]/) return 1
    if (tolower(stem) ~ /(^|[._])(private|priv|server|client|tls|ssl|ca|cert|signing|secret|master|root|host|account|service|api|deploy|ssh)([._]|$)/) return 1
    rest = substr(rest, RSTART + RLENGTH)
  }
  return 0
}
function check(tv, tq, ts, k, depth,   i, v, r, last, git, ct, push, rm, rr, ff, endopt, drop) {
  last = -1
  for (i = 1; i <= k; i++) {
    v = tv[i]
    if (ts[i] != last) { last = ts[i]; git = 0; ct = 0; push = 0; rm = 0; rr = 0; ff = 0; endopt = 0 }
    if (drop[i]) continue
    # commit/tag message: drop its quoted text unless it can expand ($ or backtick)
    if (git && ct) {
      if (v == "-m" || v == "--message" || v ~ /^-[A-Za-z]*m$/) {
        if (i < k && ts[i + 1] == ts[i] && tv[i + 1] !~ /[$`]/) drop[i + 1] = 1
        continue
      }
      if ((v ~ /^--message=/ || v ~ /^-m./) && v !~ /[$`]/) continue
    }
    if (v ~ /(^|\/)git$/) { git = 1; continue }
    if (git && !push && (v == "commit" || v == "tag")) { ct = 1; continue }
    if (git && v == "push") { push = 1; continue }
    if (push) {
      if (v ~ /^--force/) return "git push " v
      if (v ~ /^-[A-Za-z]*f[A-Za-z]*$/) return "git push " v " (force)"
      if (v ~ /^\+/) return "git push with +refspec " v
    }
    if (v ~ /(^|\/)rm$/) { rm = 1; rr = 0; ff = 0; endopt = 0; continue }
    if (rm && !endopt) {
      if (v == "--") endopt = 1
      else if (v == "--recursive") rr = 1
      else if (v == "--force") ff = 1
      else if (v ~ /^-[A-Za-z]+$/) { if (v ~ /[rR]/) rr = 1; if (v ~ /f/) ff = 1 }
      if (rr && ff) return "rm with recursive and force flags"
    }
    r = pathhit(v); if (r != "") return r
    if (tq[i] && v ~ /[ \t;&|(]/) { r = analyze(v, depth + 1); if (r != "") return r }
  }
  return ""
}
function analyze(s, depth,   n, i, c, st, tok, intok, hq, k, tv, tq, ts, seg) {
  if (depth > 4) return "command nested too deeply to check"
  n = length(s); st = 0; tok = ""; intok = 0; hq = 0; k = 0; seg = 0
  for (i = 1; i <= n; i++) {
    c = substr(s, i, 1)
    if (st == 1) { if (c == "\047") st = 0; else tok = tok c; continue }
    if (st == 2) {
      if (c == "\"") { st = 0; continue }
      if (c == "\\" && i < n) { i++; tok = tok substr(s, i, 1); continue }
      tok = tok c; continue
    }
    if (c == "\047") { st = 1; intok = 1; hq = 1; continue }
    if (c == "\"") { st = 2; intok = 1; hq = 1; continue }
    if (c == "\\" && i < n) { i++; c = substr(s, i, 1); if (c != "\n") { tok = tok c; intok = 1 }; continue }
    if (c == " " || c == "\t" || index(";&|()`\n", c) > 0) {
      if (intok) { k++; tv[k] = tok; tq[k] = hq; ts[k] = seg }
      tok = ""; intok = 0; hq = 0
      if (c != " " && c != "\t") seg++
      continue
    }
    tok = tok c; intok = 1
  }
  if (st != 0) {
    if (depth == 0) return "unbalanced quotes, cannot check"
    return ""   # nested plain text such as an apostrophe in prose
  }
  if (intok) { k++; tv[k] = tok; tq[k] = hq; ts[k] = seg }
  return check(tv, tq, ts, k, depth)
}
BEGIN {
  r = analyze(ENVIRON["GUARD_CMD"], 0)
  if (r != "") { print r; exit 3 }
  print "ok"; exit 0
}')
status=$?

[ "$status" -eq 0 ] && [ "$verdict" = "ok" ] && exit 0
if [ "$status" -eq 3 ]; then
  echo "Blocked by .claude/hooks/pre-tool-guard.sh: $verdict" >&2
else
  echo "pre-tool-guard: internal error (awk exit $status), blocking" >&2
fi
exit 2
