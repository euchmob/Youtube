# אחרי שהרינדור הנוכחי נגמר: משלים חסרים, ואז מרנדר 10 פריימים נוספים בסוף כל שוט שהקריינות קובעת את אורכו
S=/tmp/claude-0/s/556634776287/scratchpad; cd $S/cramp; export OUTD=$S/fin/ OMP_NUM_THREADS=1 TBB_NUM_THREADS=1
while pgrep -f "film.py .*/4 864x1536" >/dev/null; do sleep 15; done
bash full.sh
for k in 1 2 3 4 5 6 7 8 9 10a 11; do n=$(python3 -c "import json;print(json.load(open('frames.json'))['$k'])"); for a in 0 5; do echo "$k r:$((n+a))-$((n+a+5))"; done; done | xargs -P3 -L1 sh -c '../venv/bin/python film.py $0 $1 864x1536 10 >> $OUTD/log_extra.txt 2>&1'
echo total $(ls $OUTD/c*/*.png | wc -l); grep -c Traceback $OUTD/log_extra.txt
