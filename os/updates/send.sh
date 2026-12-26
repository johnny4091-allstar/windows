#!/bin/bash
# Uploads a new version to the update site: puts the package and its description on the branch "updates", which Render watches.
#   send.sh <git address> <version> <package.deb> ["What is new; second thing; third thing"]
set -euo pipefail
git_url=$1 version=$2 deb=$(realpath "$3") news=${4:-} here=$(cd "$(dirname "$0")" && pwd)
[ "$(basename "$deb")" = "updraft-desktop_${version}_all.deb" ] || { echo "Expected updraft-desktop_${version}_all.deb" >&2; exit 1; }
dir=$(mktemp -d); trap 'rm -rf "$dir"' EXIT
if git ls-remote --exit-code --heads "$git_url" updates >/dev/null; then git clone -q --depth 1 --branch updates "$git_url" "$dir"
else git init -q -b updates "$dir"; git -C "$dir" remote add origin "$git_url"; fi
cp "$here/site.mjs" "$here/render.yaml" "$dir/"; cp "$deb" "$dir/"; cd "$dir"
[ -e releases.json ] || echo '[]' > releases.json
VERSION=$version NEWS=$news node -e '
  const fs=require("fs"),{VERSION:v,NEWS:n}=process.env,num=v=>v.split(".").map(Number).concat(0,0).slice(0,3),p=n.split(/[;\n]/).map(s=>s.trim().replace(/\.$/,"")).filter(Boolean);
  const old=JSON.parse(fs.readFileSync("releases.json")).filter(r=>r.version!==v),cmp=(a,b)=>{const x=num(a.version),y=num(b.version);return y[0]-x[0]||y[1]-x[1]||y[2]-x[2]};
  const keep=[{version:v,title:p[0]||"Improvements and fixes",notes:p.length>1?p:[],at:new Date().toISOString().slice(0,19)+"Z"},...old].sort(cmp).slice(0,3);
  if(keep[0].version!==v){console.error("A newer version than "+v+" is already out.");process.exit(1)}
  fs.writeFileSync("releases.json",JSON.stringify(keep,null,1)+"\n");
  for(const f of fs.readdirSync("."))if(/\.deb$/.test(f)&&!keep.some(r=>f===`updraft-desktop_${r.version}_all.deb`))fs.unlinkSync(f)'
git add -A
git -c user.name="Updraft release" -c user.email=noreply@github.com commit -q -m "Updraft $version"
for try in 1 2 3; do git push -q origin updates && break; [ $try -lt 3 ] || exit 1; git pull -q --rebase origin updates; done
echo "Uploaded Updraft $version"
