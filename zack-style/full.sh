# רינדור מלא, 4 תהליכים, ממשיך מאיפה שנעצר
cd /tmp/claude-0/s/556634776287/scratchpad/cramp; export OUTD=/tmp/claude-0/s/556634776287/scratchpad/fin/ OMP_NUM_THREADS=1 TBB_NUM_THREADS=1
find $OUTD -name '*.png' -size -100k -delete
for j in 0 1 2 3; do (for k in 2 12 3 4 6 5 10a 10b 8b 8 13 1 11 10c 9 7; do ../venv/bin/python film.py $k $j/4 864x1536 10 > $OUTD/log_${k}_$j.txt 2>&1; done) & done; wait
echo frames $(ls $OUTD/c*/*.png | wc -l); grep -l Traceback $OUTD/*.txt
