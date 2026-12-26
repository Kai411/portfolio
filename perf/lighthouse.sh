#!/bin/sh
# Lighthouse on its own mobile defaults, several runs, median of each number.
#   perf/lighthouse.sh <url> [runs]
# Set LIGHTHOUSE to a lighthouse command, otherwise npx fetches one. Set CHROME_PATH if Chrome is not found.
url=$1 runs=${2:-5} out=$(mktemp -d)
for i in $(seq "$runs"); do
  ${LIGHTHOUSE:-npx -y lighthouse@13.4.1} "$url" --quiet --output=json --output-path="$out/$i.json" \
    --chrome-flags="--headless=new --no-sandbox"
done
node -e '
const fs=require("fs"),d=process.argv[1],r=fs.readdirSync(d).map(f=>JSON.parse(fs.readFileSync(d+"/"+f)));
const mid=a=>[...a].sort((x,y)=>x-y)[a.length>>1];
for(const c of Object.keys(r[0].categories))console.log(c.padEnd(26),mid(r.map(x=>Math.round(x.categories[c].score*100))),"  runs",r.map(x=>Math.round(x.categories[c].score*100)).join(" "));
for(const k of ["first-contentful-paint","largest-contentful-paint","total-blocking-time","cumulative-layout-shift","speed-index"])console.log(k.padEnd(26),+mid(r.map(x=>x.audits[k].numericValue)).toFixed(3));
const w={};for(const c of Object.values(r[0].categories))for(const a of c.auditRefs)if(a.weight&&r[0].audits[a.id].score!==null&&r[0].audits[a.id].score<1)w[a.id]=r[0].audits[a.id].score;
console.log("below full marks",JSON.stringify(w));console.log("reports in",d)' "$out"
