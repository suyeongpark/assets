"""시패와 현판에 쓰는 글자의 윤곽만 TW-Kai에서 뽑아 web/src/glyph.js에 적는다: python prepare_glyphs.py <TW-Kai.ttf>   fontTools가 필요하다"""
from fontTools.ttLib import TTFont; from fontTools.pens.recordingPen import DecomposingRecordingPen; import json, os, sys
f=TTFont(sys.argv[1]); gs=f.getGlyphSet(); cm=f.getBestCmap(); U=f['head'].unitsPerEm; o={}
for c in '子丑寅卯辰巳午未申酉戌亥報漏閣':
    p=DecomposingRecordingPen(gs); gs[cm[ord(c)]].draw(p); s=''; r=lambda q:f'{round(q[0]*1000/U)} {round(q[1]*1000/U)}'
    for op,a in p.value:
        if op=='moveTo': s+='M'+r(a[0])
        elif op=='lineTo': s+='L'+r(a[0])
        elif op=='qCurveTo':
            a=list(a); 
            for i in range(len(a)-1):
                e=a[-1] if i==len(a)-2 else ((a[i][0]+a[i+1][0])/2,(a[i][1]+a[i+1][1])/2); s+='Q'+r(a[i])+' '+r(e)
        elif op=='closePath': s+='Z'
        else: print(op)
    o[c]=s
print({k:len(v) for k,v in o.items()}); t=f['OS/2']; print(t.sTypoAscender,U)
open(os.path.dirname(os.path.abspath(__file__))+'/web/src/glyph.js','w').write('// 시패와 현판에 쓰는 글자의 윤곽. TW-Kai(전자해서체) © 臺灣 數位發展部, SIL OFL 1.1\nexport default '+json.dumps(o,ensure_ascii=False,separators=(',',':'))+';\n')
