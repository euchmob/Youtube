# טיוטה מונפשת: כל פריים שני, רזולוציה נמוכה
cd /tmp/claude-0/s/556634776287/scratchpad/cramp; export OUTD=/tmp/claude-0/s/556634776287/scratchpad/prv/an/ OMP_NUM_THREADS=1; mkdir -p $OUTD
for k in 7 8 9 11 1 2 10c 13 12 6 5 10b 3 4 10a 8b; do for j in 0 1; do echo "$k $j/2/2"; done; done | xargs -P4 -I{} sh -c 'set -- {}; ../venv/bin/python film.py $1 $2 270x480 3 > $OUTD/$1_${2%%/*}.log 2>&1'
