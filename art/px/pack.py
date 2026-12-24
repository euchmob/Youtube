# Makes the menu pictures small: few colours, nothing lost after that. python3 pack.py from.png to.webp … (needs Pillow)
import sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
def one(p):
    im = Image.open(p[0]).convert('RGBA').quantize(256, method=Image.Quantize.FASTOCTREE, dither=0).convert('RGBA'); im.save(p[1], 'webp', lossless=True, quality=90, method=5); return p[1]
if __name__ == '__main__':
    a = sys.argv[1:]
    with ProcessPoolExecutor(4) as ex: list(ex.map(one, zip(a[::2], a[1::2])))
