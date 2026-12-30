import re,json,numpy as np,subprocess
from pocketsphinx import Decoder
T=[(0,4.32,'N',"This man is about to sneeze so hard, his eye fills with blood."),(4.32,4.4,'M',"Wait, what? No I'm... ah... ah... ACHOO!"),(8.72,5.36,'N',"Too late. Pressure in your head just spiked, and slammed into the tiny blood vessels on your eye."),(14.08,1.92,'M',"But those are strong, right?"),(16,2.64,'N',"Thinner than a hair. And one just popped."),(18.64,1.76,'M',"Then why isn't it dripping out?!"),(20.4,3.52,'N',"It's trapped under a clear layer, like ketchup under plastic wrap."),(23.92,3.12,'M',"Ew! So it'll turn purple, like a bruise?"),(27.04,4.88,'N',"Nope. Oxygen from the air leaks right through that layer, and keeps the blood bright red."),(31.92,1.44,'M',"Am I going blind?!"),(33.36,4.72,'N',"No. It usually doesn't even hurt. And in about two weeks, your body cleans it all up."),(38.08,4.48,'M',"Oh, thank goodness. So I just can't... ah... ah..."),(42.56,1.12,'N',"Oh no.")]
a=np.frombuffer(subprocess.run("ffmpeg -loglevel error -i vo.wav -ar 16000 -ac 1 -f s16le -".split(),capture_output=True).stdout,np.int16)
d=Decoder(samprate=16000,loglevel='FATAL')
for w,p in [('achoo','AA CH UW'),("it'll",'IH T AH L'),('ew','IY UW'),('spiked','S P AY K T'),('ketchup','K EH CH AH P')]:
    try:d.add_word(w,p,True)
    except Exception as e:print(w,e)
out=[]
for i,(s,l,sp,t) in enumerate(T):
    ws=t.split();cl=[re.sub(r"[^a-z']","",w.lower()) for w in ws]
    seg=a[int(s*16000):int((s+l)*16000)]
    try:
        d.set_align_text(' '.join(cl));d.start_utt();d.process_raw(seg.tobytes(),full_utt=True);d.end_utt()
        g=[(x.word,x.start_frame/100,x.end_frame/100) for x in d.seg() if x.word[0] not in '<[']
        assert len(g)==len(ws),len(g)
    except Exception as e: print('FAIL',i,e);g=[(w,l*k/len(ws),l*(k+1)/len(ws)) for k,w in enumerate(cl)]
    for w,(q,b,e) in zip(ws,g): out.append(dict(w=w,s=round(s+b,2),e=round(s+e,2),sp=sp,t=i))
    print(i,sp,' '.join(f"{o['w']}@{o['s']}-{o['e']}" for o in out if o['t']==i))
json.dump(out,open('words0.json','w'))
