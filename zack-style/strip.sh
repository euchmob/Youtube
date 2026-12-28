# strip.sh out shot step : פס פריימים מתוך הטיוטה
cd /tmp/claude-0/s/556634776287/scratchpad/prv/an; a=""; n=0; for x in $(ls c$2/*.png | awk "NR%$3==1"); do a="$a -i $x"; n=$((n+1)); done; ffmpeg -v error -y $a -filter_complex "hstack=$n,scale='min(iw,2400)':-1" ../$1
