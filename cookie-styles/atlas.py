import sys,os,glob
from PIL import Image
L='/tmp/claude-0/s/635344577639/scratchpad/'
def bleed(im): # colour under the transparent edge, so that filtering brings no dark rim
    im=im.convert('RGBA'); a=im.getchannel('A'); w,h=im.size; base=Image.new('RGBA',im.size); cur=im
    small=im
    layers=[]
    for i in range(1,6):
        s=im.resize((max(1,w>>i),max(1,h>>i)),Image.BOX); s=s.resize((w,h),Image.BILINEAR); layers.append(s)
    import numpy as np
    A=np.asarray(im).astype('f4'); out=A[...,:3].copy(); al=A[...,3:]/255; have=al.copy()
    acc=out*al; 
    for s in layers:
        S=np.asarray(s).astype('f4'); sa=S[...,3:]/255; k=(1-have)*(sa>.02); acc+=S[...,:3]*k; have=have+k
    rgb=acc/np.maximum(have,1e-3); return Image.fromarray(np.dstack([np.clip(rgb,0,255),A[...,3]]).astype('uint8'),'RGBA')
for s in sys.argv[1:]:
    if s in('real','toon'):
        F=[Image.open(f'{L}bl/spr2/{s}_{d}_{y}.png') for d in(0,1) for y in(0,45,90,135,180,225,270,315)]; cols=4
    else: F=[Image.open(f'{L}lab/fr/{s}/{i}.png') for i in range(30)]; cols=6
    w,h=F[0].size; rows=-(-len(F)//cols); A=Image.new('RGBA',(w*cols,h*rows))
    for i,f in enumerate(F): A.paste(f.convert('RGBA'),(i%cols*w,i//cols*h))
    out=f'{L}proto/spr/{s}.webp'
    if s=='pixel': A.save(out,lossless=True)
    else: bleed(A).save(out,quality=86,method=4,exact=True,alpha_quality=90)
    print(s,A.size,os.path.getsize(out)//1024,'KB')
