cd /tmp/claude-0/s/635344577639/scratchpad/bl; mkdir -p spr2
one(){ yaws='[0,45,90,135,180,225,270,315]' nice -n 10 ./v/bin/python fox3d.py kind=$1 out=spr2/$1_$2_%.png size=512 spp=16 q=0.7 draw=$2 el=38 ht=$3 gz=$4; }
(one toon 0 -15 .3; one toon 1 -15 .3) & (one real 0 -14 .2; one real 1 -14 .2) & wait; echo SPRITES
nice -n 10 ./v/bin/python fox3d.py kind=toon out=big/toon_0.png size=900 spp=32 q=1.0 el=16; echo ALLDONE
