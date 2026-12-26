#!/bin/bash
# Changes the licence keys on the branch "updates", which Render watches. Takes ACTION, WHO, COUNT and KEY as keys.mjs does.
#   keys.sh <git address> <file for the text to show> <file for what to wait for>
set -euo pipefail
git_url=$1 show=$(realpath -m "$2") wait=$(realpath -m "$3") here=$(cd "$(dirname "$0")" && pwd)
for try in 1 2 3 4 5; do
  dir=$(mktemp -d)
  git clone -q --depth 1 --branch updates "$git_url" "$dir"
  out=$(cd "$dir" && node "$here/keys.mjs")
  cp "$here/site.mjs" "$dir/"
  cd "$dir"; git add -A
  if git diff --cached --quiet; then ok=1; else
    git -c user.name="Updraft keys" -c user.email=noreply@github.com commit -q -m "License keys: $ACTION"
    git push -q origin updates && ok=1 || ok=
  fi
  cd /; rm -rf "$dir"
  if [ -n "$ok" ]; then node -e 'process.stdout.write(JSON.parse(process.argv[1]).show+"\n")' "$out" > "$show"; node -e 'process.stdout.write(JSON.parse(process.argv[1]).wait.join(","))' "$out" > "$wait"; exit 0; fi
  sleep $((try * 2)) # something else was uploaded at the same moment: start again from the newest list
done
echo "::error::The change could not be saved. Try again in a minute." >&2; exit 1
