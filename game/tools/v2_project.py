"""Lays an episode out as a self-contained v2 project, so later edits don't render the game again.
python3 tools/v2_project.py ep02 <frames dir>   → ../videos/ep02   (run again after re-rendering a shot; only newer shots are packed)
Inside it, rebuild the video with the command in .v2/config.json ("assemble")."""
import sys,os,json,glob,shutil,subprocess
from concurrent.futures import ThreadPoolExecutor
ep,frames=sys.argv[1:3];G=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));P=f'{os.path.dirname(G)}/videos/{ep}';src=f'{G}/episodes/{ep}'
for d in ('src/tools','src/fonts',f'src/episodes/{ep}','assets/imported','assets/generated/shots','out'):os.makedirs(f'{P}/{d}',exist_ok=True)
def put(a,b):
    if os.path.exists(b):os.remove(b)
    shutil.copyfile(a,b)
put(f'{G}/tools/make_video.py',f'{P}/src/tools/make_video.py')
for f in glob.glob(f'{G}/fonts/*.ttf'):put(f,f'{P}/src/fonts/{os.path.basename(f)}')
new=not os.path.exists(f'{P}/src/episodes/{ep}/episode.json')
for f in ('episode.json','shots.js','timing.json'): # after the first time the project's own copy is the one being edited
    if os.path.exists(f'{src}/{f}') and (new or f=='shots.js'):put(f'{src}/{f}',f'{P}/src/episodes/{ep}/{f}')
if new:put(f'{src}/voice.mp3',f'{P}/assets/imported/voice.mp3')
E=json.load(open(f'{P}/src/episodes/{ep}/episode.json'))
def pack(i):
    j=sorted(glob.glob(f'{frames}/{i}/[0-9]*.jpg'));o=f'{P}/assets/generated/shots/{i}.mp4'
    if not j or os.path.exists(o) and os.path.getmtime(o)>max(map(os.path.getmtime,j)):return
    subprocess.run(['ffmpeg','-y','-v','error','-framerate','30','-i',f'{frames}/{i}/%04d.jpg','-c:v','libx264','-preset','fast','-crf','13','-pix_fmt','yuv420p','-threads','2',o],check=True);return i
with ThreadPoolExecutor(2) as x:print('packed:',[i for i in x.map(pack,dict.fromkeys(l['shot'] for l in E['lines'])) if i])
if not os.path.exists(f'{P}/README.md'):open(f'{P}/README.md','w').write(f"# {E['title']}\n\nEpisode {int(ep[2:])} of The Empty World: a game where the top comment of every video gets added.\nThe shots are filmed inside the game. The cuts, captions, music and sound are made by `src/tools/make_video.py` from `src/episodes/{ep}/episode.json`.\n")
print(P);print('assemble:',f'python3 src/tools/make_video.py {ep} assets/generated/shots out/{ep}.mp4 assets/imported/voice.mp3')
