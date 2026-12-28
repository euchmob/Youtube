# pv.sh out.png "shot fracs" ... : תצוגה מקדימה מהירה, 4 במקביל
cd /tmp/claude-0/s/556634776287/scratchpad/cramp; export OUTD=/tmp/claude-0/s/556634776287/scratchpad/prv/new/ OMP_NUM_THREADS=1; O=$1; shift; rm -rf /tmp/claude-0/s/556634776287/scratchpad/prv/new; mkdir -p $OUTD
printf '%s\n' "$@" | xargs -P4 -I{} sh -c 'set -- {}; timeout ${TO:-80} ../venv/bin/python film.py $1 $2 ${WH:-270x480} ${SP:-5} > $OUTD/$1.log 2>&1'
grep -hE "Error|line [0-9]+, in f" $OUTD/*.log | grep -v CUEW | cut -c1-220 | head; a=""; n=0; for j in "$@"; do k=${j%% *}; for x in $OUTD/c$k/*.png; do a="$a -i $x"; n=$((n+1)); done; done; ffmpeg -v error -y $a -filter_complex "hstack=$n" ../prv/$O
