#!/bin/sh
# .claude/hooks/pre-tool-guard.test.sh: blocked and allowed commands for the guard.
# Run: sh .claude/hooks/pre-tool-guard.test.sh   (exit 0 = all cases behave)
cd "$(dirname "$0")" || exit 1
guard=./pre-tool-guard.sh
fail=0; total=0

run() {  # run <expected exit> <command>
  total=$((total + 1))
  printf '%s' "$(jq -n --arg c "$2" '{tool_name:"Bash",tool_input:{command:$c}}')" \
    | sh "$guard" >/dev/null 2>&1
  got=$?
  if [ "$got" -ne "$1" ]; then fail=$((fail + 1)); echo "FAIL (want $1, got $got): $2"; fi
}

# --- blocked (exit 2) ---
for c in \
  'rm -rf node_modules' \
  'rm -fr /' \
  'rm -Rf dist' \
  'rm -r -f dist' \
  'rm --recursive --force dist' \
  'rm -r dist --force' \
  'sudo /bin/rm -rf ~' \
  'cd src && rm -rf .' \
  'bash -c "rm -rf dist"' \
  'echo $(rm -rf dist)' \
  'git push --force' \
  'git push -f origin main' \
  'git push --force-with-lease origin main' \
  'git -C . push origin +main' \
  'git push origin +HEAD:main' \
  'cat .env' \
  'cat ./.env.local' \
  'less .env.production' \
  'cp .env.development.local /tmp/x' \
  'grep KEY .env*' \
  'cat secrets/api.txt' \
  'ls secrets' \
  'cat server.pem' \
  'cat private.key' \
  'cat server.key' \
  'cat ./foo.key' \
  'cat certs/site.key' \
  'cp tls-2026.key /tmp/x' \
  'less ~/my.key' \
  'cat private.key.bak' \
  'cat ~/.ssh/id_rsa' \
  'cat ~/.ssh/id_ed25519.pub' \
  'git commit -m "$(cat .env)"' \
  'git commit -m "x" && cat .env' \
  "echo 'unbalanced" \
; do run 2 "$c"; done

# --- allowed (exit 0) ---
for c in \
  'ls -la' \
  'rm -r dist' \
  'rm -f file.txt' \
  'rm -- -rf' \
  'git push' \
  'git push origin main' \
  'git push -u origin main' \
  'cat .env.example' \
  'cp .env.example .env.sample' \
  'cat .envrc.md' \
  'cat .gitignore' \
  'git commit -m "docs: never read .env or secrets/ files"' \
  "git commit -m 'chore: ignore *.pem and id_rsa keys'" \
  'git tag -a v0.1 -m "rm -rf .env secrets"' \
  'git commit --message="mention .env.local"' \
  'npm test' \
  'sh scripts/gate.sh' \
  "echo \"don't panic\"" \
  'grep -n "e.key" prototypes/map/map.js' \
  "sed -i '' 's|e.key|event.key|' src/main.js" \
  'node -e "addEventListener(1, (e) => console.log(e.key.toLowerCase()))"' \
  'grep -rn "obj.key\]" src' \
; do run 0 "$c"; done

# --- fail closed ---
total=$((total + 1))
printf 'not json' | sh "$guard" >/dev/null 2>&1
[ $? -eq 2 ] || { fail=$((fail + 1)); echo "FAIL: unparsable input must exit 2"; }
total=$((total + 1))
printf '{"tool_name":"Bash","tool_input":{}}' | sh "$guard" >/dev/null 2>&1
[ $? -eq 2 ] || { fail=$((fail + 1)); echo "FAIL: missing command must exit 2"; }
total=$((total + 1))
printf '{"tool_name":"Bash","tool_input":{"command":"ls"}}' | env PATH=/nonexistent /bin/sh "$guard" >/dev/null 2>&1
[ $? -eq 2 ] || { fail=$((fail + 1)); echo "FAIL: missing jq must exit 2"; }
total=$((total + 1))
printf '{"tool_name":"Read","tool_input":{"file_path":"x"}}' | sh "$guard" >/dev/null 2>&1
[ $? -eq 0 ] || { fail=$((fail + 1)); echo "FAIL: non-Bash tools pass through"; }

echo "pre-tool-guard: $((total - fail))/$total passed"
[ "$fail" -eq 0 ]
