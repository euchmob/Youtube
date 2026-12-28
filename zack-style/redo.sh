# redo.sh OUT "shots" : מרנדר מחדש שוטים שלמים (כולל 10 פריימים רזרביים) לתיקייה נפרדת, 3 תהליכים, מדלג על פריימים שכבר קיימים
S=/tmp/claude-0/s/556634776287/scratchpad; cd $S/cramp; export OUTD=$1/ OMP_NUM_THREADS=1 TBB_NUM_THREADS=1; mkdir -p $OUTD
run(){ for k in $1; do n=$(( $(python3 -c "import json;print(json.load(open('frames.json'))['$k'])") + 10 )); for ((a=0;a<n;a+=8)); do b=$((a+8)); ((b>n)) && b=$n; miss=0; for ((i=a;i<b;i++)); do [ -s $OUTD/c$k/$(printf %04d $i).png ] || miss=1; done; ((miss)) && echo "$k r:$a-$b"; done; done; }
for try in 1 2; do run "$2" | xargs -r -P3 -L1 sh -c '../venv/bin/python film.py $0 $1 864x1536 10 >> $OUTD/log_$0.txt 2>&1'; done
echo total $(ls $OUTD/c*/*.png | wc -l) missing: $(run "$2" | wc -l) errors: $(cat $OUTD/log_*.txt | grep -c Traceback); true
