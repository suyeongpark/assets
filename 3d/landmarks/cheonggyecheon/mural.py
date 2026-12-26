"""능행 반차도 벽화: 자리와 길이, 도판의 크기만 실제에 맞추고 그림은 모두 여기서 새로 그린다."""
import numpy as np
from math import sin, cos, pi
from PIL import Image, ImageDraw
from kit import part, save, mat, SIZE
from shape import *
from canyon import W, w1, gname, CHUNK
INK = (38, 34, 34, 255); K = 3; AW, AH = 2048, 896
RED, BLUE, YEL, GRN, WHT, GRY = (188, 58, 42), (44, 68, 140), (214, 168, 62), (72, 118, 84), (232, 228, 216), (128, 140, 150); SKIN = (238, 206, 172); FUR = [(222, 196, 150), (150, 104, 68), (206, 208, 210), (92, 74, 64)]
class Pen:
    def __init__(s, w, h): s.w, s.h = w, h; s.im = Image.new('RGBA', (w*K, h*K), (240, 238, 230, 0)); s.d = ImageDraw.Draw(s.im)
    def poly(s, P, c, w=1.6): P = [(x*K, y*K) for x, y in P]; s.d.polygon(P, fill=c); s.d.line(P+P[:2], fill=INK, width=int(w*K), joint='curve')
    def line(s, P, w=1.6, c=INK): s.d.line([(x*K, y*K) for x, y in P], fill=c, width=max(1, int(w*K)), joint='curve')
    def oval(s, x, y, a, b, c, w=1.6): s.d.ellipse([(x-a)*K, (y-b)*K, (x+a)*K, (y+b)*K], fill=c, outline=INK, width=int(w*K))
def man(p, x, y, h, robe, sash, hat=0, hold=0, step=0, legs=True):
    """왼쪽으로 걷는 사람. x, y는 발 자리, h는 키[화소]"""
    u = h/100; Q = lambda a, b: (x+a*u, y-b*u)
    if legs:
        for f, o in ((step, 1), (-step, -1)): p.poly([Q(-6+f*5, 20), Q(4+f*5, 20), Q(1+f*12, 4), Q(-6+f*12, 4)], WHT, 1.2); p.poly([Q(-10+f*12, 4), Q(2+f*12, 5), Q(2+f*12, 0), Q(-12+f*12, 0)], (44, 40, 44), 1)
    if hold == 1: p.line([Q(-16, 2), Q(-13, 138)], 1.8); p.poly([Q(-13, 136), Q(16, 128), Q(12, 112), Q(17, 98), Q(-14, 100)], sash)      # 깃발
    if hold == 2: p.line([Q(-22, 34), Q(16, 100)], 2.6)      # 어깨에 멘 막대
    if hold == 6: p.line([Q(-15, 8), Q(-12, 132)], 1.8); p.poly([Q(-12, 146), Q(-7, 132), Q(-12, 126), Q(-17, 132)], GRY, 1.2)      # 창
    p.poly([Q(-10, 68), Q(9, 69), Q(15, 40), Q(19, 15), Q(6, 12), Q(-14, 15), Q(-15, 40)], robe); p.line([Q(-2, 62), Q(-4, 14)], 1.1); p.line([Q(8, 38), Q(12, 16)], 1.); p.poly([Q(-14, 45), Q(14, 45), Q(14, 40), Q(-15, 40)], sash, 1.)
    p.poly([Q(-2, 66), Q(8, 64), Q(5, 46), Q(-14, 44), Q(-17, 50), Q(-5, 53)], robe, 1.4); p.oval(*Q(-16, 47), 3*u, 3*u, SKIN, 1.)
    p.oval(*Q(-1, 77), 8*u, 9.5*u, SKIN, 1.3); p.line([Q(-7, 78), Q(-4, 78)], 1.2); p.line([Q(-6, 71), Q(-7, 65)], 1.1)
    if hat == 0: p.oval(*Q(0, 84), 17*u, 3.6*u, (40, 38, 42), 1); p.poly([Q(-8, 85), Q(8, 85), Q(5, 97), Q(-5, 97)], (40, 38, 42), 1)
    elif hat == 1: p.oval(*Q(0, 84), 14*u, 3.4*u, (44, 42, 48), 1); p.oval(*Q(0, 90), 8*u, 7*u, (44, 42, 48), 1); p.line([Q(0, 96), Q(9, 106), Q(15, 104)], 2.4, (*RED, 255))
    elif hat == 2: p.poly([Q(-9, 82), Q(9, 82), Q(6, 100), Q(-2, 104), Q(-7, 98)], sash, 1.3)
    else: p.oval(*Q(0, 86), 9*u, 6*u, (44, 42, 48), 1); p.line([Q(8, 86), Q(17, 84)], 2.2); p.line([Q(-2, 90), Q(-2, 97)], 2.2)
    if hold == 3: p.oval(*Q(-18, 50), 10*u, 11*u, WHT, 1.6); p.oval(*Q(-18, 50), 6*u, 7*u, RED, 1.)      # 북
    if hold == 4: p.line([Q(-6, 72), Q(-26, 66)], 2.8, (*YEL, 255)); p.oval(*Q(-28, 65), 4.5*u, 5*u, YEL, 1.2)      # 나팔
    if hold == 5: p.line([Q(-15, 46), Q(-13, 118)], 1.8); p.oval(*Q(-13, 118), 17*u, 11*u, sash, 1.5); p.line([Q(-13, 129), Q(-13, 107)], 1.1)      # 부채꼴 의장
def horse(p, x, y, h, c, rider=None, sash=RED, step=0, blanket=RED):
    u = h/100; Q = lambda a, b: (x+a*u, y-b*u)
    for a, f in ((-34, step), (-24, -step), (26, step), (34, -step)): p.poly([Q(a-5, 34), Q(a+5, 34), Q(a+3+f*8, 4), Q(a-3+f*9, 4)], c, 1.3); p.poly([Q(a-4+f*9, 4), Q(a+4+f*8, 4), Q(a+4+f*8, 0), Q(a-5+f*9, 0)], (50, 44, 42), 1)
    p.line([Q(44, 56), Q(56, 48), Q(56, 22)], 5, (60, 50, 46, 255))
    p.poly([Q(-40, 42), Q(-36, 62), Q(0, 58), Q(34, 64), Q(46, 54), Q(42, 34), Q(20, 30), Q(-10, 28), Q(-34, 32)], c); p.poly([Q(-42, 46), Q(-54, 84), Q(-46, 92), Q(-24, 62)], c); p.poly([Q(-46, 93), Q(-70, 78), Q(-74, 70), Q(-68, 66), Q(-50, 76)], c); p.poly([Q(-50, 92), Q(-47, 101), Q(-43, 92)], c, 1.2); p.line([Q(-44, 92), Q(-34, 78), Q(-26, 63)], 4.5, (60, 50, 46, 255)); p.oval(*Q(-58, 80), 1.6*u, 1.6*u, INK, .6); p.line([Q(-70, 72), Q(-50, 80), Q(-20, 62)], 1.3)
    p.poly([Q(-14, 63), Q(16, 63), Q(18, 38), Q(-16, 38)], blanket, 1.4)
    if rider: man(p, x+1*u, y-34*u, h*.86, rider, sash, 1 if step else 0, 0, 0, False); p.poly([Q(-6, 48), Q(8, 50), Q(0, 26), Q(-9, 24)], WHT, 1.2)
def atlas():
    A = Image.new('RGBA', (AW, AH), (240, 238, 230, 0)); r = np.random.default_rng(4)
    put = lambda p, x, y: A.paste(p.im.resize((p.w, p.h), Image.LANCZOS), (x, y))
    L = [(RED, BLUE), (BLUE, RED), (YEL, RED), (GRN, YEL), (RED, YEL), (BLUE, YEL), (WHT, BLUE), (GRY, RED)]
    for i in range(32): p = Pen(128, 192); c, s = L[(i*3+i//8) % 8]; man(p, 68, 184, 122, c, s, [0, 1, 1, 2, 3, 0, 1, 2][(i+i//8) % 8], [0, 1, 2, 6, 3, 4, 5, 1, 2, 0, 6, 0, 1, 0, 2, 6][i % 16], 1 if i % 2 else -.6); put(p, i % 16*128, i//16*192)
    for i in range(8): p = Pen(256, 256); horse(p, 138, 248, 150, FUR[i % 4], None if i == 3 else [RED, BLUE, YEL, None, WHT, GRN, RED, BLUE][i], [BLUE, YEL, RED, RED, BLUE, RED, YEL, RED][i], 1 if i % 2 else -.7, [BLUE, RED, GRN, RED, BLUE, RED, YEL, GRN][i]); put(p, i*256, 384)
    # 큰 장면 넷: 가마, 큰 깃발, 악대, 빈 말과 일산
    p = Pen(512, 256); [man(p, x, 236, 112, YEL if i % 2 else GRY, RED, 2, 0, 1 if i % 2 else -1) for i, x in enumerate((60, 112, 400, 452))]; p.line([(30, 178), (486, 178)], 5); p.poly([(170, 176), (342, 176), (334, 100), (178, 100)], (226, 196, 128)); [p.line([(x, 104), (x, 172)], 2) for x in range(190, 336, 18)]; p.poly([(172, 176), (340, 176), (340, 196), (172, 196)], RED); p.poly([(148, 104), (364, 104), (332, 74), (290, 62), (256, 52), (222, 62), (180, 74)], GRN); p.line([(148, 104), (364, 104)], 4, (*RED, 255)); p.oval(256, 48, 7, 7, YEL); [man(p, x, 248, 100, BLUE, YEL, 1, 0, 1) for x in (150, 366)]; put(p, 0, 640)
    p = Pen(512, 256)
    for i, x in enumerate((70, 190, 310, 430)): c = [YEL, BLUE, RED, WHT][i]; p.line([(x-20, 246), (x-20, 14)], 3); p.poly([(x-20, 18), (x+58, 26), (x+50, 62), (x+60, 98), (x-20, 92)], c, 2); q = [(x+18+18*(1-k/14)*cos(k*.7), 57+18*(1-k/14)*sin(k*.7)) for k in range(14)]; p.line(q, 2.4); [p.poly([(x+52, 34+k*16), (x+72, 40+k*16), (x+53, 46+k*16)], RED if i != 2 else YEL, 1.2) for k in range(4)]; man(p, x, 246, 118, L[i][0], L[i][1], 1, 0, 1)
    put(p, 512, 640); p = Pen(512, 256)
    for i, x in enumerate((48, 118, 188, 258, 328, 398, 468)): man(p, x, 246, 118, YEL, RED, 0, [3, 4, 5, 3, 4, 3, 5][i], 1 if i % 2 else -1)
    put(p, 1024, 640); p = Pen(512, 256); horse(p, 250, 248, 158, (236, 232, 222), None, RED, 1, YEL); man(p, 78, 248, 118, RED, YEL, 1, 0, 1); man(p, 400, 248, 118, BLUE, YEL, 1, 0, -1); p.line([(414, 200), (392, 30)], 3); p.poly([(290, 62), (330, 30), (392, 16), (452, 28), (492, 56)], RED, 2); [p.line([(x, 60), (392, 18)], 1.3) for x in (330, 370, 412, 452)]; put(p, 1536, 640)
    save('procession', A, 'PNG'); return A
def build():
    m0, m1 = MURAL; z = lambda s: at(PATH, s)+.35; HT = 2.4; rg = np.random.default_rng(6)
    for a in np.arange(m0, m1, 6.):
        b = min(m1, a+6); ss = np.linspace(a, b, 7); f = lambda o, h: W(ss, at(FN, ss)-o, z(ss)+h); g = gname(a); part(g, 'Tile').grid(np.stack([f(.03, 0), f(.03, HT)], 1), np.stack([np.stack([ss-m0, ss*0], -1), np.stack([ss-m0, ss*0+HT], -1)], 1))
        for h0, h1 in ((-.16, 0), (HT, HT+.10)): part(g, 'Granite').grid(np.stack([f(.0, h0), f(.09, h0), f(.09, h1), f(.0, h1)][:: 1], 1))
    n = [0, 0]; f = lambda s, h: w1(s, at(FN, s)-.036, z(s)+h)
    def quad(s, h, w, ht, uv): x0, y0, x1, y1 = uv; n[1] += 1; part(gname(s), 'Figure').add([f(s-w/2, h), f(s+w/2, h), f(s+w/2, h+ht), f(s-w/2, h+ht)], [[0, 1, 2, 3]], [(x0/AW, 1-y1/AH), (x1/AW, 1-y1/AH), (x1/AW, 1-y0/AH), (x0/AW, 1-y0/AH)], True)
    man_ = lambda s, h, i, k=1.: (quad(s, h, .29*k, .435*k, (i % 16*128+1, i//16*192+1, i % 16*128+127, i//16*192+191)), n.__setitem__(0, n[0]+1))
    hr = lambda s, h, i: quad(s, h, .54, .54, (i*256+1, 385, i*256+255, 639)); big = lambda s, h, i, k=1.: quad(s, h, 1.16*k, .58*k, (i*512+1, 641, i*512+511, 895))
    s = m0+.6
    while s < m1-3.6:      # 네 가지 대형을 번갈아 놓는다
        kind = rg.choice(5, p=[.34, .24, .16, .14, .12]); w = [2.7, 3.0, 2.6, 3.0, 3.3][kind]
        if kind == 0:      # 군사: 여섯 줄
            ids = rg.integers(0, 32, 6)
            for r in range(6): [man_(s+.16+q*.205+.10*(r % 2), .03+r*.385, int(ids[r])) for q in range(12 if r not in (2, 3) else 0)]
            [hr(s+.4+q*.86, 1.0, int(rg.integers(0, 8))) for q in range(3)]
        elif kind == 1:     # 말 탄 사람들
            for r in range(4): [hr(s+.35+q*.60+.2*(r % 2), .06+r*.59, int(rg.integers(0, 8))) for q in range(4 if r % 2 else 5)]
        elif kind == 2: big(s+1.2, .82, int(rg.choice([0, 3])), 1.25); [man_(s+.2+q*.20, h, int(rg.integers(0, 32))) for h in (.04, .43, 1.60, 1.97) for q in range(11)]
        elif kind == 3: big(s+.9, 1.72, 1, 1.05); big(s+2.0, .9, 1, 1.05); big(s+.8, .08, 1, 1.05); [man_(s+1.6+q*.21, h, int(rg.integers(0, 32))) for h in (.05, .44, 1.62, 1.98) for q in range(6)]; [man_(s+.2+q*.21, h, int(rg.integers(0, 32))) for h in (.72, 1.12) for q in range(6)]
        else: [big(s+.7+q*1.25, h, 2) for h in (.06, 1.76) for q in range(2)]; [hr(s+.4+q*.66, .72+.44*r, int(rg.integers(0, 8))) for r in range(2) for q in range(5)]
        s += w+.06
    print('벽화', round(m1-m0, 1), 'm, 그림 조각', n[1]); return n
