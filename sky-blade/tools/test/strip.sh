#!/bin/bash
# strip.sh <out> <weaponspec> <char> <facing deg> clip1 clip2 ... : each clip as a row of 8 frames, stacked into one picture
cd "$(dirname "$0")/../.."; out=$1; w=$2; c=$3; cy=$4; shift 4; n=0; for k in "$@"; do a=""; ws=""; for t in 0 .14 .28 .40 .50 .60 .74 .92; do a="$a,$k@$t"; ws="$ws,$w"; done; (timeout 56 node tools/test/shot.mjs $out.$n. "dev.html?m=char&q=low&x=assets/anim/moves.json&c=$c&a=${a:1}&w=${ws:1}&p=0,45&yaw=0&cy=$cy&gap=${GAP:-1.75}&s=${SC:-1}&glow=ff9a4a" "0,${CZ:-54.5},180,-5,1.9,r5,10,${FOV:-42}" --dpr=1.5 2>&1 | grep -v "^\[log\]" | cut -c1-200) & n=$((n+1)); done; wait
python3 - "$out" $n <<'P'
import sys; from PIL import Image
o, n = sys.argv[1], int(sys.argv[2]); I = [Image.open(f'{o}.{i}.0.jpg') for i in range(n)]; I = [q.crop((0, int(q.height*.20), q.width, int(q.height*.86))) for q in I]; W = I[0].width; H = sum(q.height for q in I); R = Image.new('RGB', (W, H)); y = 0
for q in I: R.paste(q, (0, y)); y += q.height
R.save(o+'.jpg', quality=88)
P
