# python3 -I tools/test/sheet.py out.jpg cols width img img …
import sys
from PIL import Image
o,c,w,*f=sys.argv[1:]; c=int(c); w=int(w); L=[Image.open(x).convert('RGB') for x in f]; L=[i.resize((w,round(i.height*w/i.width))) for i in L]; h=max(i.height for i in L); r=(len(L)+c-1)//c; S=Image.new('RGB',(c*w,r*h)); [S.paste(i,((k%c)*w,(k//c)*h)) for k,i in enumerate(L)]; S.save(o,quality=84)
