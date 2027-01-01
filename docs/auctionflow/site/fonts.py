# Rebuild the small font files after changing any text: python3 fonts.py <folder with ZenKakuGothicNew-Medium.ttf and -Black.ttf>
import subprocess,sys,os
t=''.join(open(f).read() for f in ('index.html','site.js','scene.js','en/index.html'))+''.join(map(chr,range(32,127)))+'0123456789¥円月年：'
for n,w in (('Medium',500),('Black',900)):
    subprocess.run(['pyftsubset',os.path.join(sys.argv[1],f'ZenKakuGothicNew-{n}.ttf'),'--text='+t,f'--output-file=fonts/zen-{w}.woff2','--flavor=woff2','--layout-features=*'],check=True); print(w,os.path.getsize(f'fonts/zen-{w}.woff2'))
# headings of the Japanese page: Shippori Mincho B1 ExtraBold, Japanese characters only
import re
h=''.join(re.findall(r'<(?:h1|h2|dt)[^>]*>(.*?)</(?:h1|h2|dt)>',open('index.html').read(),re.S)); h=''.join(sorted({c for c in re.sub('<[^>]+>','',h) if ord(c)>0x2000 or c.isdigit()}))
subprocess.run(['pyftsubset',os.path.join(sys.argv[1],'ShipporiMinchoB1-ExtraBold.ttf'),'--text='+h,'--output-file=fonts/mincho-800.woff2','--flavor=woff2','--layout-features=*'],check=True); print('mincho',os.path.getsize('fonts/mincho-800.woff2'))
