import os,re,json,base64,shutil
L='/tmp/claude-0/s/635344577639/scratchpad/'; S=L+'proto/'; O=L+'page/'
shutil.rmtree(O,ignore_errors=True); os.makedirs(O)
seen=set()
def walk(f):
    f=os.path.normpath(f)
    if f in seen: return
    seen.add(f); t=open(S+f).read()
    for m in re.findall(r"""(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]""",t): walk(os.path.join(os.path.dirname(f),m))
walk('js/lab.js')
for f in seen: os.makedirs(os.path.dirname(O+f),exist_ok=True); shutil.copy(S+f,O+f)
for f in ('js/vendor/three.LICENSE.txt','js/vendor/meshopt.LICENSE.txt','fonts/OFL.txt'): shutil.copy(S+f,O+f) if os.path.isdir(os.path.dirname(O+f)) else (os.makedirs(os.path.dirname(O+f)),shutil.copy(S+f,O+f))
for f in os.listdir(S+'fonts'): shutil.copy(S+'fonts/'+f,O+'fonts/'+f)
shutil.copytree(S+'spr',O+'spr'); os.makedirs(O+'assets'); shutil.copy(S+'assets/index.json',O+'assets/index.json')
for f in os.listdir(S+'assets'):
    if f.endswith(('.pak','.bin')): json.dump({'base64':base64.b64encode(open(S+'assets/'+f,'rb').read()).decode()},open(O+'assets/'+f+'.json','w'))
h=open(S+'index.html').read().replace('<html lang="he" dir="rtl">','<html lang="he" dir="rtl" data-text>')
h=h.replace('</title>\n','</title>\n<meta name="claude:search" content="An interactive style picker for one game character, a fox archer. The same fox stands on a real 3D island in seven looks: comic, anime, storybook gouache, paper cut-out, pixel art, animated film and realistic fur, next to the look the game has now. Pick a style with the buttons, turn the island with a finger, come closer, or see all of them in a row. In Hebrew. Also: art style test, character design, tower defence, 2D characters in a 3D world.">\n',1)
open(O+'index.html','w').write(h)
F=[]
for d,_,fs in os.walk(O):
    for f in fs: p=os.path.join(d,f); F.append((os.path.relpath(p,O),p,os.path.getsize(p)))
json.dump([{'as':a,'path':p} for a,p,_ in F],open(L+'page.json','w')); print(len(F),'files',round(sum(x[2] for x in F)/1e6,1),'MB')
