from PIL import Image
import os
L='/tmp/claude-0/s/635344577639/scratchpad/'
def th(im,out):
    im=im.convert('RGBA'); im=im.crop(im.getbbox()); im.thumbnail((190,152),Image.LANCZOS); im.save(out,quality=88)
for s in('comic','anime','story','paper'): th(Image.open(f'{L}lab/fr/{s}/0.png'),f'{L}proto/spr/t-{s}.webp')
im=Image.open(f'{L}lab/fr/pixel/0.png').convert('RGBA'); im=im.crop(im.getbbox()); im=im.resize((im.width*2,im.height*2),0); im.save(f'{L}proto/spr/t-pixel.webp',lossless=True)
for s in('real','toon'):
    p=f'{L}bl/spr2/{s}_0_0.png'; th(Image.open(p),f'{L}proto/spr/t-{s}.webp')
f=Image.open(f'{L}game/docs/img/h-foxy.webp'); print(f.size)
