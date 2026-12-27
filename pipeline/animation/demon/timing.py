"""Script -> word timings. Without a voice-over, times are estimated.
With one: put [[start,end],...] (one per script word) in vo_words.json and re-run."""
import json,os,re
S=["Why does everyone the Anomaly infects see Pavi and Nisha as demons?",
"In episode six, a whole ward attacked them, and they all saw the same red eyes and claws.",
"But the Anomaly feeds on your own fears, so why would strangers all fear the same two girls?",
"Then the finale showed us where it came from.",
"One night, their parents tried to sneak away with Pavi and leave Nisha behind.",
"Nisha caught them, and she got so scared that her fear came out as the Anomaly.",
"So here's my theory. What if it's still carrying her fear?",
"If your own parents ran from you at night, you'd probably think you were the monster.",
"So maybe that demon is what Nisha thinks her parents saw when they looked at her.",
"And Pavi gets the same face, because she's her twin.",
"Now the sisters have split up, and Nisha still hasn't let that fear go.",
"So what does she become, the next time someone looks at her and sees a demon?"]
TOTAL=56.5
w=[];t=.08
for i,s in enumerate(S):
    for j,x in enumerate(s.split()):
        d=.13+.042*len(re.sub(r'\W','',x));w.append(dict(s=i,j=j,w=x,a=t,b=t+d));t+=d
        t+=.30 if x[-1] in '.?' else .15 if x[-1]==',' else 0
k=(TOTAL-.35)/w[-1]['b']
for x in w:x['a']*=k;x['b']*=k
end=TOTAL
if os.path.exists('vo_words.json'):
    v=json.load(open('vo_words.json'));assert len(v)==len(w)
    for x,(a,b) in zip(w,v):x['a'],x['b']=a,b
    end=w[-1]['b']+.3
json.dump(dict(words=w,end=end),open('timing.json','w'));open('timing.js','w').write('window.TM='+json.dumps(dict(words=w,end=end)))
print(len(w),'words',round(end,2),'s')
