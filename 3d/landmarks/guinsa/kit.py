"""구인사 모델의 공통 부품: 무늬(단청, 창호, 기와, 현판), 재질, 조각 모으기, 기와지붕, 공포, 난간. guinsa.py 와 다른 스크립트가 함께 쓴다.
기와지붕의 곡면 식과 머리초를 그리는 순서는 경복궁의 kit.py 에서 가져와 고쳤다. 그림은 모두 여기서 새로 그린다."""
import os, sys
import numpy as np
from math import pi, cos, sin, ceil, hypot, atan2, sqrt
from PIL import Image, ImageDraw, ImageFont
A = lambda *p: np.array(p, float)

# ───────────────────────────── 1. 무늬 판
C = dict(turq=(38, 122, 116), deep=(14, 62, 62), dark=(20, 38, 42), leaf=(76, 150, 104), red=(122, 28, 26), verm=(196, 66, 40), wine=(92, 20, 26), blue=(34, 58, 146), sky=(104, 158, 206), white=(228, 224, 210), pink=(226, 140, 132), ochre=(218, 160, 52), gold=(214, 160, 48), goldd=(132, 86, 22), black=(20, 19, 20), brown=(70, 34, 26),
         cream=(226, 200, 138), paper=(230, 224, 204), tile=(60, 62, 67), tiled=(38, 39, 43), gray=(128, 126, 120), stone=(196, 192, 182), conc=(206, 202, 192), wood=(168, 104, 48), woodd=(108, 60, 30), glass=(34, 42, 46), iron=(30, 31, 33), gtile=(176, 112, 48), gtiled=(112, 66, 26), brass=(176, 134, 60), lotus=(224, 120, 140), mint=(150, 206, 180), blueroof=(48, 96, 140), roofwhite=(172, 170, 162), maroon=(98, 46, 34), bluetile=(54, 96, 126), maroontile=(88, 58, 54), shutter=(150, 154, 156))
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

GREEN = dict(bg='turq', bg2='deep', edge='leaf', st=(('black', 0, .03), ('verm', .03, .07), ('white', .07, .085), ('blue', .085, .13), ('white', .13, .145), ('red', .145, .18)), chev=(('dark', .92, .05), ('white', .88, .045), ('blue', .83, .05), ('sky', .79, .04), ('white', .76, .03), ('red', .70, .06), ('verm', .66, .04), ('pink', .63, .03), ('white', .60, .03), ('deep', .55, .05)), r=('blue', 'sky', 'leaf'))
GOLDEN = dict(bg='goldd', bg2='black', edge='gold', st=(('black', 0, .03), ('gold', .03, .07), ('red', .07, .085), ('gold', .085, .13), ('black', .13, .145), ('red', .145, .18)), chev=(('black', .92, .05), ('gold', .88, .045), ('red', .83, .05), ('gold', .79, .04), ('black', .76, .03), ('gold', .70, .06), ('deep', .66, .04), ('gold', .63, .03), ('red', .60, .03), ('black', .55, .05)), r=('red', 'gold', 'black'))
def beam(n, x, y, w, h, e, S=GREEN, mid=True):
    """들보 단청: 양 끝의 머리초(띠, 휘, 연꽃)와 가운데 넝쿨"""
    P = region(n, x, y, w, h, S['bg']); rect(P, 0, 0, w, h*.10, S['edge']); rect(P, 0, h*.10, w, h*.14, 'white' if S is GREEN else 'red'); rect(P, 0, h*.88, w, h, 'blue' if S is GREEN else 'black'); rect(P, 0, h*.84, w, h*.88, 'white' if S is GREEN else 'gold')
    for flip in (False, True):
        X = lambda u: (w-u*e) if flip else u*e
        for c, a, b in S['st']: p, q = sorted((X(a), X(b))); rect(P, p, 0, q, h, c)
        for c, a, t in S['chev']:
            v = np.linspace(0, 1, 25); a -= .07; poly(P, [(X(a+.07*abs(sin(k*pi*2))), k*h) for k in v]+[(X(a+t+.07*abs(sin(k*pi*2))), k*h) for k in v[::-1]], c)
        r = h*.42
        for q, c in zip((1.18, 1.08, .98), S['r']): disc(P, X(.33), h/2, r*q*1.25, c, r*q)
        flower(P, X(.33), h/2, r*.86, 8, bg='red' if S is GREEN else 'black', cols=('red', 'white', 'pink', 'verm', 'ochre') if S is GREEN else ('gold', 'cream', 'gold', 'red', 'gold')); [flower(P, X(.50), h*t, r*.33, 6, bg='blue' if S is GREEN else 'red') for t in (.26, .74)]
    if mid: rect(P, e+8, h*.2, w-e-8, h*.78, S['bg2']); vines(P, e+16, h*.2, w-e-16, h*.78, max(2, int((w-2*e)/(h*.62))), h*.2, w=h*.03+1, cols=('leaf', 'sky', 'verm', 'ochre') if S is GREEN else ('gold', 'cream', 'gold', 'ochre'))
beam('beam', 0, 128, 1024, 120, 280); beam('beam2', 0, 252, 1024, 72, 200); beam('gbeam', 1024, 128, 1024, 120, 280, GOLDEN); beam('gbeam2', 1024, 252, 1024, 72, 200, GOLDEN)

def window(n, x, y, w, h, leaves=4, frame='wood', trans=True):
    """미닫이 창: 나무 틀, 아래는 유리, 창살은 네모와 완자를 섞는다"""
    P = region(n, x, y, w, h, 'wine'); rect(P, 5, 5, w-5, h-5, frame); q = (w-16)/leaves; zt = h*.24 if trans else 6
    for i in range(leaves):
        a = 8+i*q; rect(P, a+3, zt+4, a+q-3, h-9, 'glass'); rect(P, a+6, zt+8, a+q-6, h-13, (74, 72, 62)); g = (q-12)/4
        for k in range(1, 4): line(P, [(a+6+g*k, zt+8), (a+6+g*k, h-13)], frame, 2.2)
        hh = h-21-zt
        for k in range(1, 6): line(P, [(a+6+(g if k % 2 else 0), zt+8+hh*k/6), (a+q-6-(0 if k % 2 else g), zt+8+hh*k/6)], frame, 2.2)
        if trans: rect(P, a+3, 9, a+q-3, zt-2, 'glass'); [line(P, [(a+3+(q-6)*k/5, 9), (a+3+(q-6)*k/5, zt-2)], frame, 2) for k in range(1, 5)]; line(P, [(a+3, 9+(zt-11)/2), (a+q-3, 9+(zt-11)/2)], frame, 2)
window('win', 0, 328, 256, 184); window('win2', 256, 328, 256, 184, 3, 'brown', False); window('win3', 512, 328, 256, 184, 4, 'woodd'); window('winl', 768, 328, 256, 120, 6, 'brown', False)
def flowerdoor(n, x, y, w, h, frame, paper, bar, petal, panel):      # 꽃살문 한 짝: 빗살이 만나는 곳마다 꽃, 아래는 궁판
    P = region(n, x, y, w, h, frame); m = 9; b = h*.70; rect(P, m, m, w-m, b, paper); im = Image.new('L', (int((w-2*m)*SS), int((b-m)*SS)), 0); q = ImageDraw.Draw(im); W, H = im.size; s = 22*SS
    for k in np.arange(-H, W+H, s): q.line([(k, 0), (k+H*.577, H)], fill=255, width=int(s*.15)); q.line([(k, H), (k+H*.577, 0)], fill=255, width=int(s*.15))
    for j, v in enumerate(np.arange(0, H, s*.866)):
        for u in np.arange((j % 2)*s/2, W+1, s): r = s*.30; q.ellipse([u-r, v-r, u+r, v+r], fill=255)
    atlas.paste(Image.new('RGB', im.size, col(bar)), tuple(int(v) for v in P(m, m)), im)
    for j, v in enumerate(np.arange(0, (b-m), 22*.866)):
        for i, u in enumerate(np.arange((j % 2)*11, w-2*m+1, 22)): u < w-2*m-3 and v < b-m-3 and disc(P, m+u, m+v, 4.2, petal[(i+j) % len(petal)])
    rect(P, 0, b, w, b+4, 'black'); rect(P, m, b+10, w-m, h-m, panel); flower(P, w/2, (b+h)/2, (h-b)*.30, 8, bg=None)
    rect(P, 0, 0, w, h, None, 'black', 2)
flowerdoor('door', 1024, 328, 110, 250, 'turq', 'paper', 'leaf', ('red', 'white', 'ochre', 'sky'), 'deep'); flowerdoor('doorr', 1136, 328, 110, 250, 'red', 'paper', 'wood', ('ochre', 'white'), 'wine'); flowerdoor('doorg', 1248, 328, 110, 250, 'gold', 'goldd', 'gold', ('cream', 'gold'), 'goldd')
P = region('glassdoor', 1360, 328, 200, 250, 'iron')
for i in range(2): rect(P, 6+i*97, 6, 97+i*97, 244, (70, 84, 86)); rect(P, 12+i*97, 12, 91+i*97, 238, (44, 54, 58)); rect(P, 84+i*20-4 if i else 86, 118, 90 if not i else 112, 150, 'brass')

def panel(n, x, y, w, h, bg='cream', line_='wine'):      # 벽 한 칸: 노란 회벽에 검붉은 테와 흰 줄
    P = region(n, x, y, w, h, line_); rect(P, 7, 7, w-7, h-7, 'white'); rect(P, 10, 10, w-10, h-10, 'black'); rect(P, 12, 12, w-12, h-12, bg); return P
panel('wall', 0, 516, 256, 128); panel('wallw', 256, 516, 256, 128, 'paper', 'brown'); panel('wallg', 512, 516, 256, 128, 'turq', 'wine')
def sansu(n, x, seed):      # 벽 그림: 산과 구름, 소나무. 전통 화조·산수의 틀로 새로 그린 것
    r = np.random.default_rng(seed); P = panel(n, x, 648, 200, 128, (206, 214, 204), 'wine')
    for k in range(3):
        c = [(150, 178, 178), (104, 146, 142), (66, 112, 100)][k]; xs = np.linspace(14, 186, 30); ph = r.random(3)*6; ys = 58+k*17-13*np.abs(np.sin(xs*.024+ph[0]))-8*np.sin(xs*.06+ph[1])-3*np.sin(xs*.17+ph[2]); poly(P, [(a, min(113, b)) for a, b in zip(xs, ys)]+[(186, 114), (14, 114)], c)
    for k in range(4): cx, cy = 26+r.random()*140, 40+r.random()*46; [disc(P, cx+q*11, cy+abs(q)*2, 9-abs(q)*2, 'white', 4) for q in (-2, -1, 0, 1, 2)]
    tx = 30+r.random()*130; line(P, [(tx, 114), (tx+6, 92), (tx-3, 74), (tx+5, 56)], 'woodd', 4); [disc(P, tx+a, b, 17, (36, 92, 66), 6) for a, b in ((-12, 76), (14, 68), (2, 54))]; disc(P, 160-tx*.3, 30, 8, 'verm')
def hwajo(n, x, seed):      # 벽 그림: 연못의 연꽃과 새
    r = np.random.default_rng(seed); P = panel(n, x, 648, 200, 128, (64, 146, 142), 'wine')
    for k in range(6): cx, cy = 26+k*29+r.random()*8, 72+r.random()*24; line(P, [(cx, 114), (cx+r.random()*8-4, cy)], 'deep', 2.5); disc(P, cx, cy, 17, (32, 98, 72), 7); disc(P, cx, cy-1, 12, (62, 134, 90), 4)
    for k in range(4): cx, cy = 38+k*42, 36+r.random()*18; line(P, [(cx, 90), (cx, cy)], 'deep', 2.5); [poly(P, [(cx, cy+8), (cx+a-4, cy-4), (cx+a, cy-13+abs(a)*.4), (cx+a+4, cy-4)], c) for a, c in ((-12, 'lotus'), (12, 'lotus'), (-6, 'pink'), (6, 'pink'), (0, 'white'))]
for i in range(3): sansu(f'mural{i}', i*204, 20+i); hwajo(f'mural{i+3}', 612+i*204, 40+i)
P = region('soffit', 0, 780, 256, 128, (222, 206, 160))      # 발코니 밑면: 크림빛 바탕에 연꽃 매듭 셋
rect(P, 0, 0, 256, 9, 'turq'); rect(P, 0, 119, 256, 128, 'turq'); rect(P, 0, 9, 256, 12, 'white'); rect(P, 0, 116, 256, 119, 'white')
for a, r in ((48, 20), (128, 32), (208, 20)): disc(P, a, 64, r*1.25, 'white', r*1.05); disc(P, a, 64, r*1.18, 'black', r*.98); flower(P, a, 64, r*.95, 8, bg='blue')
P = region('ceil', 260, 780, 128, 128, 'red'); rect(P, 12, 12, 116, 116, 'leaf'); rect(P, 17, 17, 111, 111, 'deep'); flower(P, 64, 64, 43, 8, bg='turq')
P = region('gceil', 392, 780, 128, 128, 'goldd'); rect(P, 10, 10, 118, 118, 'gold'); rect(P, 15, 15, 113, 113, 'wine'); flower(P, 64, 64, 44, 8, bg='black', cols=('gold', 'cream', 'gold', 'red', 'gold'))
P = region('flower', 524, 780, 60, 60, 'deep'); flower(P, 30, 30, 30, 8, ('white', 'verm', 'white', 'red', 'ochre'), 'dark')
P = region('flyend', 588, 780, 60, 60, 'white'); rect(P, 5, 5, 55, 55, 'turq'); flower(P, 30, 30, 23, 4, ('white', 'white', 'leaf', 'white', 'verm'), 'deep')
for n, x, a, b in (('disc', 652, 'tile', 'tiled'), ('gdisc', 716, 'gtile', 'gtiled')):
    P = region(n, x, 780, 60, 60, a); [disc(P, 30, 30, r, tuple(int(v*k) for v in C[a])) for r, k in ((29, 1.3), (24, .75), (21, 1.15))]; flower(P, 30, 30, 17, 8, (b, a, b, a, a))
for n, x, a, b in (('drip', 780, 'tile', 'tiled'), ('gdrip', 880, 'gtile', 'gtiled')):
    P = region(n, x, 780, 96, 60, a); rect(P, 3, 4, 93, 56, None, tuple(int(v*1.35) for v in C[a]), 3); [curl(P, 18+i*20, 32, 10, b, 3, i) for i in range(4)]
P = region('rafter', 524, 844, 252, 30, 'deep')
for a, b, c in ((0, 146, 'turq'), (150, 158, 'white'), (158, 174, 'blue'), (174, 180, 'white'), (180, 200, 'verm'), (200, 206, 'white'), (206, 224, 'leaf'), (224, 230, 'black'), (230, 252, 'verm')): rect(P, a, 0, b, 30, c)
P = region('fly', 524, 878, 252, 30, 'leaf')
for a, b, c in ((0, 168, 'turq'), (170, 178, 'white'), (178, 200, 'verm'), (200, 206, 'white'), (206, 252, 'leaf')): rect(P, a, 0, b, 30, c)
P = region('grafter', 780, 844, 252, 30, 'goldd')
for a, b, c in ((0, 140, 'maroon'), (150, 158, 'gold'), (158, 174, 'red'), (174, 180, 'gold'), (180, 206, 'black'), (206, 224, 'gold'), (224, 252, 'red')): rect(P, a, 0, b, 30, c)
def arm(n, x, a, b, c): P = region(n, x, 912, 200, 72, a); rect(P, 0, 0, 200, 72, None, b, 6); rect(P, 9, 9, 191, 63, None, 'white' if n[0] != 'g' else 'gold', 2); [curl(P, 34+i*44, 36, 19, c[i % len(c)], 5, i*1.4) for i in range(4)]
arm('arm', 0, 'turq', 'leaf', ('white', 'verm')); arm('tongue', 204, 'deep', 'verm', ('verm', 'ochre')); arm('garm', 408, 'maroon', 'gold', ('gold', 'cream')); arm('gtongue', 612, 'black', 'gold', ('gold', 'red'))
def gable(n, x, bg, a, b, c):      # 합각: 가운데 둥근 창 자리의 연꽃과 넝쿨
    P = region(n, x, 988, 400, 200, bg); disc(P, 200, 118, 58, 'ochre'); disc(P, 200, 118, 55, a); disc(P, 200, 118, 48, b); flower(P, 200, 118, 44, 8, bg='deep')
    for s in (-1, 1): [curl(P, 200+s*(86+i*38), 150-i*2, 24-i*4, c[i % len(c)], 6, 1.2 if s > 0 else 2, s) for i in range(4)]; [curl(P, 200+s*(60+i*26), 70+i*22, 13, c[(i+1) % len(c)], 4, i, -s) for i in range(3)]
gable('gable', 0, (152, 34, 28), 'blue', 'leaf', ('leaf', 'sky', 'ochre')); gable('ggable', 404, 'wine', 'gold', 'black', ('gold', 'cream'))
P = region('brick', 808, 988, 256, 128, (152, 140, 122))
for j in range(8):
    for i in range(8+j % 2): k = rg.uniform(.82, 1.08); rect(P, max(0, i*32-(j % 2)*16+1), j*16+1, min(256, i*32+30-(j % 2)*16), j*16+14.5, tuple(int(v*k) for v in (150, 108, 84)))
P = region('kkot', 1068, 988, 256, 128, (196, 186, 160))      # 꽃담: 벽돌 무늬 사이의 기와 꽃
for j in range(3):
    for i in range(6): x, y = 22+i*43+(j % 2)*20, 22+j*42; [disc(P, x+cos(a)*8, y+sin(a)*8, 7, (142, 84, 58)) for a in np.arange(5)/5*2*pi]; disc(P, x, y, 5, 'ochre')
# 난간 살: 붉은 난간의 청록 판, 흰 돌난간. 먼 난간의 단순한 판에 쓴다
P = region('railr', 1024, 584, 256, 64, (60, 22, 22)); rect(P, 0, 0, 256, 9, 'red'); rect(P, 0, 50, 256, 64, 'red'); [(rect(P, i*32+10, 9, i*32+22, 50, 'red'), rect(P, i*32+12, 9, i*32+20, 16, 'mint')) for i in range(8)]
P = region('railw', 1284, 584, 256, 64, (120, 116, 108)); rect(P, 0, 0, 256, 11, 'stone'); rect(P, 0, 52, 256, 64, 'stone'); [disc(P, i*32+16, 32, 11, 'stone', 22) for i in range(8)]
P = region('eave', 1024, 652, 256, 64, 'deep')      # 먼 지붕의 처마 밑: 서까래와 부연을 한 장에
[(rect(P, i*16+3, 0, i*16+11, 40, 'turq'), rect(P, i*16+3, 30, i*16+11, 36, 'verm'), rect(P, i*16+4, 44, i*16+12, 60, 'leaf'), rect(P, i*16+4, 56, i*16+12, 60, 'white')) for i in range(16)]
P = region('geave', 1284, 652, 256, 64, 'black'); [(rect(P, i*16+3, 0, i*16+11, 40, 'maroon'), rect(P, i*16+3, 30, i*16+11, 36, 'gold'), rect(P, i*16+4, 44, i*16+12, 60, 'goldd'), rect(P, i*16+4, 56, i*16+12, 60, 'gold')) for i in range(16)]
P = region('gongpo', 1024, 720, 256, 96, 'deep')      # 먼 공포 띠
for i in range(4): x = i*64+32; [rect(P, x-10-k*7, 78-k*24, x+10+k*7, 90-k*24, ('verm', 'leaf', 'sky', 'verm')[k]) for k in range(4)]; rect(P, x-5, 10, x+5, 92, 'red'); disc(P, x+32 if i < 3 else 0, 56, 12, 'verm'); disc(P, x+32 if i < 3 else 0, 56, 7, 'white')
P = region('ggongpo', 1284, 720, 256, 96, 'black')
for i in range(4): x = i*64+32; [rect(P, x-10-k*7, 78-k*24, x+10+k*7, 90-k*24, ('gold', 'red', 'gold', 'goldd')[k]) for k in range(4)]; rect(P, x-5, 10, x+5, 92, 'maroon'); disc(P, x+32 if i < 3 else 0, 56, 12, 'gold'); disc(P, x+32 if i < 3 else 0, 56, 7, 'wine')
P = region('pobyeok', 1024, 820, 128, 128, 'deep'); disc(P, 64, 74, 41, 'leaf'); disc(P, 64, 74, 37, 'deep'); disc(P, 64, 74, 32, 'turq'); flower(P, 64, 74, 28, 8, bg='blue', cols=('pink', 'verm', 'cream', 'red', 'ochre')); [curl(P, 64+s*46, 28, 13, 'leaf', 4, 1, s) for s in (-1, 1)]
P = region('gpobyeok', 1156, 820, 128, 128, 'wine'); disc(P, 64, 74, 44, 'gold'); disc(P, 64, 74, 38, 'black'); flower(P, 64, 74, 31, 8, bg='goldd', cols=('gold', 'cream', 'gold', 'red', 'gold')); [curl(P, 64+s*46, 28, 13, 'gold', 4, 1, s) for s in (-1, 1)]
P = region('juryeon', 1580, 328, 28, 200, 'black'); rect(P, 2, 2, 26, 198, None, 'verm', 2)      # 주련: 글씨 대신 붓자국 같은 무늬
for i in range(9): y = 16+i*20; line(P, [(8, y), (20, y-2)], 'white', 2.4); line(P, [(14, y-6), (13, y+7)], 'white', 2.4); line(P, [(9, y+7), (19, y+5)], 'white', 2)
def sign(n, x, y, w, h, text, fg='gold', bg='black', edge='verm', px=None):
    P = region(n, x, y, w, h, edge); rect(P, 5, 5, w-5, h-5, 'white'); rect(P, 8, 8, w-8, h-8, 'turq'); rect(P, 13, 13, w-13, h-13, bg); k = len(text); px = px or min((w-34)/k*1.02, (h-30)*.98); f = ImageFont.truetype(FONT, int(px*SS))
    for i, ch in enumerate(text): D.text(P(w/2+(i-(k-1)/2)*(w-34)/k, h/2), ch, font=f, fill=col(fg), anchor='mm', stroke_width=int(px*.018*SS), stroke_fill=col(fg))
# 현판은 오른쪽에서 왼쪽으로 읽는다. 글씨는 글꼴로 새로 썼다
SG = [('s_ilju', '門柱一'), ('s_cheon', '門王天'), ('s_ingwang', '堂光仁'), ('s_chongmu', '院務總'), ('s_seolbeop', '殿寶法說'), ('s_hyangjeok', '堂積香'), ('s_gwaneum', '殿音觀'), ('s_dohyang', '堂香到'), ('s_sambo', '堂寶三'), ('s_seolseon', '堂禪說'), ('s_gwangmyeong', '殿明光'), ('s_yeokdae', '殿師祖代歷'), ('s_daejo', '殿師祖大'), ('s_jong', '樓鐘梵'), ('s_temple', '寺仁救')]
for i, (n, t) in enumerate(SG): sign(n, (i % 5)*250, 1192+(i//5)*84, 246, 80, t, bg='black' if n != 's_daejo' else 'wine')
P = region('plaster', 1324, 988, 128, 128, (224, 220, 208)); P = region('bell', 1456, 988, 128, 128, (74, 84, 66)); rect(P, 0, 8, 128, 20, (104, 112, 84)); rect(P, 0, 104, 128, 118, (104, 112, 84)); [flower(P, 16+i*32, 40, 11, 6, ((96, 104, 78),)*5) for i in range(4)]; disc(P, 64, 80, 14, (110, 116, 86)); flower(P, 64, 80, 13, 8, ((86, 94, 70), (112, 118, 90), (86, 94, 70), (112, 118, 90), (120, 124, 96)))
P = region('drum', 1588, 988, 128, 128, (214, 186, 140)); disc(P, 64, 64, 62, (222, 196, 150)); disc(P, 64, 64, 34, 'verm'); D.pieslice([*P(30, 30), *P(98, 98)], 20, 200, fill=col('blue')); disc(P, 64, 64, 11, 'ochre')
# 안쪽: 불단 앞판, 마루, 닫집 술, 연등
P = region('altar', 0, 1450, 512, 128, 'wine'); rect(P, 0, 0, 512, 10, 'gold'); rect(P, 0, 118, 512, 128, 'gold')
for i in range(4): rect(P, 10+i*126, 18, 122+i*126, 110, 'black', 'gold', 4); vines(P, 20+i*126, 22, 114+i*126, 106, 2, 20, ('gold', 'lotus', 'leaf'), 4); flower(P, 66+i*126, 64, 24, 8, bg='red', cols=('gold', 'cream', 'gold', 'red', 'gold'))
P = region('maru', 516, 1450, 256, 256, (126, 74, 38))
for j in range(8):
    for i in range(3): k = rg.uniform(.84, 1.14); a = i*110-(j % 2)*50; rect(P, max(0, a+1), j*32+1, min(256, a+109), j*32+31, tuple(int(v*k) for v in (150, 92, 48))); [line(P, [(max(0, a+4), j*32+6+q*6), (min(256, a+106), j*32+6+q*6)], tuple(int(v*k*.93) for v in (150, 92, 48)), 1) for q in range(5)]
P = region('gcol', 776, 1450, 128, 256, 'red')      # 금빛 용 대신 구름과 연꽃 넝쿨을 감은 기둥
for i in range(9): curl(P, 24+(i*53) % 90, 20+i*27, 17, 'gold', 4, i, 1 if i % 2 else -1); disc(P, 24+(i*53+44) % 90, 26+i*27, 5, 'gold')
P = region('tangka', 1300, 1192, 330, 420, 'wine')      # 후불벽: 빛살과 구름, 연꽃. 인물은 그리지 않는다
rect(P, 8, 8, 322, 412, 'gold'); rect(P, 16, 16, 314, 404, (30, 52, 58))
for i in range(48): a = i/48*2*pi; poly(P, [(165, 190), (165+cos(a)*(126+20*(i % 2)), 190+sin(a)*(150+24*(i % 2))), (165+cos(a+.055)*(126+20*(i % 2)), 190+sin(a+.055)*(150+24*(i % 2)))], ('gold', 'goldd', 'ochre')[i % 3])
rect(P, 0, 0, 330, 16, 'wine'); rect(P, 0, 404, 330, 420, 'wine'); rect(P, 0, 0, 16, 420, 'wine'); rect(P, 314, 0, 330, 420, 'wine')
for r, c in ((112, 'gold'), (104, 'deep'), (92, 'turq'), (80, 'gold'), (74, 'wine')): disc(P, 165, 190, r, c, r*1.05)
for k in range(12): x, y = 34+(k*79) % 262, (46, 350, 372)[k % 3]+(k*17) % 22; [disc(P, x+q*10, y+abs(q)*2, 10-abs(q)*2, ('white', 'sky', 'pink')[k % 3], 6) for q in (-2, -1, 0, 1, 2)]
for k in range(5): flower(P, 60+k*52, 380, 17, 8, bg='leaf')
P = region('lantern', 1636, 1192, 160, 80, 'white'); [poly(P, [(i*20, 80), (i*20+10, 6), (i*20+20, 80)], (232, 232, 232) if i % 2 else (206, 206, 206)) for i in range(8)]
P = region('photo', 1636, 1276, 160, 80, 'stone')      # 비석 글 자리의 결
[line(P, [(10+i*9, 8), (10+i*9, 70)], (150, 146, 138), 1.4) for i in range(17)]
atlas = atlas.resize((AW, AW), Image.LANCZOS); _a = np.asarray(atlas).astype(np.float32); _a *= 1+.045*np.random.default_rng(1).normal(size=_a.shape[:2])[..., None]; atlas = Image.fromarray(np.clip(_a, 0, 255).astype(np.uint8))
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
            for i in range(cols+1): k = r.uniform(.84, 1.12); w = n/cols; x = i*w-(j % 2)*w/2; q.rectangle([x+2, j*h+2, x+w-3, j*h+h-3], fill=tuple(int(v*k) for v in base))
        im = np.asarray(p).astype(float)
    return Image.fromarray(np.clip(im*(1+var*(s-.5)[..., None])*(1+.03*r.normal(size=(n, n, 1))), 0, 255).astype(np.uint8))
TEX = dict(Deco=atlas, Tile=tiletex(C['tile'], (40, 41, 45)), GTile=tiletex(C['gtile'], (98, 56, 22)), BTile=tiletex(C['bluetile'], (22, 50, 74)), RTile=tiletex(C['maroontile'], (52, 30, 28)), Stone=grain(512, (198, 194, 184), .20, 4), Block=grain(512, (178, 166, 146), .22, 5, (8, 5)))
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
        if m in ('Stone', 'Block'): L = 3.2 if m == 'Stone' else 3.0; s.stone(m, V, f, L)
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
    def __init__(s, kind, X, Y, ze, zr, lift=.7, cx=.5, cy=.5, xi=0, yi=0, xf=None, k=.32, n=2.4, step=.34):
        s.kind, s.X, s.Y, s.ze, s.zr, s.lift, s.cx, s.cy, s.xi, s.yi, s.k, s.n, s.step = kind, X, Y, ze, zr, lift, cx, cy, xi, yi, k, n, step; s.XK, s.YK = X+cx, Y+cy; s.xf = xf if xf is not None else xi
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
        x0 = s.side0(y); h = s.zr if s.kind == 'hip' and y < 1e-6 else s.F(max(s.hipx(max(y, 0 if s.kind == 'hip' else s.yi)), 0), y if s.kind == 'hip' else max(y, s.yi)); t = (x-x0)/(s.ex(y)-x0); return h+(s.zs(y)-h)*s.p(t)
    def front0(s, x):
        if x <= s.xi: return s.yi if s.kind == 'skirt' else 0
        if s.kind == 'gable' and x < s.xf: return s.yi*sqrt((x-s.xi)/(s.xf-s.xi))
        return max(0, s.hipy(x))
    gx = lambda s, y: s.xi+(s.xf-s.xi)*(y/s.yi)**2      # 합각 쪽 지붕 끝선
LOOKS = dict(gray=dict(m='Tile', tile='tile', dark='tiled', disc='disc', drip='drip', raf='rafter', fly='fly', flyend='flyend', cap='flower', eave='eave', board='dark', edge='leaf', arm='arm', tongue='tongue', a1='verm', a2='pink', a3='leaf', beam='beam', beam2='beam2', po='pobyeok', gong='gongpo', gable='gable', chu='verm', chu2='turq', gb='red'),
             gold=dict(m='GTile', tile='gtile', dark='gtiled', disc='gdisc', drip='gdrip', raf='grafter', fly='grafter', flyend='gdisc', cap='gdisc', eave='geave', board='black', edge='gold', arm='garm', tongue='gtongue', a1='gold', a2='red', a3='gold', beam='gbeam', beam2='gbeam2', po='gpobyeok', gong='ggongpo', gable='ggable', chu='goldd', chu2='maroon', gb='wine'))
LOOKS['teal'] = dict(LOOKS['gray'], m='BTile', tile='bluetile', dark='tiled'); LOOKS['maroon'] = dict(LOOKS['gray'], m='RTile', tile='maroontile', dark='tiled')
def tilerow(g, L, pts, across, w):
    """기와 한 줄: 수키와의 등과 양옆 암키와. 끝에는 막새"""
    r = w*.29; prof = [(-w/2, -.03), (-r, .012), (-r*.62, .088), (r*.62, .088), (r, .012), (w/2, -.03)]; P = np.asarray(pts, float); a = np.array(across, float); n = len(P); m = len(prof); V = (P[:, None]+np.array([q for q, _ in prof])[None, :, None]*a+np.array([[0, 0, b] for _, b in prof])[None]).reshape(-1, 3)
    S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])/1.3; F = [[i*m+j, i*m+j+1, (i+1)*m+j+1, (i+1)*m+j] for i in range(n-1) for j in range(m-1)]; g.add(L['m'], V, F, [[(j/m, -S[i]), ((j+1)/m, -S[i]), ((j+1)/m, -S[i+1]), (j/m, -S[i+1])] for i in range(n-1) for j in range(m-1)], True)
    e = P[-1]; d = P[-1]-P[-2]; d[2] = 0; d /= np.linalg.norm(d); e = e+d*.02+A(0, 0, .02); z = A(0, 0, 1.); T = (np.arange(6)+.5)/6*2*pi; (x0, y0), (x1, _), (_, y1), _ = uvr(L['disc']); g.add('Deco', [e+a*cos(t)*(r+.015)+z*sin(t)*(r+.015) for t in T], [list(range(6))], [[((x0+x1)/2+cos(t)*(x1-x0)*.48, (y0+y1)/2+sin(t)*(y1-y0)*.48) for t in T]])
    q = e+a*w/2-d*.03; u = w/2-r*.35; g.quad('Deco', [q-a*u-z*.15, q+a*u-z*.15, q+a*u+z*.0, q-a*u+z*.0], uvr(L['drip']))
def ridge(g, L, pts, w, h, base=.12, body='plaster'):
    """마루: 회를 바른 옆면과 기와 덮개"""
    P = np.asarray(pts, float); n = len(P); V = []; K = []; Z = A(0, 0, 1.)
    for i, p in enumerate(P): d = P[min(n-1, i+1)]-P[max(0, i-1)]; a = A(-d[1], d[0], 0); a /= np.linalg.norm(a); q = p-Z*base; V += [q+a*w/2, q+a*w*.43+Z*(h+base), q-a*w*.43+Z*(h+base), q-a*w/2]; k = w*.64; K += [p+a*k+Z*h, p+a*k*.7+Z*(h+.11), p-a*k*.7+Z*(h+.11), p-a*k+Z*h]
    g.c('tile' if body == 'tile' else L['tile'], V, [[i*4+j, i*4+j+1, i*4+j+5, i*4+j+4] for i in range(n-1) for j in range(3)]+[[0, 1, 2, 3], [4*n-1, 4*n-2, 4*n-3, 4*n-4]]); g.c(L['tile'] if body != 'tile' else 'tiled', K, [[i*4+j, i*4+(j+1) % 4, i*4+(j+1) % 4+4, i*4+j+4] for i in range(n-1) for j in range(4)]+[[0, 1, 2, 3], [4*n-1, 4*n-2, 4*n-3, 4*n-4]])
def roof_hi(R, look, xp, yp, zp, rs=1., chw=1., top=True):
    """가까이서 보는 지붕 4분의 1. xp, yp, zp: 도리의 자리와 높이"""
    g = Geo(); L = LOOKS[look]; s = R.step; seg = lambda q: max(2, ceil(q/1.5)); Z = A(0, 0, 1.)
    for i in range(int(R.XK/s)):
        x = (i+.5)*s; y0, y1 = R.front0(x), R.ey(x)
        if y1-y0 > .15: tilerow(g, L, [(x, y, R.F(x, y)) for y in np.linspace(y0, y1, seg(y1-y0)+1)], (-1, 0, 0), s)
    for j in range(int(R.YK/s)):
        y = (j+.5)*s; x0, x1 = R.side0(y), R.ex(y)
        if x1-x0 > .15: tilerow(g, L, [(x, y, R.G(x, y)) for x in np.linspace(x0, x1, seg(x1-x0)+1)], (0, 1, 0), s)
    def side(L0, Lk, eave, zf, pl, T, flip):      # 처마 밑: 서까래(둥근)와 부연(네모). 모서리는 부챗살로 모은다
        fan = max(0., L0-2.6*rs); inner = lambda u: u if u <= fan else fan+(L0-fan)*(u-fan)/(Lk-fan); O = lambda q: q[::-1] if flip else q
        def pts(u): I = A(inner(u), pl, zp+.12); E = A(u, eave(u)-.12, zf(u)-.20); M = I+(E-I)*.60; M[2] -= .09; return I, M, E
        us = [(i+.5)*s*1.08 for i in range(int(Lk/s/1.08))]; pr = None
        for u in np.linspace(0, Lk, max(5, int(Lk/1.4))):
            q = pts(u)
            if pr:
                for a, b in ((0, 1), (1, 2)): g.c(L['board'], [T(pr[a]), T(q[a]), T(q[b]), T(pr[b])], [O([0, 1, 2, 3])])
                for a, b, c in ((-.05, .02, L['edge']), (.02, .14, L['dark'])): g.c(c, [T(pr[2]+A(0, .05, a)), T(q[2]+A(0, .05, a)), T(q[2]+A(0, .05, b)), T(pr[2]+A(0, .05, b))], [O([3, 2, 1, 0])])
            pr = q
        for u in us:
            I, M, E = pts(u); g.tube([T(I-Z*.085), T(I+(M-I)*1.12-Z*.085)], .08, 5, uv=L['raf'], cap=L['cap']); g.bar(T(M+(E-M)*-.2-Z*.012), T(E-A(0, .02, .012)), .10, .115, uv=L['fly'], cap=L['flyend'], top=False)
        g.c(L['board'], [T(A(0, pl-1.2, zp+.1)), T(A(max(.1, L0-1.2), pl-1.2, zp+.1)), T(A(L0, pl, zp+.1)), T(A(0, pl, zp+.1))], [O([0, 1, 2, 3])]); g.tube([T(A(0, pl, zp-.06)), T(A(L0+.25, pl, zp-.06))], .15*rs, 6, L['chu2'])
    side(xp, R.XK, R.ey, R.zf, yp, lambda p: A(p[0], p[1], p[2]), True); side(yp, R.YK, R.ex, R.zs, xp, lambda p: A(p[1], p[0], p[2]), False)
    K = A(R.XK, R.YK, R.ze+R.lift); B0 = A(xp-.5, yp-.5, zp+.05); B1 = B0+(K-B0)*.62-Z*.28; d = K-B0; d[2] = 0; d /= np.linalg.norm(d); g.bar(B0, B1, .26*rs, .36*rs, L['chu']); g.bar(B0+(K-B0)*.5-Z*.06, K-d*.12-Z*.16, .22*rs, .30*rs, L['chu2'])      # 추녀와 사래
    marks(g, R, L, rs, chw, top); return g
def marks(g, R, L, rs, chw, top, n=9):      # 마루와 합각
    I = (R.xf, R.yi if R.kind != 'hip' else 0); P = [(I[0]+(R.XK-I[0])*t, I[1]+(R.YK-I[1])*t) for t in np.linspace(.03, .965, n)]; P = [A(x, y, R.F(x, y)+.05) for x, y in P]; w, h = .34*rs, .40*rs; ridge(g, L, P, w, h, .25); d = P[-1]-P[-2]
    silhouette(g, YONGDU, P[-1]+A(0, 0, h+.05)-d/np.linalg.norm(d)*.4, d, .24, L['tile'], sc=.95*rs)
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
    us = sorted(set([0]+([R.xi] if R.kind != 'hip' else [])+list(np.linspace(0, R.XK, 9)))); sheet(us, lambda x: min(R.front0(x), R.ey(x)-.02), R.ey, R.F, lambda u, v, z: A(u, v, z), False, lambda u: A(min(u, xp), yp, zp+.05)); us = list(np.linspace(0, R.YK, 8)); sheet(us, lambda y: min(R.side0(y), R.ex(y)-.02), R.ex, lambda u, v: R.G(v, u), lambda u, v, z: A(v, u, z), True, lambda u: A(xp, min(u, yp), zp+.05))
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
def bracket_lo(look, n=2, s=.34, th=.34):
    g = Geo(); L = LOOKS[look]; H = .2+(n+2)*th; V = []
    for k, (o, w) in enumerate(((.1, .27), (s*n*.7, .45), (s*n+.25, .52))): V += [(-w, o, H*k/2), (w, o, H*k/2)]
    U = uvr(L['gong'], 0, 0, .25, 1); V_ = lambda t: U[0][1]+(U[2][1]-U[0][1])*t; g.add('Deco', V, [[1, 0, 2, 3], [3, 2, 4, 5]], [[(U[1][0], V_(0)), (U[0][0], V_(0)), (U[0][0], V_(.5)), (U[1][0], V_(.5))], [(U[1][0], V_(.5)), (U[0][0], V_(.5)), (U[0][0], V_(1)), (U[1][0], V_(1))]]); g.c(L['a1'], [(-.27, .1, 0), (-.45, s*n*.7, H/2), (-.52, s*n+.25, H), (-.3, 0, H), (.27, .1, 0), (.45, s*n*.7, H/2), (.52, s*n+.25, H), (.3, 0, H)], [[3, 2, 1, 0], [4, 5, 6, 7]]); return g
RAIL = 1.6
def rail_red(hi):
    """붉은 계자난간 한 칸(1.6m, +x로 뻗고 바깥은 +y). 밖으로 휜 살과 옥색 머리"""
    g = Geo(); H = 1.02
    if not hi: g.quad('Deco', [(RAIL, .06, 0), (0, .06, 0), (0, .12, H), (RAIL, .12, H)], uvr('railr')); g.quad('Deco', [(0, -.04, 0), (RAIL, -.04, 0), (RAIL, .04, H), (0, .04, H)], uvr('railr')); g.c('red', [(0, .04, H), (RAIL, .04, H), (RAIL, .12, H), (0, .12, H)], [[0, 1, 2, 3]]); return g
    g.box((0, -.05, .02), (RAIL, .07, .16), 'red', '-x +x -z'); g.box((0, -.03, .40), (RAIL, .05, .47), 'red', '-x +x'); g.tube([(0, .17, H), (RAIL, .17, H)], .055, 6, 'red')
    for i in range(4): x = (i+.5)*RAIL/4; silhouette(g, [(-.05, .14), (.07, .14), (.02, .34), (.03, .52), (.16, .74), (.23, .88), (.15, .94), (.06, .84), (-.05, .60), (-.07, .36)], (x, 0, 0), (0, 1), .085, 'red'); g.box((x-.055, .10, .86), (x+.055, .25, .985), 'mint', '')
    for i in range(4): x = i*RAIL/4; g.box((x+.10, -.02, .17), (x+.30, .02, .39), 'turq', '-x +x -z +z')
    return g
def rail_stone(hi):
    """흰 돌난간 한 칸: 연꽃 봉오리 기둥, 하엽동자, 둥근 돌란대"""
    g = Geo(); H = .98; m = 'Stone'
    if not hi: g.quad('Deco', [(RAIL, .07, 0), (0, .07, 0), (0, .07, H*.92), (RAIL, .07, H*.92)], uvr('railw')); g.quad('Deco', [(0, -.07, 0), (RAIL, -.07, 0), (RAIL, -.07, H*.92), (0, -.07, H*.92)], uvr('railw')); g.c('stone', [(0, -.07, H*.92), (RAIL, -.07, H*.92), (RAIL, .07, H*.92), (0, .07, H*.92)], [[0, 1, 2, 3]]); g.box((-.12, -.12, 0), (.12, .12, H+.16), 'stone', '-z'); return g
    g.box((-.13, -.13, 0), (.13, .13, H+.04), m=m, skip='-z'); g.lathe([(.10, H+.04), (.15, H+.12), (.13, H+.24), (.05, H+.33), (.0, H+.35)], 8, m=m); g.box((.13, -.09, .0), (RAIL-.13, .09, .14), m=m, skip='-x +x -z'); g.tube([(.1, 0, H-.12), (RAIL-.1, 0, H-.12)], .085, 7, m=m, col='stone')
    for x in (.48, RAIL-.48): g.lathe([(.10, .14), (.13, .22), (.09, .36), (.15, .50), (.21, .62), (.16, .72), (.08, .80)], 8, (x, 0), m=m, sy=.62)
    return g
def lantern():      # 연등: 주름진 공 모양. 원점은 가운데
    g = Geo(); g.lathe([(.03, -.24), (.16, -.20), (.26, -.10), (.29, 0), (.26, .11), (.16, .20), (.05, .24)], 12, uv='lantern', m='Lantern'); g.lathe([(.055, .24), (.05, .29)], 6, col='ochre'); g.lathe([(.03, -.24), (.05, -.30), (.02, -.48)], 5, col='verm'); return g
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
