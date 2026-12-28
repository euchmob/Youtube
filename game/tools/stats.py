"""Free channel stats, straight from YouTube's public feed (no vidIQ credits). python3 tools/stats.py
Every run saves a snapshot in stats/history.json, so later runs can compare videos at the same age."""
import json,os,re,html,glob,sys,urllib.request
from datetime import datetime,timezone
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));HF=f'{ROOT}/stats/history.json';CH='UCHSFJJ_qGg1mGZRkCFAPGvg'
H=json.load(open(HF)) if os.path.exists(HF) else {'videos':{},'snapshots':[]}
now=datetime.now(timezone.utc)
try:
    x=urllib.request.urlopen(f'https://www.youtube.com/feeds/videos.xml?channel_id={CH}',timeout=30).read().decode();snap={}
    for e in re.findall(r'<entry>.*?</entry>',x,re.S):
        g=lambda p:(re.search(p,e) or [0,''])[1];i=g(r'<yt:videoId>(.*?)<')
        H['videos'][i]={'title':html.unescape(g(r'<title>(.*?)<')),'published':g(r'<published>(.*?)<')};snap[i]=[int(g(r'views="(\d+)"') or 0),int(g(r'count="(\d+)"') or 0)]
    if not snap:raise ValueError('the feed came back empty')
    H['snapshots'].append({'at':now.isoformat(timespec='minutes'),'v':snap});os.makedirs(f'{ROOT}/stats',exist_ok=True);json.dump(H,open(HF,'w'),ensure_ascii=False,indent=0)
except Exception as e:print('WARNING: no fresh numbers, showing the last saved ones:',e)
if not H['snapshots']:sys.exit('nothing saved yet')
T=lambda s:datetime.fromisoformat(s.replace('Z','+00:00'))
def at(i,h): # views at age h hours, between two snapshots at most a day apart around it
    p=[((T(s['at'])-T(H['videos'][i]['published'])).total_seconds()/3600,s['v'][i][0]) for s in H['snapshots'] if i in s['v']];p=[(0,0)]+p
    for (a,x),(b,y) in zip(p,p[1:]):
        if a<=h<=b and b-a<=24:return round(x+(y-x)*(h-a)/max(.01,b-a))
eps={}
for f in sorted(glob.glob(f'{ROOT}/episodes/ep*/episode.json')):
    E=json.load(open(f));n=os.path.basename(os.path.dirname(f));tf=os.path.dirname(f)+'/timing.json';t=list(json.load(open(tf)).values()) if os.path.exists(tf) else [];L=sum(t);w=sum(len(l['text'].split()) for l in E['lines'])
    eps[E.get('youtube') or n]=(n,L,w,len(t),t)
last={};[last.update(s['v']) for s in H['snapshots']]
f=lambda v:'-' if v is None else f'{v:,}'
print(f"{'published':16} {'age':>6} {'views':>7} {'likes%':>6} {'@24h':>7} {'@72h':>7}  title")
for i,v in sorted(H['videos'].items(),key=lambda k:k[1]['published'],reverse=True):
    age=(now-T(v['published'])).total_seconds()/3600;a,b=last.get(i,[0,0]);tag=f"[{eps[i][0]}] " if i in eps else ''
    print(f"{v['published'][:16]} {f'{age:.0f}h' if age<72 else f'{age/24:.0f}d':>6} {a:>7,} {100*b/max(1,a):>5.1f}% {f(at(i,24)):>7} {f(at(i,72)):>7}  {tag}{v['title'][:60]}")
old=sorted(last[i][0] for i,v in H['videos'].items() if i in last and (now-T(v['published'])).days>=7)
if old:print(f'\nmedian of videos older than 7 days: {old[len(old)//2]:,} views')
print('\nhow our episodes were cut:')
for i,(n,L,w,c,t) in eps.items():
    if L:print(f"{n}: {L:.1f}s, {w} words = {w/L*60:.0f} words/min, {c} shots = {c/L*60:.0f} cuts/min, first cut at {t[0]:.1f}s, longest shot {max(t):.1f}s, views {f(last.get(i,[None])[0])}")
