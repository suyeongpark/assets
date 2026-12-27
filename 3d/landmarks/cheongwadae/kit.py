"""청와대 모델의 공통 부품: 무늬(청기와, 화강석, 단청, 창호, 양탄자), 재질, 조각 모으기, 기와지붕, 공포, 난간. cheongwadae.py 와 다른 스크립트가 함께 쓴다.
기와지붕의 곡면 식과 머리초를 그리는 순서는 구인사와 경복궁의 kit.py 에서 가져와 고쳤다. 그림은 모두 여기서 새로 그린다. 실제 건물의 벽화, 휘장, 천장 그림을 베낀 것은 없다."""
import os, sys
import numpy as np
from math import pi, cos, sin, ceil, hypot, atan2, sqrt
from PIL import Image, ImageDraw, ImageFont
A = lambda *p: np.array(p, float)

# ───────────────────────────── 1. 무늬 판
C = dict(turq=(44, 122, 108), deep=(18, 62, 58), dark=(26, 38, 38), leaf=(80, 152, 108), red=(122, 34, 28), verm=(190, 72, 44), wine=(88, 24, 26), blue=(34, 62, 146), sky=(104, 158, 206), white=(226, 224, 216), pink=(222, 146, 136), ochre=(214, 160, 62), gold=(206, 160, 66), goldd=(134, 92, 32), black=(20, 19, 20), brown=(70, 38, 28), cream=(230, 216, 184), paper=(232, 228, 214),
         tile=(66, 68, 74), tiled=(42, 43, 48), bluetile=(38, 84, 98), bluetiled=(14, 40, 50), gran=(196, 192, 183), grand=(132, 129, 122), granl=(216, 213, 205), granm=(170, 166, 158), wood=(160, 96, 48), woodd=(104, 58, 30), woodl=(196, 134, 74), glass=(34, 42, 46), iron=(34, 35, 37), brass=(182, 142, 70), mint=(150, 206, 180), plaster=(228, 225, 216), bronze=(62, 54, 44), copper=(96, 128, 112), copperd=(58, 84, 74), carpet=(152, 26, 32), carpetd=(112, 16, 24), brick=(176, 112, 94), hallw=(222, 217, 204), slat=(214, 206, 188), lamp=(240, 232, 210), ivory=(214, 206, 192), ivoryd=(176, 166, 146), sand=(196, 178, 146), rust=(150, 92, 62))
AW = 2048; SS = 2; REG = {}
atlas = Image.new('RGB', (AW*SS, AW*SS), C['dark']); D = ImageDraw.Draw(atlas); rg = np.random.default_rng(3)
FONT = os.environ.get('SIGN_FONT') or sys.exit('SIGN_FONT 에 현판 글씨용 글꼴(OFL, NotoSerifCJKkr-Bold.otf) 경로를 넣어 주세요. README 참고')
col = lambda c: C[c] if isinstance(c, str) else c
def region(n, x, y, w, h, bg=None):
    REG[n] = (x, y, w, h); P = lambda px, py: ((x+px)*SS, (y+py)*SS)
    if bg: D.rectangle([*P(0, 0), *P(w, h)], fill=col(bg))
    return P
def rect(P, a, b, c, d, f, o=None, w=0): D.rectangle([*P(a, b), *P(c, d)], fill=col(f) if f else None, outline=col(o) if o else None, width=int(w*SS))
def disc(P, x, y, r, f, r2=None): r2 = r2 or r; D.ellipse([*P(x-r, y-r2), *P(x+r, y+r2)], fill=col(f))
def line(P, pts, f, w): D.line([P(*p) for p in pts], fill=col(f), width=max(1, int(w*SS)), joint='curve')
def poly(P, pts, f): D.polygon([P(*p) for p in pts], fill=col(f))
for i, n in enumerate(C): region('c_'+n, (i % 32)*64, (i//32)*64, 64, 64, n)

def flower(P, x, y, r, petals=8, cols=('red', 'white', 'pink', 'verm', 'ochre'), bg=None):      # 연꽃 매듭: 꽃잎을 바깥부터 겹쳐 그린다
    if bg: disc(P, x, y, r, bg)
    for k, (q, s) in enumerate(((.62, .36), (.60, .29), (.56, .21), (.40, .15))):
        for i in range(petals): a = (i+.5*(k == 3))/petals*2*pi; disc(P, x+cos(a)*r*q, y+sin(a)*r*q, r*s, cols[k])
    disc(P, x, y, r*.24, cols[4]); disc(P, x, y, r*.12, cols[0])
def curl(P, x, y, r, c, w, a0=0., s=1, turns=1.3): line(P, [(x+r*(1-t*.82)*cos(a0+s*t*turns*2*pi), y+r*(1-t*.82)*sin(a0+s*t*turns*2*pi)) for t in np.linspace(0, 1, 22)], c, w)
def vines(P, x0, y0, x1, y1, n, r, cols=('leaf', 'sky', 'verm', 'ochre'), w=3):
    for i in range(n):
        t = (i+.5)/n; x = x0+(x1-x0)*t; y = (y0+y1)/2+(y1-y0)*.18*(1 if i % 2 else -1); curl(P, x, y, r, cols[i % len(cols)], w, a0=i*1.3, s=1 if i % 2 else -1); curl(P, x+r*.9, y+r*.5*(1 if i % 2 else -1), r*.5, cols[(i+1) % len(cols)], w*.8, a0=i, s=-1 if i % 2 else 1)

GREEN = dict(bg='granl', bg2='granl', edge='leaf', st=(('black', 0, .03), ('leaf', .03, .07), ('white', .07, .085), ('blue', .085, .13), ('white', .13, .145), ('red', .145, .18)), chev=(('dark', .92, .05), ('white', .88, .045), ('blue', .83, .05), ('sky', .79, .04), ('white', .76, .03), ('verm', .70, .06), ('leaf', .66, .04), ('mint', .63, .03), ('white', .60, .03), ('deep', .55, .05)), r=('leaf', 'sky', 'turq'))
OLD = dict(GREEN, bg='turq', bg2='deep', r=('blue', 'sky', 'leaf'))
def beam(n, x, y, w, h, e, S=GREEN, mid=True):
    """들보 단청: 양 끝의 머리초(띠, 휘, 연꽃). 가운데는 비우거나 넝쿨"""
    P = region(n, x, y, w, h, S['bg']); rect(P, 0, 0, w, h*.07, S['edge']); rect(P, 0, h*.93, w, h, S['edge'])
    for flip in (False, True):
        X = lambda u: (w-u*e) if flip else u*e
        for c, a, b in S['st']: p, q = sorted((X(a), X(b))); rect(P, p, 0, q, h, c)
        for c, a, t in S['chev']:
            v = np.linspace(0, 1, 25); a -= .07; poly(P, [(X(a+.07*abs(sin(k*pi*2))), k*h) for k in v]+[(X(a+t+.07*abs(sin(k*pi*2))), k*h) for k in v[::-1]], c)
        r = h*.42
        for q, c in zip((1.18, 1.08, .98), S['r']): disc(P, X(.33), h/2, r*q*1.25, c, r*q)
        flower(P, X(.33), h/2, r*.86, 8, bg='deep', cols=('leaf', 'white', 'mint', 'verm', 'ochre') if S is GREEN else ('red', 'white', 'pink', 'verm', 'ochre')); [flower(P, X(.50), h*t, r*.33, 6, bg='blue') for t in (.26, .74)]
    if mid: rect(P, e+8, h*.2, w-e-8, h*.78, S['bg2']); vines(P, e+16, h*.2, w-e-16, h*.78, max(2, int((w-2*e)/(h*.62))), h*.2, w=h*.03+1)
beam('beam', 0, 128, 1024, 120, 280, mid=False); beam('beam2', 0, 252, 1024, 72, 200, mid=False); beam('obeam', 1024, 128, 1024, 120, 280, OLD)
P = region('sbeam', 1024, 252, 1024, 72, 'gran')      # 돌보: 얕게 파낸 네모 칸
for i in range(8): rect(P, i*128+8, 12, i*128+120, 60, 'granm'); rect(P, i*128+12, 17, i*128+120, 60, 'granl'); rect(P, i*128+14, 19, i*128+117, 57, 'gran')
def bitsal(n, x, y, w, h, frame, glass, bar, s=20, k=.16, top=0., low=0., edge='grand', dot=None):
    """솟을빗꽃살 창 한 짝: 세 방향의 살이 만나는 자리마다 꽃"""
    P = region(n, x, y, w, h, frame); m = 8; t, b = h*top+m, h*(1-low)-m; rect(P, m-2, t-2, w-m+2, b+2, edge); rect(P, m, t, w-m, b, glass); im = Image.new('L', (int((w-2*m)*SS), int((b-t)*SS)), 0); q = ImageDraw.Draw(im); W, H = im.size; S = s*SS
    for u in np.arange(-H, W+H, S): q.line([(u, 0), (u+H*.577, H)], fill=255, width=int(S*k)); q.line([(u, H), (u+H*.577, 0)], fill=255, width=int(S*k))
    for u in np.arange(0, W+1, S/2): q.line([(u, 0), (u, H)], fill=255, width=int(S*k*.8))
    for j, v in enumerate(np.arange(0, H, S*.866)): [q.ellipse([u-S*.2, v-S*.2, u+S*.2, v+S*.2], fill=255) for u in np.arange((j % 2)*S/2, W+1, S)]
    atlas.paste(Image.new('RGB', im.size, col(bar)), tuple(int(v) for v in P(m, t)), im)
    if dot: [disc(P, m+u, t+v, s*.11, dot) for j, v in enumerate(np.arange(0, b-t, s*.866)) for u in np.arange((j % 2)*s/2, w-2*m+1, s) if u < w-2*m-2]
    if low: rect(P, m, b+8, w-m, h-m, edge); rect(P, m+3, b+11, w-m-3, h-m-3, frame)
    rect(P, 0, 0, w, h, None, edge, 1.5)
bitsal('bit', 0, 328, 128, 250, 'slat', (70, 66, 58), 'slat', 21, dot='ivoryd'); bitsal('bitt', 132, 328, 256, 80, 'slat', (70, 66, 58), 'slat', 18); bitsal('bitw', 392, 328, 128, 250, 'slat', (66, 64, 58), 'slat', 21, low=.24, dot='ivoryd'); bitsal('bitg', 524, 328, 128, 250, 'turq', 'paper', 'leaf', 20, low=.26, dot='verm')
def ddi(n, x, y, w, h, frame, paper, low=.26, kyo=False, bands=((0, .16), (.36, .52), (.80, .96))):      # 띠살문: 세로살과 세 군데의 가로 띠. kyo면 네모 교살
    P = region(n, x, y, w, h, frame); m = 7; b = h*(1-low)-3; rect(P, m, m, w-m, b, paper); k = 7
    if kyo: [line(P, [(m+(w-2*m)*i/8, m), (m+(w-2*m)*i/8, b)], frame, 2) for i in range(1, 8)]; n_ = int((b-m)/((w-2*m)/8)); [line(P, [(m, m+(b-m)*j/n_), (w-m, m+(b-m)*j/n_)], frame, 2) for j in range(1, n_)]
    else:
        [line(P, [(m+(w-2*m)*i/k, m), (m+(w-2*m)*i/k, b)], frame, 2) for i in range(1, k)]
        for a, c in bands: [line(P, [(m, m+(b-m)*(a+(c-a)*j/4)), (w-m, m+(b-m)*(a+(c-a)*j/4))], frame, 2) for j in range(5)]
    if low: rect(P, m, b+7, w-m, h-m, 'woodd' if frame != 'turq' else 'deep'); rect(P, m+2, b+9, w-m-2, h-m-2, frame)
    rect(P, 0, 0, w, h, None, 'brown', 1.6)
ddi('ddi', 656, 328, 110, 250, 'wood', 'paper'); ddi('kyo', 770, 328, 110, 250, 'wood', 'paper', kyo=True); ddi('ddid', 884, 328, 110, 250, 'woodd', 'paper'); ddi('kyod', 998, 328, 110, 160, 'woodd', 'paper', 0., True); ddi('ddig', 1112, 328, 110, 250, 'turq', 'paper')
P = region('bulbal', 998, 492, 110, 86, 'woodd'); rect(P, 6, 6, 104, 80, 'paper'); poly(P, [(55+34*cos(a+pi/8), 43+34*sin(a+pi/8)) for a in np.arange(8)/8*2*pi], 'woodd'); poly(P, [(55+30*cos(a+pi/8), 43+30*sin(a+pi/8)) for a in np.arange(8)/8*2*pi], 'paper'); [line(P, [(28+i*9, 18), (28+i*9, 68)], 'woodd', 2) for i in range(7)]; [line(P, [(26, 25+i*9), (84, 25+i*9)], 'woodd', 2) for i in range(5)]
P = region('gdoor', 1226, 328, 128, 250, 'bronze')      # 유리문 한 짝: 청동 틀과 놋쇠 손잡이, 아래 판의 새 무늬
rect(P, 7, 7, 121, 188, (44, 50, 50)); rect(P, 9, 9, 119, 186, (56, 64, 62)); rect(P, 7, 196, 121, 243, 'brass'); rect(P, 10, 199, 118, 240, 'bronze'); [curl(P, 34+i*20, 219, 9, 'brass', 2, i*1.2, 1 if i % 2 else -1) for i in range(4)]; rect(P, 108, 104, 115, 150, 'brass')
for k in range(3): line(P, [(9, 40+k*0), (119, 40)], 'bronze', 2)
P = region('wdoor', 1358, 328, 128, 250, 'woodd')      # 안쪽의 닫힌 나무 문
for a, b in ((14, 92), (104, 150), (162, 236)): rect(P, 12, a, 60, b, 'brown'); rect(P, 15, a+3, 60, b, 'wood'); rect(P, 68, a, 116, b, 'brown'); rect(P, 71, a+3, 116, b, 'wood'); [curl(P, x, (a+b)/2, 10, 'woodl', 2, x) for x in (37, 93)]
rect(P, 63, 0, 65, 250, 'brown'); disc(P, 58, 128, 3.5, 'brass'); disc(P, 70, 128, 3.5, 'brass')
def panel(n, x, y, w, h, bg='plaster', frame='wood'): P = region(n, x, y, w, h, frame); rect(P, 6, 6, w-6, h-6, 'brown'); rect(P, 8, 8, w-8, h-8, bg); return P
panel('wall', 1490, 328, 128, 122); panel('walld', 1490, 454, 128, 124, 'plaster', 'woodd'); panel('hwall', 1622, 328, 200, 250, 'hallw', 'wood')
P = region('wain', 1826, 328, 200, 122, 'wood'); [(rect(P, 8+i*64, 12, 62+i*64, 110, 'woodd'), rect(P, 11+i*64, 15, 62+i*64, 110, 'woodl'), rect(P, 14+i*64, 18, 58+i*64, 106, 'wood')) for i in range(3)]
P = region('coffer', 1826, 454, 124, 124, 'woodd'); rect(P, 7, 7, 117, 117, 'wood'); rect(P, 15, 15, 109, 109, 'brown'); rect(P, 17, 17, 107, 107, (186, 116, 98))
P = region('soffit', 0, 582, 256, 128, 'gran'); [rect(P, 8+i*64, 12, 56+i*64, 116, 'granm') for i in range(4)]; [rect(P, 11+i*64, 15, 56+i*64, 116, 'granl') for i in range(4)]
P = region('ceil', 260, 582, 128, 128, 'turq'); rect(P, 11, 11, 117, 117, 'verm'); rect(P, 14, 14, 114, 114, 'deep'); flower(P, 64, 64, 44, 8, ('leaf', 'white', 'mint', 'sky', 'ochre'), 'turq'); [curl(P, 64+a*37, 64+b*37, 9, 'leaf', 3, a+b) for a in (-1, 1) for b in (-1, 1)]
P = region('flower', 392, 582, 60, 60, 'deep'); flower(P, 30, 30, 30, 8, ('white', 'leaf', 'white', 'verm', 'ochre'), 'dark')
P = region('flyend', 456, 582, 60, 60, 'white'); rect(P, 5, 5, 55, 55, 'turq'); flower(P, 30, 30, 23, 4, ('white', 'white', 'leaf', 'white', 'verm'), 'deep')
P = region('wend', 520, 582, 60, 60, 'woodl'); [disc(P, 30, 30, r, tuple(int(v*k) for v in C['wood'])) for r, k in ((27, 1.0), (22, 1.14), (16, 1.0), (10, 1.12), (4, .9))]
P = region('send', 584, 582, 60, 60, 'granl'); rect(P, 5, 5, 55, 55, 'gran'); disc(P, 30, 30, 18, 'granm'); disc(P, 30, 30, 15, 'granl'); flower(P, 30, 30, 13, 6, ('gran', 'granm', 'gran', 'grand', 'granl'))
for n, x, a, b in (('disc', 648, 'tile', 'tiled'), ('bdisc', 712, 'bluetile', 'bluetiled')):
    P = region(n, x, 582, 60, 60, a); [disc(P, 30, 30, r, tuple(int(v*k) for v in C[a])) for r, k in ((29, 1.3), (24, .75), (21, 1.15))]; flower(P, 30, 30, 17, 8, (b, a, b, a, a))
for n, x, a, b in (('drip', 776, 'tile', 'tiled'), ('bdrip', 876, 'bluetile', 'bluetiled')):
    P = region(n, x, 582, 96, 60, a); rect(P, 3, 4, 93, 56, None, tuple(int(v*1.35) for v in C[a]), 3); [curl(P, 18+i*20, 32, 10, b, 3, i) for i in range(4)]
def raft(n, y, bg, bands, x=392): P = region(n, x, y, 252, 30, bg); [rect(P, a, 0, b, 30, c) for a, b, c in bands]
raft('rafter', 646, 'granl', ((0, 150, 'granl'), (150, 158, 'white'), (158, 174, 'blue'), (174, 180, 'white'), (180, 200, 'verm'), (200, 206, 'white'), (206, 224, 'leaf'), (224, 230, 'black'), (230, 252, 'turq'))); raft('fly', 680, 'granl', ((0, 170, 'granl'), (170, 178, 'white'), (178, 200, 'verm'), (200, 206, 'white'), (206, 252, 'leaf')))
raft('srafter', 646, 'gran', ((0, 200, 'gran'), (200, 252, 'granl')), 648); raft('wrafter', 680, 'wood', ((0, 252, 'wood'), (170, 252, 'woodl')), 648); raft('orafter', 646, 'turq', ((0, 146, 'turq'), (150, 158, 'white'), (158, 174, 'blue'), (174, 180, 'white'), (180, 200, 'verm'), (206, 224, 'leaf'), (224, 230, 'black'), (230, 252, 'verm')), 904)
def arm(n, x, a, b, c, w=5): P = region(n, x, 714, 200, 72, a); rect(P, 0, 0, 200, 72, None, b, 6); rect(P, 9, 9, 191, 63, None, 'white' if n[0] != 's' else 'granm', 2); [curl(P, 34+i*44, 36, 19, c[i % len(c)], w, i*1.4) for i in range(4)]
arm('arm', 0, 'turq', 'leaf', ('white', 'verm')); arm('sarm', 204, 'gran', 'granl', ('granm', 'granm'), 4); arm('warm', 408, 'wood', 'woodl', ('woodd', 'woodd'), 4)
def eave(n, x, y, bg, a, b, e1, e2): P = region(n, x, y, 256, 64, bg); [(rect(P, i*16+3, 0, i*16+11, 40, a), rect(P, i*16+3, 30, i*16+11, 36, e1), rect(P, i*16+4, 44, i*16+12, 60, b), rect(P, i*16+4, 56, i*16+12, 60, e2)) for i in range(16)]      # 먼 지붕의 처마 밑: 서까래와 부연을 한 장에
eave('eave', 612, 718, 'deep', 'granl', 'granl', 'verm', 'leaf'); eave('seave', 872, 718, 'grand', 'gran', 'gran', 'granl', 'granl'); eave('weave', 1132, 718, 'brown', 'wood', 'woodl', 'wood', 'woodl'); eave('oeave', 1392, 718, 'deep', 'turq', 'leaf', 'verm', 'white')
def gongpo(n, x, bg, c, d, e): P = region(n, x, 790, 256, 96, bg); [([rect(P, i*64+22-k*7, 78-k*24, i*64+42+k*7, 90-k*24, c[k]) for k in range(4)], rect(P, i*64+27, 10, i*64+37, 92, d), disc(P, i*64+64 if i < 3 else 0, 56, 12, e), disc(P, i*64+64 if i < 3 else 0, 56, 7, bg)) for i in range(4)]      # 먼 공포 띠
gongpo('gongpo', 0, 'deep', ('verm', 'leaf', 'sky', 'leaf'), 'turq', 'mint'); gongpo('sgongpo', 260, 'grand', ('gran', 'granl', 'gran', 'granl'), 'gran', 'granm'); gongpo('wgongpo', 520, 'plaster', ('wood', 'woodl', 'wood', 'woodl'), 'wood', 'plaster')
P = region('pobyeok', 780, 790, 128, 128, 'deep'); disc(P, 64, 74, 41, 'leaf'); disc(P, 64, 74, 37, 'deep'); disc(P, 64, 74, 32, 'turq'); flower(P, 64, 74, 28, 8, bg='blue', cols=('mint', 'leaf', 'cream', 'verm', 'ochre')); [curl(P, 64+s*46, 28, 13, 'leaf', 4, 1, s) for s in (-1, 1)]
P = region('spo', 912, 790, 128, 128, 'granm'); disc(P, 64, 74, 38, 'grand'); disc(P, 64, 74, 34, 'gran'); flower(P, 64, 74, 26, 8, ('granm', 'gran', 'granm', 'grand', 'granl')); P = region('wpo', 1044, 790, 128, 128, 'plaster'); rect(P, 0, 0, 128, 8, 'wood')
def gable(n, x, bg, fl, rim, line_=None):      # 합각: 벽돌 바탕 한가운데 새로 그린 둥근 꽃 무늬
    P = region(n, x, 922, 400, 200, bg)
    for j in range(25 if line_ else 0):
        for i in range(21-(j % 2 == 0)): k = rg.uniform(.88, 1.1); rect(P, max(0, i*20-(j % 2)*10+1), j*8+1, min(400, i*20+18-(j % 2)*10), j*8+7, tuple(int(v*k) for v in col(line_)))
    disc(P, 200, 118, 50, rim); disc(P, 200, 118, 45, bg); disc(P, 200, 118, 41, rim); disc(P, 200, 118, 37, bg); flower(P, 200, 118, 33, 8, fl)
    for i in range(16): a = i/16*2*pi; disc(P, 200+cos(a)*45.5, 118+sin(a)*45.5, 2.2, fl[0])
gable('gable', 0, 'deep', ('leaf', 'white', 'mint', 'verm', 'ochre'), 'leaf', 'turq'); gable('sgable', 404, (150, 96, 82), ('granl', 'gran', 'granl', 'gran', 'granl'), 'gran', 'brick'); gable('wgable', 808, 'plaster', ('plaster', 'granl', 'plaster', 'granl', 'plaster'), 'granl')
P = region('railw', 1212, 922, 256, 64, 'grand'); rect(P, 0, 0, 256, 11, 'granl'); rect(P, 0, 50, 256, 64, 'gran'); [disc(P, i*32+16, 32, 9, 'granl', 22) for i in range(8)]      # 먼 돌난간
P = region('railb', 1212, 990, 256, 64, 'gran'); [(rect(P, i*64+6, 12, i*64+58, 54, 'grand'), rect(P, i*64+9, 15, i*64+58, 54, 'granl'), rect(P, i*64+14, 22, i*64+52, 48, 'granm')) for i in range(4)]
P = region('mullion', 1472, 922, 256, 128, 'bronze'); [rect(P, 3+i*64, 4, 61+i*64, 124, (46, 54, 56)) for i in range(4)]
P = region('ybwin', 1732, 922, 256, 128, 'bronze'); [(rect(P, 4+i*64, 5, 60+i*64, 122, (74, 74, 66)), [line(P, [(4+i*64+k*14, 5), (4+i*64+k*14, 122)], 'brass', 1) for k in range(1, 4)]) for i in range(4)]
def sign(n, x, y, w, h, text, fg='granl', bg='black', edge='woodd', px=None):
    P = region(n, x, y, w, h, edge); rect(P, 6, 6, w-6, h-6, bg); k = len(text); px = px or min((w-34)/k*1.02, (h-22)*.98); f = ImageFont.truetype(FONT, int(px*SS))
    for i, ch in enumerate(text): D.text(P(w/2+(i-(k-1)/2)*(w-30)/k, h/2), ch, font=f, fill=col(fg), anchor='mm')
for i, (n, t, k) in enumerate((('s_sang', '齋春常', dict(bg='cream', fg='black')), ('s_chim', '閣流枕', dict(bg='cream', fg='black')), ('s_oun', '亭雲五', {}), ('s_chun', '춘추관', dict(bg='granl', fg='black', edge='gran')), ('s_cmun', '춘추문', {}))): sign(n, i*250, 1126, 246, 84, t, **k)      # 현판. 실제 필적이 아니라 글꼴로 새로 썼다
P = region('bell', 1250, 1126, 128, 84, (74, 84, 66)); P = region('drum', 1382, 1126, 128, 128, (214, 186, 140)); disc(P, 64, 64, 62, (222, 196, 150)); disc(P, 64, 64, 34, 'verm'); D.pieslice([*P(30, 30), *P(98, 98)], 20, 200, fill=col('blue')); disc(P, 64, 64, 11, 'ochre')
# ── 안쪽: 양탄자, 마루, 벽 그림, 천장. 모두 새로 디자인했다
P = region('runner', 0, 1214, 512, 128, 'carpet')      # 계단과 가운데 길의 양탄자: 양 끝의 넝쿨 띠
for y0 in (10, 98): rect(P, 0, y0, 512, y0+20, 'cream'); [curl(P, 16+i*32, y0+10, 7, 'carpetd', 2.6, i*.9, 1 if i % 2 else -1) for i in range(16)]
P = region('rug', 516, 1214, 256, 256, 'carpet'); r_ = np.random.default_rng(5); [disc(P, *(r_.random(2)*250+3), 2+r_.random()*3, (tuple(int(v*k) for v in C['carpet']))) for k in (.93, 1.07) for _ in range(160)]
P = region('maru', 776, 1214, 256, 256, (126, 74, 38))
for j in range(8):
    for i in range(3): k = rg.uniform(.86, 1.12); a = i*110-(j % 2)*50; rect(P, max(0, a+1), j*32+1, min(256, a+109), j*32+31, tuple(int(v*k) for v in (158, 98, 52)))
P = region('mural', 1036, 1258, 640, 330, (34, 74, 74))      # 층계참 벽: 구름바다 위로 솟은 산줄기와 해, 달, 소나무 (새 디자인)
for k in range(9): y = 40+k*36; [line(P, [(x, y+6*sin(x*.02+k)), (x+60, y+6*sin((x+60)*.02+k))], (40, 84, 82), 3) for x in range(0, 600, 60)]
disc(P, 130, 74, 26, 'gold'); disc(P, 130, 74, 22, (222, 180, 92)); disc(P, 520, 70, 22, 'granl')
r_ = np.random.default_rng(21)
for k, c in enumerate(((58, 112, 104), (80, 138, 120), (118, 164, 134), (164, 150, 88))):
    xs = np.linspace(6, 634, 90); ys = 176+k*30-(58-k*9)*np.abs(np.sin(xs*.0085*(1+.25*k)+k*1.7))**1.4-10*np.abs(np.sin(xs*.05+k)); poly(P, [(a, b) for a, b in zip(xs, ys)]+[(634, 324), (6, 324)], c); line(P, list(zip(xs, ys)), 'gold', 2)
for k in range(26): cx, cy = r_.random()*580+30, 214+r_.random()*96; [disc(P, cx+q*13, cy+abs(q)*2.4, 12-abs(q)*2.2, (196, 206, 186), 5) for q in (-2, -1, 0, 1, 2)]; line(P, [(cx-30, cy+6), (cx+30, cy+6)], 'gold', 1.4)
for tx, ty in ((70, 250), (560, 240), (600, 262)): line(P, [(tx, ty+50), (tx+7, ty+20), (tx-4, ty-8), (tx+6, ty-34)], 'gold', 4); [disc(P, tx+a, ty+b, 24, (24, 62, 54), 8) for a, b in ((-14, 0), (16, -14), (2, -38))]; [line(P, [(tx+a-20, ty+b+5), (tx+a+20, ty+b+5)], 'gold', 1.2) for a, b in ((-14, 0), (16, -14), (2, -38))]
rect(P, 0, 0, 640, 330, None, 'goldd', 6)
P = region('dome', 1036, 1592, 440, 220, 'woodl')      # 2층 천장 가운데: 별자리와 매화 넝쿨 (새 디자인)
rect(P, 8, 8, 432, 212, 'cream'); rect(P, 14, 14, 426, 206, None, 'gold', 2); [curl(P, 34+i*34, 34+(i*67) % 156, 15, 'ivoryd', 2.4, i, 1 if i % 2 else -1) for i in range(12)]
for k in range(34): x, y = 26+r_.random()*388, 26+r_.random()*168; flower(P, x, y, 5+r_.random()*4, 5, ('sky', 'white', 'sky', 'verm', 'gold'))
disc(P, 220, 110, 58, 'gold', 58); disc(P, 220, 110, 55, 'cream', 55); flower(P, 220, 110, 48, 12, ('sky', 'white', 'mint', 'ochre', 'gold'))
P = region('ypanel', 1480, 1592, 200, 330, 'ivory')      # 연회장 벽판: 금줄을 두른 널과 둥근 꽃 (새 디자인)
rect(P, 10, 10, 190, 240, None, 'goldd', 3); rect(P, 17, 17, 183, 233, 'sand'); rect(P, 24, 24, 176, 226, None, 'ivory', 2); disc(P, 100, 118, 34, 'goldd'); disc(P, 100, 118, 31, 'ivory'); flower(P, 100, 118, 27, 10, ('gold', 'ivory', 'gold', 'goldd', 'gold')); rect(P, 10, 252, 190, 320, None, 'goldd', 3); rect(P, 18, 260, 182, 312, None, 'ivoryd', 2)
P = region('yrug', 516, 1474, 512, 440, (138, 150, 146))      # 연회장 양탄자 (새 디자인)
for y0 in (0, 1): [disc(P, 64+i*128, 56+y0*0+j*110, 50, (120, 136, 134), 46) for i in range(4) for j in range(4)]
for i in range(4):
    for j in range(4): flower(P, 64+i*128, 56+j*110, 40, 10, ((178, 170, 142), (138, 150, 146), (178, 170, 142), (104, 122, 124), (186, 160, 104))); i < 3 and j < 3 and [curl(P, 128+i*128, 110+j*110, 18, (178, 170, 142), 4, q*1.57, 1) for q in range(4)]
P = region('yoval', 0, 1346, 512, 330, 'ivory'); [disc(P, 256, 165, 250*k, c, 160*k) for k, c in ((1, 'goldd'), (.985, 'ivory'), (.86, 'ivoryd'), (.85, 'ivory'), (.62, 'goldd'), (.60, 'ivory'))]
for i in range(36): a = i/36*2*pi; flower(P, 256+cos(a)*231, 165+sin(a)*148, 9, 6, ('gold', 'ivory', 'gold', 'goldd', 'gold')); disc(P, 256+cos(a)*184, 165+sin(a)*118, 4, 'lamp')
[curl(P, 256+cos(a)*120, 165+sin(a)*76, 20, 'goldd', 3, a, 1 if i % 2 else -1) for i, a in enumerate(np.arange(16)/16*2*pi)]
P = region('step', 0, 1680, 512, 40, 'granm'); [curl(P, 16+i*32, 20, 12, 'granl', 4, i, 1 if i % 2 else -1) for i in range(16)]      # 돌계단 앞면의 넝쿨
P = region('dapdo', 0, 1724, 256, 256, 'gran')      # 계단 가운데의 답도: 연꽃과 넝쿨 (새 디자인)
rect(P, 8, 8, 248, 248, 'granm'); rect(P, 13, 13, 243, 243, 'gran'); flower(P, 128, 128, 58, 10, ('granm', 'granl', 'granm', 'grand', 'granl')); [curl(P, 128+cos(a)*86, 128+sin(a)*86, 22, 'granm', 6, a, 1 if i % 2 else -1) for i, a in enumerate(np.arange(8)/8*2*pi)]; [curl(P, 128+cos(a)*88+3, 128+sin(a)*88+3, 22, 'granl', 2.5, a, 1 if i % 2 else -1) for i, a in enumerate(np.arange(8)/8*2*pi)]
atlas = atlas.resize((AW, AW), Image.LANCZOS); _a = np.asarray(atlas).astype(np.float32); _a *= 1+.04*np.random.default_rng(1).normal(size=_a.shape[:2])[..., None]; atlas = Image.fromarray(np.clip(_a, 0, 255).astype(np.uint8))
def tiletex(c, d):      # 기와 한 줄: 세로로 네 장, 이음매에 그늘
    im = Image.new('RGB', (64, 256), c); q = ImageDraw.Draw(im)
    for j in range(4): k = (0, 8, -6, 4)[j]; q.rectangle([0, j*64, 64, j*64+63], fill=tuple(v+k for v in c)); q.rectangle([0, j*64+57, 64, j*64+63], fill=d); q.rectangle([0, j*64, 64, j*64+4], fill=tuple(int(v*1.22) for v in c))
    return im
def grain(n, base, var, seed, blocks=None, joint=(120, 114, 104)):
    r = np.random.default_rng(seed); s = np.zeros((n, n)); a = 1.
    for k in range(5): m = 4*2**k; g = r.random((m, m)); s += a*np.asarray(Image.fromarray(np.tile(g, (3, 3)).astype(np.float32)).resize((3*n, 3*n), Image.BICUBIC))[n:2*n, n:2*n]; a *= .55
    s = (s-s.min())/np.ptp(s); im = np.ones((n, n, 3))*np.array(base)
    if blocks:
        rows, cols = blocks; h = n//rows; p = Image.new('RGB', (n, n), joint); q = ImageDraw.Draw(p)
        for j in range(rows):
            for i in range(cols+1): k = r.uniform(.93, 1.06); w = n/cols; x = i*w-(j % 2)*w/2; q.rectangle([x+2, j*h+2, x+w-3, j*h+h-3], fill=tuple(int(v*k) for v in base))
        im = np.asarray(p).astype(float)
    return Image.fromarray(np.clip(im*(1+var*(s-.5)[..., None])*(1+.03*r.normal(size=(n, n, 1))), 0, 255).astype(np.uint8))
def granite(n, seed):      # 정다듬한 화강석: 흰 바탕에 검은 운모와 옅은 분홍
    r = np.random.default_rng(seed); im = np.asarray(grain(n, (211, 203, 188), .10, seed)).astype(float); s = np.asarray(Image.fromarray((r.random((n, n))*255).astype('u1')).resize((n, n))).astype(float)/255; b = np.asarray(Image.fromarray((r.random((n//2, n//2))*255).astype('u1')).resize((n, n), Image.BICUBIC)).astype(float)/255
    im *= (1-.30*(b > .90)-.10*(s > .8)+.05*(s < .15))[..., None]; return Image.fromarray(np.clip(im, 0, 255).astype('u1'))
def oldstone(n=512, seed=21):      # 세월 탄 화강암: 잿빛 바탕에 잘고 촘촘한 알갱이, 비에 씻긴 얼룩
    r = np.random.default_rng(seed); b = np.asarray(grain(n, (139, 131, 118), .16, seed)).astype(float); s = r.random((n, n)); q = np.asarray(Image.fromarray((r.random((n//2, n//2))*255).astype('u1')).resize((n, n), Image.BICUBIC)).astype(float)/255; b *= (1-.34*(s > .90)+.20*(s < .10)-.20*(q > .82)+.12*(q < .16))[..., None]; return Image.fromarray(np.clip(b, 0, 255).astype('u1'))
def sago(n=512, k=5):      # 사고석 담: 네모난 돌과 흰 줄눈
    r = np.random.default_rng(9); im = Image.new('RGB', (n, n), (214, 211, 202)); q = ImageDraw.Draw(im); h = n/k
    for j in range(k):
        for i in range(k+1): x = i*h*1.0-(j % 2)*h/2; c = r.uniform(.80, 1.12); w = h; q.rectangle([x+5, j*h+5, x+w-6, j*h+h-6], fill=tuple(int(v*c) for v in ((158, 152, 142), (172, 160, 146), (146, 144, 140))[r.integers(3)]))
    g = np.asarray(im).astype(float)*(1+.10*r.normal(size=(n, n, 1))); return Image.fromarray(np.clip(g, 0, 255).astype('u1'))
TEX = dict(Deco=atlas, Tile=tiletex(C['tile'], (42, 43, 48)), BTile=tiletex(C['bluetile'], (22, 62, 74)), CTile=tiletex(C['copper'], (70, 98, 86)), Stone=granite(512, 4), Block=Image.fromarray((np.asarray(grain(512, (206, 198, 183), .10, 5, (4, 3), (128, 125, 118))).astype(float)*(np.asarray(granite(512, 7)).astype(float)/204)).clip(0, 255).astype('u1')), Sago=sago(), Old=oldstone())
def uvr(n, a=0., b=0., c=1., d=1.):      # 판 안의 자리(왼쪽 아래 a, b ~ 오른쪽 위 c, d)를 네 모서리의 uv로
    x, y, w, h = REG[n]; x += 1; y += 1; w -= 2; h -= 2; U = lambda s: (x+s*w)/AW; V = lambda t: 1-(y+(1-t)*h)/AW; return [(U(a), V(b)), (U(c), V(b)), (U(c), V(d)), (U(a), V(d))]
def uvc(n): x, y, w, h = REG['c_'+n]; return ((x+w/2)/AW, 1-(y+h/2)/AW)

# ───────────────────────────── 2. 조각 모으기
class Geo:
    """재질마다 (점, 면, 면 모서리의 uv, 매끄러운지)를 모은다. 면은 삼각형이나 네모"""
    def __init__(s): s.b = {}
    def add(s, m, V, F, uv, smooth=False):
        V = np.asarray(V, float).reshape(-1, 3); b = s.b.setdefault(m, [])
        if isinstance(uv, str): uv = uvc(uv)
        if isinstance(uv, tuple): uv = [[uv]*len(f) for f in F]
        b.append((V, F, uv, smooth))
    def quad(s, m, p, uv): s.add(m, p, [[0, 1, 2, 3]], [uv] if isinstance(uv, list) else uv)
    def c(s, col, V, F, smooth=False, m='Deco'): s.add(m, V, F, uvc(col), smooth)      # 한 빛깔
    def box(s, a, b, col='red', skip='', m='Deco', T=None):
        (x0, y0, z0), (x1, y1, z1) = a, b; V = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        F = {'-z': [0, 3, 2, 1], '+z': [4, 5, 6, 7], '-y': [0, 1, 5, 4], '+x': [1, 2, 6, 5], '+y': [2, 3, 7, 6], '-x': [3, 0, 4, 7]}; f = [F[k] for k in F if k not in skip.split()]
        if m in ('Stone', 'Block', 'Old'): L = dict(Stone=3.2, Block=3.0, Old=.9)[m]; s.stone(m, V, f, L)
        else: s.c(col, V if T is None else [T(*p) for p in V], f, m=m)
    def stone(s, m, V, F, L=3.):      # 돌: 놓인 자리에 맞춰 무늬를 편다
        V = np.asarray(V, float); uv = []
        for f in F: p = V[f]; n = np.abs(np.cross(p[1]-p[0], p[2]-p[0])); k = int(n.argmax()); a, b = ((1, 2), (0, 2), (0, 1))[k]; uv.append([(q[a]/L, q[b]/L) for q in p])
        s.add(m, V, F, uv)
    def bar(s, a, b, w, h, col='red', uv=None, cap=None, top=True):      # 네모난 막대
        a, b = np.asarray(a, float), np.asarray(b, float); d = b-a; q = np.array([-d[1], d[0], 0]); q = q/max(1e-9, np.linalg.norm(q))*w/2 if hypot(d[0], d[1]) > 1e-6 else A(w/2, 0, 0); u = np.cross(d, q); u = u/max(1e-9, np.linalg.norm(u))*h/2
        V = [a-q-u, a+q-u, a+q+u, a-q+u, b-q-u, b+q-u, b+q+u, b-q+u]; F = [[0, 1, 5, 4], [1, 2, 6, 5], [3, 0, 4, 7]]+([[2, 3, 7, 6]] if top else [])
        if uv: (x0, y0), (x1, _), (_, y1), _ = uvr(uv); s.add('Deco', V, F, [[(x0, y0), (x0, y1), (x1, y1), (x1, y0)]]*len(F))
        else: s.c(col, V, F)
        s.quad('Deco', [V[4], V[5], V[6], V[7]], uvr(cap) if cap else uvc(col))
    def tube(s, P, r, k=6, col='red', uv=None, cap=None, m='Deco'):
        P = np.asarray(P, float); n = len(P); d = np.gradient(P, axis=0) if n > 2 else np.repeat((P[1]-P[0])[None], 2, 0); V = []; r = np.broadcast_to(r, n)
        for p, t, q in zip(P, d, r): t = t/np.linalg.norm(t); e = np.cross(t, (0, 0, 1.) if abs(t[2]) < .95 else (1., 0, 0)); e /= np.linalg.norm(e); f = np.cross(e, t); V += [p+(e*cos(a)+f*sin(a))*q for a in np.arange(k)/k*2*pi]
        F = [[i*k+j, i*k+k+j, i*k+k+(j+1) % k, i*k+(j+1) % k] for i in range(n-1) for j in range(k)]
        if uv: (x0, y0), (x1, _), (_, y1), _ = uvr(uv); U = [[(x0+(x1-x0)*i/(n-1), y0), (x0+(x1-x0)*(i+1)/(n-1), y0), (x0+(x1-x0)*(i+1)/(n-1), y1), (x0+(x1-x0)*i/(n-1), y1)] for i in range(n-1) for j in range(k)]; s.add(m, V, F, U, True)
        else: s.c(col, V, F, True, m)
        if cap: E = V[-k:]; (x0, y0), (x1, _), (_, y1), _ = uvr(cap); s.add(m, E, [list(range(k))[::-1]], [[((x0+x1)/2+cos(a)*(x1-x0)*.48, (y0+y1)/2+sin(a)*(y1-y0)*.48) for a in np.arange(k)[::-1]/k*2*pi]])
    def lathe(s, prof, k, at=(0, 0), col='red', m='Deco', uv=None, sx=1, sy=1, smooth=True):      # 돌림 모양. prof: (반지름, 높이)
        V = [(at[0]+r*cos(a)*sx, at[1]+r*sin(a)*sy, z) for r, z in prof for a in np.arange(k)/k*2*pi]; n = len(prof); F = [[i*k+j, i*k+(j+1) % k, i*k+k+(j+1) % k, i*k+k+j] for i in range(n-1) for j in range(k)]
        if uv: (x0, y0), (x1, _), (_, y1), _ = uvr(uv); z0, z1 = prof[0][1], prof[-1][1]; Z = [y0+(y1-y0)*(q[1]-z0)/(z1-z0) for q in prof]; U = [[(x0+(x1-x0)*j/k, Z[i]), (x0+(x1-x0)*(j+1)/k, Z[i]), (x0+(x1-x0)*(j+1)/k, Z[i+1]), (x0+(x1-x0)*j/k, Z[i+1])] for i in range(n-1) for j in range(k)]; s.add(m, V, F, U, smooth)
        elif m == 'Stone': s.add(m, V, F, [[(V[q][0]*.3+V[q][1]*.3, V[q][2]*.3) for q in f] for f in F], smooth)
        else: s.c(col, V, F, smooth, m)
    def merge(s, g, x=0, y=0, z=0, rz=0., sx=1, sy=1, sz=1):
        c, q = cos(rz), sin(rz); flip = sx*sy*sz < 0
        for m, b in g.b.items():
            for V, F, uv, sm in b: X, Y = V[:, 0]*sx, V[:, 1]*sy; s.b.setdefault(m, []).append((np.stack([X*c-Y*q+x, X*q+Y*c+y, V[:, 2]*sz+z], 1), [f[::-1] for f in F] if flip else F, [u[::-1] for u in uv] if flip else uv, sm))
    def tris(s): return sum(len(f)-2 for b in s.b.values() for _, F, _, _ in b for f in F)
def earclip(P):      # 옆모습 다각형을 삼각형으로 나눈다
    P = [tuple(p) for p in P]; ar = sum(P[i][0]*P[(i+1) % len(P)][1]-P[(i+1) % len(P)][0]*P[i][1] for i in range(len(P))); I = list(range(len(P))); I = I if ar > 0 else I[::-1]; T = []; X = lambda a, b, c: (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    while len(I) > 3:
        for k in range(len(I)):
            a, b, c = I[k-1], I[k], I[(k+1) % len(I)]
            if X(P[a], P[b], P[c]) <= 1e-12 or any(X(P[a], P[b], P[q]) >= 0 and X(P[b], P[c], P[q]) >= 0 and X(P[c], P[a], P[q]) >= 0 for q in I if q not in (a, b, c)): continue
            T.append([a, b, c]); I.pop(k); break
        else: I.pop()
    return T+[I]
def silhouette(g, prof, o, d, w, col, sc=1., side=None, m='Deco'):
    """옆모습 다각형을 두께 w로 밀어낸다. o: 기준점, d: 앞 방향"""
    d = np.asarray([d[0], d[1], 0.]); d /= np.linalg.norm(d); a = A(-d[1], d[0], 0); o = np.asarray(o, float); n = len(prof); V = [o+d*x*sc+A(0, 0, z*sc)+a*t for t in (w/2, -w/2) for x, z in prof]; T = earclip(prof)
    g.c(col, V, [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)], m=m); g.c(side or col, V, [t[::-1] for t in T]+[[q+n for q in t] for t in T], m=m)

# ───────────────────────────── 3. 기와지붕. 4분의 1만 만들어 거울처럼 네 번 놓는다
CHWIDU = [(-.42, 0), (.40, 0), (.44, .45), (.62, .62), (.58, .80), (.36, .86), (.40, 1.10), (.30, 1.42), (.05, 1.62), (-.28, 1.60), (-.44, 1.40), (-.38, 1.22), (-.18, 1.28), (-.10, 1.14), (-.30, .92), (-.44, .6)]
YONGDU = [(-.30, 0), (.10, 0), (.42, .10), (.50, .26), (.34, .34), (.46, .48), (.28, .58), (.02, .50), (-.12, .74), (-.24, .60), (-.18, .42), (-.34, .30)]
class Roof:
    """kind: gable(팔작) / hip(우진각) / skirt(아래층). X, Y: 처마 가운데까지, cx, cy: 추녀 끝이 더 나간 길이, ze: 처마 높이, lift: 추녀 끝이 들린 높이, zr: 용마루 밑 높이(skirt는 벽에 닿는 높이)"""
    def __init__(s, kind, X, Y, ze, zr, lift=.7, cx=.5, cy=.5, xi=0, yi=0, xf=None, k=.32, n=2.4, step=.34, jap=0):
        s.kind, s.X, s.Y, s.ze, s.zr, s.lift, s.cx, s.cy, s.xi, s.yi, s.k, s.n, s.step, s.jap = kind, X, Y, ze, zr, lift, cx, cy, xi, yi, k, n, step, jap; s.XK, s.YK = X+cx, Y+cy; s.xf = xf if xf is not None else xi
        if kind == 'mat': s.XK, s.cx, s.xi, s.xf, s.yi = X, 0, X, X, Y
    p = lambda s, t: t*(1+s.k*(1-t))
    ey = lambda s, x: s.Y+s.cy*(x/s.XK)**s.n
    ex = lambda s, y: s.X+s.cx*(y/s.YK)**s.n
    zf = lambda s, x: s.ze+s.lift*(x/s.XK)**s.n
    zs = lambda s, y: s.ze+s.lift*(y/s.YK)**s.n
    def F(s, x, y): y0 = s.yi if s.kind == 'skirt' else 0; t = (y-y0)/(s.ey(x)-y0); return s.zr+(s.zf(x)-s.zr)*s.p(t)
    def hipy(s, x): y0 = 0 if s.kind == 'hip' else s.yi; return y0+(s.YK-y0)*(x-s.xf)/(s.XK-s.xf)
    def hipx(s, y): y0 = 0 if s.kind == 'hip' else s.yi; return s.xf+(s.XK-s.xf)*(y-y0)/(s.YK-y0)
    def side0(s, y): return s.hipx(y) if s.kind == 'hip' or y > s.yi else s.xf-(.6 if s.kind == 'gable' else 0)
    def G(s, x, y):
        x0 = s.side0(y); h = s.zr if s.kind == 'hip' and y < 1e-6 else s.F(max(s.hipx(max(y, 0 if s.kind == 'hip' else s.yi)), 0), y if s.kind == 'hip' else max(y, s.yi)); d = s.ex(y)-x0; t = (x-x0)/d if d > 1e-6 else 1.; return h+(s.zs(y)-h)*s.p(t)
    def front0(s, x):
        if x <= s.xi: return s.yi if s.kind == 'skirt' else 0
        if s.kind == 'gable' and x < s.xf: return s.yi*sqrt((x-s.xi)/(s.xf-s.xi))
        return max(0, s.hipy(x))
    gx = lambda s, y: s.xi+(s.xf-s.xi)*(y/s.yi)**2      # 합각 쪽 지붕 끝선
_g = dict(m='Tile', tile='tile', dark='tiled', disc='disc', drip='drip', raf='orafter', fly='orafter', flyend='flyend', cap='flower', eave='oeave', board='dark', edge='leaf', arm='arm', tongue='arm', a1='verm', a2='pink', a3='leaf', beam='obeam', beam2='obeam', po='pobyeok', gong='gongpo', gable='gable', chu='verm', chu2='turq', gb='red', ridge='tile')
_b = dict(m='BTile', tile='bluetile', dark='bluetiled', disc='bdisc', drip='bdrip', ridge='plaster')
LOOKS = dict(old=_g, porch=dict(_g, **_b, raf='rafter', fly='fly', eave='eave', a1='leaf', a2='mint', a3='turq', beam='beam', beam2='beam2', chu='leaf', gb='turq'),
             stone=dict(_g, **_b, raf='srafter', fly='srafter', flyend='send', cap='send', eave='seave', board='grand', edge='gran', arm='sarm', tongue='sarm', a1='gran', a2='granl', a3='gran', beam='sbeam', beam2='sbeam', po='spo', gong='sgongpo', gable='sgable', chu='gran', chu2='gran', gb='granl'),
             wood=dict(_g, raf='wrafter', fly='wrafter', flyend='wend', cap='wend', eave='weave', board='brown', edge='woodd', arm='warm', tongue='warm', a1='wood', a2='woodl', a3='wood', po='wpo', gong='wgongpo', gable='wgable', chu='woodd', chu2='wood', gb='woodd'))
LOOKS['plain'] = dict(LOOKS['stone'], **{k: _g[k] for k in ('m', 'tile', 'dark', 'disc', 'drip')}, gable='wgable')
def tilerow(g, L, pts, across, w, row=0):
    """기와 한 줄: 수키와의 등과 양옆 암키와. 끝에는 막새"""
    r = w*.29; q = w/.34; prof = [(-w/2, -.03*q), (-r, .012*q), (-r*.62, .088*q), (r*.62, .088*q), (r, .012*q), (w/2, -.03*q)]; P = np.asarray(pts, float); a = np.array(across, float); n = len(P); m = len(prof); V = (P[:, None]+np.array([q for q, _ in prof])[None, :, None]*a+np.array([[0, 0, b] for _, b in prof])[None]).reshape(-1, 3)
    S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])/1.3; F = [[i*m+j, i*m+j+1, (i+1)*m+j+1, (i+1)*m+j] for i in range(n-1) for j in range(m-1)]; u = [row+.5+q_/w*.998 for q_, _ in prof]; g.add(L['m'], V, F, [[(u[j], -S[i]), (u[j+1], -S[i]), (u[j+1], -S[i+1]), (u[j], -S[i+1])] for i in range(n-1) for j in range(m-1)], True)
    e = P[-1]; d = P[-1]-P[-2]; d[2] = 0; d /= np.linalg.norm(d); e = e+d*.02+A(0, 0, .02); z = A(0, 0, 1.); T = (np.arange(6)+.5)/6*2*pi; (x0, y0), (x1, _), (_, y1), _ = uvr(L['disc']); g.add('Deco', [e+a*cos(t)*(r+.015)+z*sin(t)*(r+.015) for t in T], [list(range(6))], [[((x0+x1)/2+cos(t)*(x1-x0)*.48, (y0+y1)/2+sin(t)*(y1-y0)*.48) for t in T]])
    q = e+a*w/2-d*.03; u = w/2-r*.35; g.quad('Deco', [q-a*u-z*.15, q+a*u-z*.15, q+a*u+z*.0, q-a*u+z*.0], uvr(L['drip']))
def ridge(g, L, pts, w, h, base=.12):
    """마루: 회를 바른 옆면과 기와 덮개"""
    P = np.asarray(pts, float); n = len(P); V = []; K = []; Z = A(0, 0, 1.)
    for i, p in enumerate(P): d = P[min(n-1, i+1)]-P[max(0, i-1)]; a = A(-d[1], d[0], 0); a /= np.linalg.norm(a); q = p-Z*base; V += [q+a*w/2, q+a*w*.43+Z*(h+base), q-a*w*.43+Z*(h+base), q-a*w/2]; k = w*.64; K += [p+a*k+Z*h, p+a*k*.7+Z*(h+.11), p-a*k*.7+Z*(h+.11), p-a*k+Z*h]
    g.c(L['ridge'], V, [[i*4+j, i*4+j+1, i*4+j+5, i*4+j+4] for i in range(n-1) for j in range(3)]+[[0, 1, 2, 3], [4*n-1, 4*n-2, 4*n-3, 4*n-4]]); g.c(L['tile'] if L['ridge'] != 'tile' else 'tiled', K, [[i*4+j, i*4+(j+1) % 4, i*4+(j+1) % 4+4, i*4+j+4] for i in range(n-1) for j in range(4)]+[[0, 1, 2, 3], [4*n-1, 4*n-2, 4*n-3, 4*n-4]])
def roof_hi(R, look, xp, yp, zp, rs=1., chw=1., top=True):
    """가까이서 보는 지붕 4분의 1. xp, yp, zp: 도리의 자리와 높이"""
    g = Geo(); L = LOOKS[look]; s = R.step; seg = lambda q: max(2, ceil(q/1.5)); Z = A(0, 0, 1.)
    for i in range(int(R.XK/s)):
        x = (i+.5)*s; y0, y1 = R.front0(x), R.ey(x)
        if y1-y0 > .15: tilerow(g, L, [(x, y, R.F(x, y)) for y in np.linspace(y0, y1, seg(y1-y0)+1)], (-1, 0, 0), s, i)
    for j in range(int(R.YK/s) if R.kind != 'mat' else 0):
        y = (j+.5)*s; x0, x1 = R.side0(y), R.ex(y)
        if x1-x0 > .15: tilerow(g, L, [(x, y, R.G(x, y)) for x in np.linspace(x0, x1, seg(x1-x0)+1)], (0, 1, 0), s, j)
    def side(L0, Lk, eave, zf, pl, T, flip):      # 처마 밑: 서까래(둥근)와 부연(네모). 모서리는 부챗살로 모은다
        fan = max(0., L0-2.6*rs); inner = lambda u: u if u <= fan else fan+(L0-fan)*(u-fan)/(Lk-fan); O = lambda q: q[::-1] if flip else q
        def pts(u): I = A(inner(u), pl, zp+.12); E = A(u, eave(u)-.12, zf(u)-.20); M = I+(E-I)*.60; M[2] -= .09; return I, M, E
        rq = max(1., rs); sr = max(.34, .36*rq); us = [(i+.5)*sr for i in range(int(Lk/sr))]; pr = None
        for u in np.linspace(0, Lk, max(5, int(Lk/1.4))):
            q = pts(u)
            if pr:
                for a, b in ((0, 1), (1, 2)): g.c(L['board'], [T(pr[a]), T(q[a]), T(q[b]), T(pr[b])], [O([0, 1, 2, 3])])
                for a, b, c in ((-.05, .02, L['edge']), (.02, .14, L['dark'])): g.c(c, [T(pr[2]+A(0, .05, a)), T(q[2]+A(0, .05, a)), T(q[2]+A(0, .05, b)), T(pr[2]+A(0, .05, b))], [O([3, 2, 1, 0])])
            pr = q
        for u in us:
            I, M, E = pts(u); g.tube([T(I-Z*.085*rq), T(I+(M-I)*1.12-Z*.085*rq)], .08*rq, 5, uv=L['raf'], cap=L['cap']); g.bar(T(M+(E-M)*-.2-Z*.012*rq), T(E-A(0, .02, .012*rq)), .10*rq, .115*rq, uv=L['fly'], cap=L['flyend'], top=False)
        g.c(L['board'], [T(A(0, pl-1.2, zp+.1)), T(A(max(.1, L0-1.2), pl-1.2, zp+.1)), T(A(L0, pl, zp+.1)), T(A(0, pl, zp+.1))], [O([0, 1, 2, 3])]); g.tube([T(A(0, pl, zp-.06)), T(A(L0+.25, pl, zp-.06))], .15*rs, 6, L['chu2'])
    side(R.X if R.kind == 'mat' else xp, R.XK, R.ey, R.zf, yp, lambda p: A(p[0], p[1], p[2]), True)
    if R.kind == 'mat': matend(g, R, L, xp, yp, zp, rs, chw, 9); return g
    side(yp, R.YK, R.ex, R.zs, xp, lambda p: A(p[1], p[0], p[2]), False)
    K = A(R.XK, R.YK, R.ze+R.lift); B0 = A(xp-.5, yp-.5, zp+.05); B1 = B0+(K-B0)*.62-Z*.28; d = K-B0; d[2] = 0; d /= np.linalg.norm(d); g.bar(B0, B1, .26*rs, .36*rs, L['chu']); g.bar(B0+(K-B0)*.5-Z*.06, K-d*.12-Z*.16, .22*rs, .30*rs, L['chu2'])      # 추녀와 사래
    marks(g, R, L, rs, chw, top); return g
def matend(g, R, L, xp, yp, zp, rs, chw, n):      # 맞배지붕의 끝: 내림마루, 박공널, 박공벽
    ys = np.linspace(.2, R.YK*.97, n); w, h = .34*rs, .36*rs; Q = [A(R.X-w*.7, y, R.F(R.X, y)+.05) for y in ys]; ridge(g, L, Q, w, h, .25); d = Q[-1]-Q[-2]; silhouette(g, YONGDU, Q[-1]+A(0, 0, h+.05)-d/np.linalg.norm(d)*.4, d, .22, L['tile'], sc=.85*rs); Y = np.linspace(0, R.YK, n); f = lambda y: R.F(R.X, y); hb = .5*rs
    for a, b in zip(Y, Y[1:]): V = [(R.X+.03, a, f(a)-.1-hb), (R.X+.03, b, f(b)-.1-hb), (R.X+.03, b, f(b)+.03), (R.X+.03, a, f(a)+.03)]; g.c(L['gb'], V, [[0, 1, 2, 3]]); g.c(L['gb'], [(x-.09, y, z) for x, y, z in V], [[3, 2, 1, 0]]); g.c(L['board'], [(xp-.1, a, f(a)-.2), (xp-.1, b, f(b)-.2), (R.X, b, f(b)-.14), (R.X, a, f(a)-.14)], [[3, 2, 1, 0]])
    Y = np.linspace(0, yp, n); [g.quad('Deco', [(xp, a, zp), (xp, b, zp), (xp, b, max(zp+.02, f(b)-.16)), (xp, a, f(a)-.16)], uvc('plaster')) for a, b in zip(Y, Y[1:])]; [g.bar((xp-.3, y, f(y)-.55*rs), (R.X-.1, y, f(y)-.55*rs), .26*rs, .3*rs, L['chu']) for y in (0, yp*.55)]; g.box((xp-.02, 0, zp+(f(0)-zp)*.40), (xp+.08, yp*.62, zp+(f(0)-zp)*.40+.24*rs), L['chu'], '-x -y')
    X = [(x, 0, R.zr+.05+.06*(x/R.X)**2) for x in np.linspace(0, R.X, 5)]; hr = .55*rs; ridge(g, L, X, .40*rs, hr, .3); chw and silhouette(g, CHWIDU, A(*X[-1])+A(-.12, 0, hr-.5*rs), (1, 0), .32, L['tile'], sc=chw*.8)
JAP = [(-.16, 0), (.17, 0), (.15, .14), (.10, .24), (.13, .36), (.22, .42), (.20, .52), (.08, .60), (-.03, .56), (-.05, .40), (-.13, .22)]      # 잡상: 앉은 짐승의 옆모습(새 디자인)
def marks(g, R, L, rs, chw, top, n=9):      # 마루와 합각
    I = (R.xf, R.yi if R.kind != 'hip' else 0); P = [(I[0]+(R.XK-I[0])*t, I[1]+(R.YK-I[1])*t) for t in np.linspace(.03, .965, n)]; P = [A(x, y, R.F(x, y)+.05) for x, y in P]; w, h = .34*rs, .40*rs; ridge(g, L, P, w, h, .25); d = P[-1]-P[-2]
    silhouette(g, YONGDU, P[-1]+A(0, 0, h+.05)-d/np.linalg.norm(d)*.4, d, .24, L['tile'], sc=.95*rs)
    if R.jap and n > 5:      # 추녀마루 끝의 잡상
        e = P[-1]; u = d/np.linalg.norm(d); [silhouette(g, JAP, e-u*(1.15+.62*i)*rs*.8+A(0, 0, h+.1), d, .16, L['tile'], sc=.80*rs) for i in range(R.jap)]
    if R.kind == 'gable':
        ys = np.linspace(.25, R.yi, 7); Q = [A(R.gx(y)-.12, y, R.F(min(R.gx(y), R.xf), y)+.05) for y in ys]; ridge(g, L, Q, w, h, .25); silhouette(g, YONGDU, Q[-1]+A(0, -.15, h+.05), Q[-1]-Q[-2], .24, L['tile'], sc=.95*rs)
        zb = R.G(R.xf-.1, 0)-.3; xw = R.xi-.5; Y = np.linspace(0, R.yi*.99, 8); top_ = lambda y: max(zb+.05, R.F(R.xi, y)-.12); H = top_(0)-zb; U = uvr(L['gable']); (x0, y0), (x1, _), (_, y1), _ = U; uv = lambda y, z: ((x0+x1)/2+(x1-x0)/2*y/R.yi, y0+(y1-y0)*(z-zb)/H)
        for a, b in zip(Y, Y[1:]): p = [(xw, a, zb), (xw, b, zb), (xw, b, top_(b)), (xw, a, top_(a))]; g.quad('Deco', p, [uv(q[1], q[2]) for q in p])
        for a, b in zip(Y, Y[1:]):      # 박공널
            xa, xb = R.gx(a), R.gx(b); fa, fb = R.F(xa, a), R.F(xb, b); hb = .55*rs; g.c(L['gb'], [(xa-.2, a, fa-.12-hb), (xb-.2, b, fb-.12-hb), (xb-.2, b, fb-.05), (xa-.2, a, fa-.05)], [[0, 1, 2, 3]]); g.c(L['board'], [(xw, a, fa-.14), (xw, b, fb-.14), (xb, b, fb-.10), (xa, a, fa-.10)], [[3, 2, 1, 0]]); g.c(L['tile'], [(xa+.03, a, fa-.12), (xb+.03, b, fb-.12), (xb+.03, b, fb+.12), (xa+.03, a, fa+.12)], [[0, 1, 2, 3]]); g.c(L['tile'], [(xa+.03, a, fa+.12), (xb+.03, b, fb+.12), (xb-.35, b, fb+.10), (xa-.35, a, fa+.10)], [[0, 1, 2, 3]])
    if R.kind == 'skirt': g.box((0, R.yi-.12, R.zr-.2), (R.xi+.12, R.yi+.12, R.zr+.18), L['tile'], '-x -y -z'); g.box((R.xi-.12, 0, R.zr-.2), (R.xi+.12, R.yi+.12, R.zr+.18), L['tile'], '-x -y -z')
    elif top: X = [(x, 0, R.zr+.05+.10*(x/max(.1, R.xi))**2) for x in np.linspace(0, R.xi+.05, 5)]; hr = .62*rs; ridge(g, L, X, .40*rs, hr, .3); chw and silhouette(g, CHWIDU, A(*X[-1])+A(-.12, 0, hr-.5*rs), (1, 0), .32, L['tile'], sc=chw*.85)
def roof_lo(R, look, xp, yp, zp, rs=1., chw=1., top=True):
    """멀리서 보는 지붕 4분의 1. 기왓골은 화면의 셰이더가 그린다. uv = (처마를 따라 줄 번호, 비탈 거리[1.3m])"""
    g = Geo(); L = LOOKS[look]; s = R.step; n = 5
    def sheet(us, lo, hi, f, T, flip, soff):
        for a, b in zip(us, us[1:]):
            pa = [T(a, v, f(a, v)) for v in np.linspace(lo(a), hi(a), n)]; pb = [T(b, v, f(b, v)) for v in np.linspace(lo(b), hi(b), n)]
            for i in range(n-1): q = [pa[i], pb[i], pb[i+1], pa[i+1]]; w = lambda u, v: (u/s, -v/1.3); t = [w(a, np.linspace(lo(a), hi(a), n)[i]), w(b, np.linspace(lo(b), hi(b), n)[i]), w(b, np.linspace(lo(b), hi(b), n)[i+1]), w(a, np.linspace(lo(a), hi(a), n)[i+1])]; g.add(L['m']+'F', q if flip else q[::-1], [[0, 1, 2, 3]], [t if flip else t[::-1]], True)
            ea, eb = pa[-1], pb[-1]; ia, ib = soff(a), soff(b); D_ = A(0, 0, .16); O = lambda q: q if flip else q[::-1]; k0, k1 = (a % 5.5)/5.5, (a % 5.5+b-a)/5.5; k1 = min(1, k1); U = uvr(L['eave'], k0, 0, k1, 1); g.add('Deco', [ea-D_, eb-D_, ib, ia], [O([3, 2, 1, 0])], [O([U[3], U[2], U[1], U[0]])]); g.c(L['tile'], [ea-D_, eb-D_, eb+A(0, 0, .06), ea+A(0, 0, .06)], [O([0, 1, 2, 3])])
    us = sorted(set([0]+([R.xi] if R.kind != 'hip' else [])+list(np.linspace(0, R.XK, 9)))); sheet(us, lambda x: min(R.front0(x), R.ey(x)-.02), R.ey, R.F, lambda u, v, z: A(u, v, z), False, lambda u: A(min(u, xp), yp, zp+.05)); 
    if R.kind == 'mat': matend(g, R, L, xp, yp, zp, rs, chw, 5); return g
    us = list(np.linspace(0, R.YK, 8)); sheet(us, lambda y: min(R.side0(y), R.ex(y)-.02), R.ex, lambda u, v: R.G(v, u), lambda u, v, z: A(v, u, z), True, lambda u: A(xp, min(u, yp), zp+.05))
    marks(g, R, L, rs, chw, top, 5); return g

# ───────────────────────────── 4. 공포, 난간, 그 밖에 되풀이하는 조각
def bracket(look, n=2, s=.34, th=.34):
    """다포 한 벌. n: 바깥 출목 수. +y가 바깥, 원점은 평방 위"""
    g = Geo(); L = LOOKS[look]; g.c(L['a3'], [(-.2, -.2, 0), (.2, -.2, 0), (.2, .2, 0), (-.2, .2, 0), (-.27, -.27, .22), (.27, -.27, .22), (.27, .27, .22), (-.27, .27, .22)], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
    def arm(y, z, l):
        w, h = .11, th*.62; p = [(-l/2, h), (-l/2, h*.45), (-l/2*.62, 0), (l/2*.62, 0), (l/2, h*.45), (l/2, h)]; V = [(x, y+t, z+q) for t in (w/2, -w/2) for x, q in p]; k = uvr(L['arm']); U = lambda x, q: (k[0][0]+(k[1][0]-k[0][0])*(x/l+.5), k[0][1]+(k[2][1]-k[0][1])*q/h); g.add('Deco', V, [[5, 4, 3, 2, 1, 0]], [[U(*q) for q in p[::-1]]]); g.c(L['a1'], V, [[2, 8, 7, 1][::-1], [3, 9, 8, 2][::-1], [4, 10, 9, 3][::-1]])
        for x in (-l/2+.08, l/2-.08): g.box((x-.085, y-.085, z+h), (x+.085, y+.085, z+th), L['a3'], '+z -y -z')
    for j in range(n+2):
        z = .20+j*th; o = s*min(j+1, n); top = j == n+1; t = .34 if not top else .10; h = th*.66; prof = [(-.1, 0), (o, 0), (o+t*.55, -.06), (o+t, .10), (o+t+.06, .24), (o+t*.62, .17), (o+.05, h), (-.1, h)] if not top else [(-.1, 0), (o+.12, 0), (o+.30, .10), (o+.22, .26), (-.1, .30)]
        silhouette(g, prof, (0, 0, z), (0, 1), .13, L['a1'] if j % 2 else L['a2'], side=L['chu2'])
        if not top: [arm(s*q, z, .78 if q == j else 1.04) for q in range(min(j, n)+1)]
    return g
def scaled(g, k): q = Geo(); q.merge(g, sx=k, sy=k, sz=k); return q
def bracket_lo(look, n=2, s=.34, th=.34):
    g = Geo(); L = LOOKS[look]; H = .2+(n+2)*th; V = []
    for k, (o, w) in enumerate(((.1, .27), (s*n*.7, .45), (s*n+.25, .52))): V += [(-w, o, H*k/2), (w, o, H*k/2)]
    U = uvr(L['gong'], 0, 0, .25, 1); V_ = lambda t: U[0][1]+(U[2][1]-U[0][1])*t; g.add('Deco', V, [[1, 0, 2, 3], [3, 2, 4, 5]], [[(U[1][0], V_(0)), (U[0][0], V_(0)), (U[0][0], V_(.5)), (U[1][0], V_(.5))], [(U[1][0], V_(.5)), (U[0][0], V_(.5)), (U[0][0], V_(1)), (U[1][0], V_(1))]]); g.c(L['a1'], [(-.27, .1, 0), (-.45, s*n*.7, H/2), (-.52, s*n+.25, H), (-.3, 0, H), (.27, .1, 0), (.45, s*n*.7, H/2), (.52, s*n+.25, H), (.3, 0, H)], [[3, 2, 1, 0], [4, 5, 6, 7]]); return g
RAIL = 1.6
def rail_stone(hi):
    """돌난간 한 칸: 네모 기둥, 하엽동자, 둥근 돌란대"""
    g = Geo(); H = .98; m = 'Stone'
    if not hi: g.quad('Deco', [(RAIL, .07, 0), (0, .07, 0), (0, .07, H*.92), (RAIL, .07, H*.92)], uvr('railw')); g.quad('Deco', [(0, -.07, 0), (RAIL, -.07, 0), (RAIL, -.07, H*.92), (0, -.07, H*.92)], uvr('railw')); g.c('granl', [(0, -.07, H*.92), (RAIL, -.07, H*.92), (RAIL, .07, H*.92), (0, .07, H*.92)], [[0, 1, 2, 3]]); g.box((-.12, -.12, 0), (.12, .12, H+.16), 'granl', '-z'); return g
    g.box((-.13, -.13, 0), (.13, .13, H+.04), m=m, skip='-z'); g.lathe([(.10, H+.04), (.15, H+.12), (.13, H+.24), (.05, H+.33), (.0, H+.35)], 8, m=m); g.box((.13, -.09, .0), (RAIL-.13, .09, .14), m=m, skip='-x +x -z'); g.tube([(.1, 0, H-.12), (RAIL-.1, 0, H-.12)], .085, 7, m=m, col='gran')
    for x in (.48, RAIL-.48): g.lathe([(.10, .14), (.13, .22), (.09, .36), (.15, .50), (.21, .62), (.16, .72), (.08, .80)], 8, (x, 0), m=m, sy=.62)
    return g
def rail_block(hi):
    """넓은 돌난간 한 칸: 아래위 테 사이에 짧은 돌 동자가 줄지어 선 발코니 난간"""
    g = Geo(); H = 1.05; m = 'Stone'
    if not hi: g.quad('Deco', [(RAIL, .10, 0), (0, .10, 0), (0, .10, H), (RAIL, .10, H)], uvr('railb')); g.quad('Deco', [(0, -.10, 0), (RAIL, -.10, 0), (RAIL, -.10, H), (0, -.10, H)], uvr('railb')); g.c('granl', [(0, -.10, H), (RAIL, -.10, H), (RAIL, .10, H), (0, .10, H)], [[0, 1, 2, 3]]); return g
    g.box((0, -.12, 0), (RAIL, .12, .20), m=m, skip='-x +x -z'); g.box((0, -.14, .86), (RAIL, .14, H), m=m, skip='-x +x')
    for i in range(4): x = (i+.5)*RAIL/4; g.box((x-.13, -.08, .20), (x+.13, .08, .86), m=m, skip='-z +z')
    return g
def rail_wood(hi):
    """나무 계자난간 한 칸"""
    g = Geo(); H = .82; g.box((0, -.04, .02), (RAIL, .05, .12), 'wood', '-x +x -z'); g.box((0, -.03, .40), (RAIL, .04, .46), 'wood', '-x +x'); g.tube([(0, .12, H), (RAIL, .12, H)], .045, 6 if hi else 4, 'woodl'); g.quad('Deco', [(RAIL, .0, .12), (0, .0, .12), (0, .0, .40), (RAIL, .0, .40)], uvc('woodd')); g.quad('Deco', [(0, -.01, .12), (RAIL, -.01, .12), (RAIL, -.01, .40), (0, -.01, .40)], uvc('woodd'))
    for i in range(3 if hi else 2): x = (i+.5)*RAIL/(3 if hi else 2); silhouette(g, [(-.05, .1), (.06, .1), (.02, .3), (.03, .45), (.12, .62), (.18, .76), (.1, .78), (.02, .6), (-.05, .5)], (x, 0, 0), (0, 1), .07, 'wood')
    return g
def rail_red(hi):
    """단청한 정자 난간 한 칸"""
    g = Geo(); H = .82; g.box((0, -.04, .02), (RAIL, .05, .12), 'verm', '-x +x -z'); g.box((0, -.03, .42), (RAIL, .04, .48), 'verm', '-x +x'); g.tube([(0, .12, H), (RAIL, .12, H)], .045, 6, 'verm'); [g.box((i*RAIL/4+.06, -.02, .12), (i*RAIL/4+.34, .02, .42), 'turq', '-z +z') for i in range(4)]; [silhouette(g, [(-.05, .1), (.06, .1), (.02, .3), (.03, .45), (.12, .62), (.18, .76), (.1, .78), (.02, .6), (-.05, .5)], ((i+.5)*RAIL/3, 0, 0), (0, 1), .07, 'leaf') for i in range(3)]; return g
def tile_piece(s=.42, l=.70):      # 얹는 기와 한 벌: 암키와 한 장과 수키와 한 장. +y가 처마 쪽, z는 비탈에 수직
    g = Geo(); r = s*.29; q = s/.34; prof = [(-s/2, -.03*q), (-r, .012*q), (-r*.62, .088*q), (r*.62, .088*q), (r, .012*q), (s/2, -.03*q)]; V = [(x, y, z+.012) for y in (-l/2, l/2+.03) for x, z in prof]; g.add('BTile', V, [[i, i+1, i+7, i+6] for i in range(5)], [[(i/6, 0), ((i+1)/6, 0), ((i+1)/6, -.25), (i/6, -.25)] for i in range(5)], True); g.c('bluetiled', V[6:], [[5, 4, 3, 2, 1, 0]]); return g
def flat(g):
    """화면용: 재질마다 (자리, 법선, uv, 삼각형)으로 편다. 같은 점은 합친다"""
    out = {}
    for m, b in g.b.items():
        P, N, U = [], [], []
        for V, F, uv, sm in b:
            T = [(f[0], f[i], f[i+1]) for f in F for i in range(1, len(f)-1)]; t = [(u[0], u[i], u[i+1]) for u in uv for i in range(1, len(u)-1)]; T = np.array(T); p = V[T]; n = np.cross(p[:, 1]-p[:, 0], p[:, 2]-p[:, 0]); keep = np.linalg.norm(n, axis=1) > 1e-10; T, p, n, t = T[keep], p[keep], n[keep], np.array(t, float)[keep]
            if not len(T): continue
            if sm: q = np.round(V, 4); _, ix = np.unique(q, axis=0, return_inverse=True); ix = ix.reshape(-1); a = np.zeros((ix.max()+1, 3)); [np.add.at(a, ix[T[:, k]], n) for k in range(3)]; nn = a[ix[T]]
            else: nn = np.repeat(n[:, None], 3, 1)
            nn = nn/np.maximum(1e-12, np.linalg.norm(nn, axis=2, keepdims=True)); P.append(p.reshape(-1, 3)); N.append(nn.reshape(-1, 3)); U.append(t.reshape(-1, 2))
        if not P: continue
        P, N, U = map(np.concatenate, (P, N, U)); k = np.concatenate([np.round(P*2000), np.round(N*60), np.round(U*8192)], 1).astype(np.int64); _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); out[m] = (P[first], N[first], U[first], inv.reshape(-1, 3))
    return out
