"""align.py wav text.txt out.json : תזמון מדויק לכל מילה (forced alignment)"""
import sys,json,re,wave
from pocketsphinx import Decoder,Config
w=wave.open(sys.argv[1]);raw=w.readframes(w.getnframes());txt=open(sys.argv[2]).read();T=re.findall(r"[A-Za-z][A-Za-z'\-]*",txt);n=[t.lower().replace('-',' ') for t in T]
d=Decoder(samprate=16000,bestpath=False,beam=1e-80,wbeam=1e-60,pbeam=1e-80);EXTRA={'misfiring':'M IH S F AY ER IH NG'};[d.add_word(w_,ph) for w_,ph in EXTRA.items() if d.lookup_word(w_) is None and w_ in n];miss=[x for t in n for x in t.split() if d.lookup_word(x) is None];print('missing',miss)
d.set_align_text(' '.join(n));d.start_utt();d.process_raw(raw,full_utt=True);d.end_utt()
S=[(re.sub(r'\(\d+\)','',s.word),s.start_frame/100,(s.end_frame+1)/100) for s in d.seg() if not s.word.startswith('<') and not s.word.startswith('[')]
print(len(S),sum(len(x.split()) for x in n));out=[];k=0
for t,x in zip(T,n): c=len(x.split());out.append([t,S[k][1],S[k+c-1][2]]);k+=c
json.dump(out,open(sys.argv[3],'w'));print(out[:14])
