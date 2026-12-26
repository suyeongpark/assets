"""남산 정상부: 타워플라자와 데크, 자물쇠 난간, 팔각정, 봉수대, 광장, 계단길, 케이블카, 한양도성 성벽, 옆의 송신탑.
자리와 바닥 모양은 OpenStreetMap, 땅의 높이는 Copernicus DEM. 건물의 높이와 세부는 사진을 보고 정한 추정이다."""
from math import atan2, cos, hypot, pi, sin
import numpy as np
from mathutils import Vector
from kit import DATA, SITE, arr, circ, gz, height, lines, part, pol
rg = np.random.default_rng(5); up = Vector((0, 0, 1)); P = lambda m, s=False, g='Summit': part(g, m, s)
TA = .2653; TC, TS = cos(TA), sin(TA)      # 타워플라자의 축은 동쪽에서 15.2도 돌아 있다
W = lambda u, v, z=0.: (u*TC-v*TS, u*TS+v*TC, z)
def rail(pts, h=1.1, m='Steel', post=2., bars=(.35, .62, .88), glass=False, w=.05):
    """난간: 기둥, 손잡이, 가로대나 유리. pts는 [x, y, z]의 꺾은선"""
    for a, b in zip(pts[:-1], pts[1:]):
        a, b = Vector(a), Vector(b); L = (b-a).length; n = max(1, round(L/post)); P(m).beam(a+up*h, b+up*h, w*1.3, caps=False)
        for i in range(n+(1 if b == Vector(pts[-1]) else 0)): q = a.lerp(b, i/n); P(m).beam(q, q+up*h, w, caps=False)
        if glass: P('Pane').add([a+up*.08, b+up*.08, b+up*(h-.08), a+up*(h-.08)], [[0, 1, 2, 3]])
        else: [P(m).beam(a+up*k, b+up*k, w*.6, sides=3, caps=False) for k in bars]
def lamp(x, y, z, h=3.6):
    """광장의 등: 주물 기둥과 갓"""
    c = (x, y, z); P('Iron', True).lathe([(.001, 0), (.20, 0), (.20, .12), (.12, .2), (.10, .7), (.13, .76), (.06, .84), (.045, h-.5), (.09, h-.44), (.03, h-.36), (.12, h-.26), (.13, h-.22)], 10, c); P('Lamp', True).lathe([(.12, h-.22), (.19, h+.12), (.001, h+.14)], 8, c); P('Iron').lathe([(.24, h+.12), (.12, h+.26), (.03, h+.34), (.001, h+.46)], 8, c)
    for a in circ(4): P('Iron').beam((x+.13*cos(a), y+.13*sin(a), z+h-.22), (x+.2*cos(a), y+.2*sin(a), z+h+.12), .02)

LOCKS = []      # 자물쇠: x, y, z, 방향, 기울기, 빛깔 번호, 모양(0 네모, 1 하트), 크기
def lockwall(a, b, z0, z1, dens=85, two=True):
    a, b = Vector(a), Vector(b); L = (b-a).length; yaw = atan2(b.y-a.y, b.x-a.x)
    for _ in range(int(L*(z1-z0)*dens)):
        t = rg.random(); q = a.lerp(b, t); z = z0+(z1-z0)*rg.random()**.8; s = 1 if rg.random() < .72 or not two else -1; o = .03+rg.random()**2*.10; LOCKS.append((q.x-sin(yaw)*o*s, q.y+cos(yaw)*o*s, z, yaw+(0 if s > 0 else pi)+rg.normal(0, .5), rg.normal(0, .35), rg.integers(0, 10), rg.random() < .35, .8+rg.random()*.55))
def fence(a, b, z, locks=True):
    """자물쇠를 거는 철망 난간. 아래는 나무 의자를 겸한 턱"""
    a, b = Vector((*a[:2], z)), Vector((*b[:2], z)); d = b-a; L = d.length; d.normalize(); n = Vector((-d.y, d.x, 0)); k = max(1, round(L/2.1)); yaw = atan2(d.y, d.x)
    m = (a+b)/2+n*.28; P('Deck').box((m.x, m.y, z+.24), (L, .10, .48), yaw)
    for i in range(int(L/.135)): q = a+d*(i+.5)*.135+n*.16; P('Deck').box((q.x, q.y, z+.50), (.118, .34, .035), yaw)
    for i in range(k+1): q = a+d*L*i/k; P('Iron').beam(q, q+up*2.35, .07)
    for h in (.55, 1.95, 2.35): P('Iron').beam(a+up*h, b+up*h, .045)
    N = int(L/.17); H0, H1 = .55, 1.95; w = H1-H0      # 마름모 철망
    for i in range(-int(w/.17), N):
        for s in (1, -1):
            x0, x1 = i*.17, i*.17+w; t0, t1 = max(0, -x0/w), min(1, (L-x0)/w)
            if t1 > t0: z0_, z1_ = (H0+w*t0, H0+w*t1) if s > 0 else (H1-w*t0, H1-w*t1); P('Mesh').beam(a+d*(x0+w*t0)+up*z0_, a+d*(x0+w*t1)+up*z1_, .012, sides=3, caps=False)
    if locks: lockwall(a, b, z+.62, z+1.95)
def locktree(x, y, z, h=2.7, r=.8):
    """자물쇠 트리: 철제 원뿔 틀에 자물쇠를 빽빽하게 건다"""
    c = (x, y, z); P('Iron').lathe([(.55, 0), (.55, .14), (.001, .14)], 14, c); P('Iron').beam((x, y, z), (x, y, z+h+.25), .10, sides=8)
    f = lambda t: r*(1-t)**.75*(.55+.45*min(1, t*5))+.10
    for t in np.linspace(.04, .96, 9): P('Iron').ring(f(t), .3+(h-.3)*t, .03, 14, c=c)
    for a in circ(8): P('Iron').line([(x+f(t)*cos(a), y+f(t)*sin(a), z+.3+(h-.3)*t) for t in np.linspace(0, 1, 7)], .025)
    for _ in range(330): t = rg.random()**1.25; a = rg.random()*2*pi; q = f(t)+.03+rg.random()*.09; LOCKS.append((x+q*cos(a), y+q*sin(a), z+.3+(h-.3)*t, a+pi/2+rg.normal(0, .5), rg.normal(0, .4), rg.integers(0, 10), rg.random() < .5, .85+rg.random()*.6))

def plaza_building():
    WING = [(-34.8, 8.7), (-34.2, -22.9), (26.6, -22.9), (27.1, -18.3), (32.1, -18.3), (34.0, 2.2), (24.9, 2.4), (17, 2.4), (0, 2.4), (-16.8, 2.4), (-16.8, 11.2), (-24.4, 11.2), (-24.4, 8.7)]; T = 4.6; w = lambda L: [W(*q) for q in L]
    P('Stone').prism(w(WING), -15, T-.02, top=False); P('Deck').prism(w(WING), T-.02, T); P('Stone').prism(w([(-16.8, 2.4), (24.9, 2.4), (25.6, 12), (23, 25), (23, 40), (-17.1, 40), (-17.1, 25), (-16.8, 11.2)]), -9, .02, top=False); P('Deck').prism(w([(-16.8, 2.4), (24.9, 2.4), (25.6, 12), (23, 25), (23, 40), (-17.1, 40), (-17.1, 25), (-16.8, 11.2)]), .0, .44)
    for k in (1, 2): P('Deck').prism(w([(-15, 40), (21, 40), (21, 40+k*.36), (-15, 40+k*.36)]), 0, .44-k*.147)      # 광장으로 내려서는 단
    # 벽면: 돌판 사이 줄눈, 아래층의 긴 창, 옥상 난간벽
    def face(a, b, floors, z1=T):
        A, B = Vector(W(*a)), Vector(W(*b)); d = B-A; L = d.length; d.normalize(); n = Vector((d.y, -d.x, 0)); yaw = atan2(d.y, d.x)
        P('Stone').beam(A+up*(z1+.12)+n*.08, B+up*(z1+.12)+n*.08, .36, .3)
        for z in floors:
            m = (A+B)/2+n*.06; P('GlassBlue').box((m.x, m.y, z+1.55), (L-1.4, .10, 2.3), yaw)
            for i in range(int(L/1.5)): q = A+d*(.7+(L-1.4)*i/max(1, int(L/1.5)-1))+n*.12; P('Frame').beam(q+up*(z+.4), q+up*(z+2.7), .07, .14)
            for h in (.4, 2.05, 2.7): P('Frame').beam(A+d*.7+n*.12+up*(z+h), B-d*.7+n*.12+up*(z+h), .08, .12)
        for z in np.arange(-14, z1, .9):
            if not any(f+.2 < z < f+2.9 for f in floors): P('Joint').beam(A+n*.004+up*z, B+n*.004+up*z, .012, .025)
    face((-34.2, -22.9), (26.6, -22.9), (-7.6, -3.9, .6)); face((-34.8, 8.7), (-34.2, -22.9), (-3.9, .6)); face((27.1, -18.3), (32.1, -18.3), (.6,)); face((32.1, -18.3), (34.0, 2.2), (.6,)); face((34.0, 2.2), (24.9, 2.4), (.6,)); face((26.6, -22.9), (27.1, -18.3), ()); face((-24.4, 8.7), (-34.8, 8.7), ()); face((-24.4, 11.2), (-24.4, 8.7), ()); face((-16.8, 11.2), (-24.4, 11.2), ())
    # 둥근 본체: 돌기단, 간판 띠, 청록 유리, 지붕 난간
    P('Stone', True).lathe([(17.4, .4), (17.4, 4.3)], 96); P('White', True).lathe([(17.4, 4.3), (18.1, 4.35), (18.1, 5.35), (17.7, 5.4)], 96); P('GlassBlue', True).lathe([(17.7, 5.4), (17.7, 9.3)], 96); P('White', True).lathe([(17.7, 9.3), (18.2, 9.35), (18.2, 10.25), (17.9, 10.3), (17.9, 9.75), (6.6, 9.75)], 96)
    for a in circ(60): P('Frame').beam(pol(17.76, a, 5.4), pol(17.76, a, 9.3), .08, .16)
    for z in (6.3, 8.4): P('Frame').ring(17.76, z, .09, 96)
    for a in circ(24, .5): P('Joint').beam(pol(17.41, a, .4), pol(17.41, a, 4.3), .02)
    for z in (1.4, 2.4, 3.4): P('Joint').ring(17.4, z, .02, 96)
    rail([pol(17.6, a, 9.75) for a in circ(40)+[0.]], 1.25, post=3.2)
    for i, a in enumerate((.6, 1.0, 2.7, 3.3, 4.4, 5.6)): c = Vector(pol(12.4, a, 9.75)); P('White').box(c+up*.8, (2.4, 1.7, 1.6), a); P('Frame').box(c+up*1.62, (1.7, 1.2, .06), a); [P('Frame').box(c+up*(.3+k*.2)+Vector((cos(a), sin(a), 0))*1.205, (.02, 1.3, .06), a) for k in range(6)]
    for i, a in enumerate(circ(12)): c = Vector(pol(9.4, a, 9.75)); d = Vector((-cos(a), -sin(a), 0)); P('Iron').beam(c, c+up*.7, .10); P('Iron').box(c+up*.95, (.34, .62, .5), a); P('Lamp').box(c+up*1.02+d*.20, (.03, .52, .40), a)      # 몸통을 올려 비추는 등
    # 북쪽 드나드는 문: 기운 벽과 넓은 차양, 유리문
    for u, s in ((-9.0, -1),):
        a, b = Vector(W(u, 15.5, .44)), Vector(W(u, 35.0, .44)); d = (b-a).normalized(); n = Vector((d.y, -d.x, 0)); yaw = atan2(d.y, d.x); L = (b-a).length; c = n*.45
        P('Stone').add([a, b, b+c, a+c]+[a+up*3.6, b+up*5.1, b+c+up*5.1, a+c+up*3.6], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]])
        for k in range(1, 6): P('Joint').beam(a+c*1.01+up*(k*.6), b+c*1.01+up*(k*.85), .014, .03)
        q = [a-n*.5+up*3.6, b-n*.5+up*5.1, b+n*4.0+up*5.5, a+n*3.0+up*3.9]; P('White').add(q+[v+up*.35 for v in q], [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]); g0 = [q[3]+up*.35, q[2]+up*.35, q[2]+up*1.15+n*.5, q[3]+up*.95+n*.5]; P('Pane').add(g0, [[0, 1, 2, 3]])
        for k in range(7): t = (k+.5)/7; m = q[3].lerp(q[2], t)-n*.9-up*.012; P('Lamp').box(m, (.16, .16, .02), yaw)
        m = a.lerp(b, .72)+c*1.03+up*3.1; P('SignGreen').box(m, (6.4, .06, .62), yaw)
        for t, h, l in ((.32, 1.3, 4.2), (.2, 2.3, 3.), (.55, 1.5, 3.4)): P('RoomDark').box(a.lerp(b, t)+c*1.03+up*h, (l, .05, .30), yaw)
    for k in range(-3, 4): a = TA+pi/2+k*.085; P('GlassBlue').box(pol(17.45, a, 1.75), (.10, 1.30, 2.6), a); P('Frame').box(pol(17.52, a+.0425, 1.75), (.12, .09, 2.7), a)
    c = Vector(pol(18.4, TA+pi/2, 3.25)); P('White').box(c, (2.4, 11, .3), TA+pi/2); P('SignGreen').box(c+Vector(W(0, 1.22)), (.04, 6, .24), TA+pi/2)
    # 매표소와 하트 조형
    c = Vector(W(16.4, 33.5, .44)); P('Iron').box(c+up*1.45, (6.4, 2.6, 2.9), TA); P('SignGreen').box(c+up*2.55+Vector(W(0, 1.33)), (6.0, .05, .5), TA); P('RoomLamp').box(c+up*1.55+Vector(W(0, 1.31)), (4.6, .04, .95), TA); P('White').box(c+up*3.0+Vector(W(0, .25)), (6.9, 3.4, .16), TA)
    [P('Iron').box(c+up*1.55+Vector(W(x, 1.34)), (.07, .05, 1.0), TA) for x in (-2.3, -1.15, 0, 1.15, 2.3)]
    H = Vector(W(5.5, 36.5, .44)); hp = [H+Vector(W(.105*16*sin(t)**3, 0))+up*(1.95+.105*(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t))) for t in np.linspace(0, 2*pi, 41)]; P('Red', True).line(hp, .17, sides=8); P('Stone').box(H+up*.06, (3.2, 1.0, .12), TA)
    for _ in range(240): i = rg.integers(0, 40); q = hp[i].lerp(hp[i+1], rg.random()); LOCKS.append((*(q+Vector(W(0, .10*(1 if rg.random() < .6 else -1)))), TA+rg.normal(0, .4), rg.normal(0, .5), rg.integers(0, 10), rg.random() < .5, .9))
    # 옥상 데크로 오르는 계단
    n = 24
    for i in range(n): v = 12.6-i*.29; P('Deck').box(W(21.4, v, .44+(i+.5)*(T-.44)/n), (2.6, .32, (T-.44)/n+.02), TA); P('Iron').box(W(21.4, v-.14, .44+i*(T-.44)/n+.02), (2.5, .03, .14), TA)
    P('Deck').prism([W(20.1, 5.7), W(22.7, 5.7), W(22.7, 2.3), W(20.1, 2.3)], T-.2, T)
    for u in (20.1, 22.7):
        A, B = W(u, 12.7, .44), W(u, 5.7, T); P('Iron').beam(A, B, .10, .34); rail([A, B, W(u, 2.4, T)], 1.05, 'Iron', 1.4); lockwall(Vector(A)+up*.0, Vector(B), .35, 1.0, 0)
        a_, b_ = Vector(A), Vector(B)
        for _ in range(190): q = a_.lerp(b_, rg.random()); LOCKS.append((q.x, q.y, q.z+.95-rg.random()**2*.6, TA+pi/2+rg.normal(0, .5), rg.normal(0, .4), rg.integers(0, 10), rg.random() < .5, 1.))
        for k in range(4): q = W(u, 11-k*1.6, 0); zt = .44+(12.6-(11-k*1.6))/.29*(T-.44)/n; P('Iron').beam((q[0], q[1], .44), (q[0], q[1], zt), .10)
    # 옥상 데크: 남서쪽은 자물쇠 난간, 나머지는 유리 난간, 자물쇠 트리, 그늘막 아래 탁자, 둥근 등
    S = [W(*q, T) for q in ((-34.0, 8.2), (-33.6, -22.3), (-12, -22.3), (6, -22.3), (26.2, -22.3))]
    for a, b in ((S[1], S[0]), (S[2], S[1]), (S[3], S[2])): fence(a, b, T)
    rail([S[3], S[4], W(26.6, -17.8, T), W(31.6, -17.8, T), W(33.4, 1.9, T), W(22.9, 2.1, T)], 1.15, glass=True); rail([W(19.9, 2.1, T), W(17.9, 2.1, T)], 1.15, glass=True); rail([S[0], W(-24.7, 8.3, T), W(-24.7, 10.9, T), W(-17.0, 10.9, T), W(-17., 5.6, T)], 1.15, glass=True)
    for i in range(7): locktree(*W(-31.2+i*3.1, -18.6-(i % 2)*.9, T), 2.5+.3*(i % 3))
    for i in range(3): locktree(*W(-30.6, -12.5+i*5.2, T), 2.6)
    for u in (8.5, 14, 19.5, 25):
        for v in (-20.6, -17.6): P('White').beam(W(u, v, T), W(u, v, T+2.9), .16)
        P('White').beam(W(u, -22.0, T+2.95), W(u, -16.6, T+2.95), .12, .26)
    for v in np.arange(-21.8, -16.5, .74): P('White').beam(W(7.6, v, T+3.12), W(25.9, v, T+3.12), .06, .12)
    P('Pane').add([W(7.4, -22.1, T+3.22), W(26, -22.1, T+3.22), W(26, -16.5, T+3.22), W(7.4, -16.5, T+3.22)], [[0, 1, 2, 3]])
    for i, (u, v) in enumerate(((10, -20.4), (13, -18.4), (16.2, -20.4), (19, -18.5), (22.3, -20.4), (28.6, -13), (29.4, -8), (30.4, -3), (24.5, -14.8), (-20.5, 6.), (-28, 5.5))):
        c = Vector(W(u, v, T)); P('Iron').box(c+up*.73, (.85, .85, .04), TA); P('Iron').beam(c, c+up*.72, .06); P('Iron').lathe([(.001, .03), (.3, .0)], 12, c)
        for k in range(4 if i % 2 else 3): chair(c, TA+k*pi/2+.1)
    for i, (u, v) in enumerate(((-32.6, -20.8), (-24, -21.2), (-14, -21), (-3, -21), (-32.4, -8), (-32.4, 1), (-22, -8), (30.5, -15.5), (32, .4), (4, -19.4))):
        q = [Vector(W(u, v, T))+Vector((cos(i)*.0, 0, 0))+Vector((cos(i*2.)*.5*t*t, sin(i*2.)*.5*t*t, 3.3*t-.35*t**4)) for t in np.linspace(0, 1, 7)]; P('White').line(q, .06, sides=6); P('Globe', True).ball(q[-1]-up*.18, .24, 14, 8)
    # 동쪽 바깥 데크와 기둥, 돌 광장
    dk = SITE[1214950314]; P('Deck').prism(dk, -.12, 0, bottom=True); P('Paving').prism(SITE[1214950315], -.5, 0); P('Paving').prism([(53.3, 10.4), (74.7, 16.2), (77.8, 2.8), (56.6, -3.3)], -.45, -.05)
    for a, b in zip(dk, np.roll(dk, -1, 0)):
        L = hypot(*(b-a))
        if L < .3: continue
        d = (b-a)/L; n = np.array((d[1], -d[0]))
        for i in range(max(1, int(L/3.4))): q = a+d*(i*3.4+.2)-n*.0; z = gz(*q); (P('Iron').beam((*q, z-.6), (*q, -.12), .20), P('Iron').beam((*q, -.25), (*(a+d*min(L, (i+1)*3.4)), -.25), .10, .22)) if z < -.6 else None
        m = (a+b)/2+n*1.0
        if gz(*m) < -.9 and L > 1: rail([(*(a), 0), (*(b), 0)], 1.15, 'Wood', 1.7, w=.09)
    # 남서 아래 주차장
    pk = SITE[1214950313]; P('Asphalt').prism(pk, -12, -6.95); rail([(*q, -6.95) for q in pk[:3]], 1.1, post=2.5)
def chair(c, a):
    d = Vector((cos(a), sin(a), 0)); t = Vector((-sin(a), cos(a), 0)); s = c+d*.78; b = P('Iron'); b.box(s+up*.44, (.42, .42, .03), a); b.box(s+d*.2+up*.72, (.03, .40, .30), a)
    for i in (-1, 1): b.beam(s+d*.19+t*i*.18, s+d*.21+t*i*.18+up*.86, .025, sides=3); b.beam(s-d*.19+t*i*.18, s-d*.19+t*i*.18+up*.44, .025, sides=3)

def square():
    """팔각정 광장: 바닥, 나무 난간, 긴 의자, 화분, 쉼터, 안내판, 서울의 중심점"""
    pl = SITE[1214950319]; P('Paving').prism(pl, -1.6, 0)
    for a, b in zip(pl, np.roll(pl, -1, 0)):      # 가장자리 턱과 난간
        a, b = Vector((*a, 0)), Vector((*b, 0)); d = (b-a)
        if d.length < .4: continue
        n = Vector((d.y, -d.x, 0)).normalized(); m = (a+b)/2+n*2.5; P('Stone').beam(a+up*.06, b+up*.06, .24, .18)
        if n.y > .15 and m.y > 66 or n.x > .6 and m.x > 40: rail([a-n*.2, b-n*.2], 1.15, 'Wood', 1.8, w=.10)
    c = SITE[1554014025].mean(0); L, B = 13.4, 6.4      # 지붕형 쉼터
    for x in (-1, -.33, .33, 1):
        for y in (-1, 1): P('Wood').beam((c[0]+x*L/2*.92, c[1]+y*B/2*.8, 0), (c[0]+x*L/2*.92, c[1]+y*B/2*.8, 2.7), .2)
        P('Wood').beam((c[0]+x*L/2*.92, c[1]-B/2, 2.8), (c[0]+x*L/2*.92, c[1]+B/2, 2.8), .14, .24)
    z = 3.0; P('RoofMetal').add([(c[0]-L/2, c[1]-B/2, z), (c[0]+L/2, c[1]-B/2, z), (c[0]+L/2, c[1]+B/2, z), (c[0]-L/2, c[1]+B/2, z), (c[0]-L/2+1.6, c[1], z+1.1), (c[0]+L/2-1.6, c[1], z+1.1)], [[0, 1, 5, 4], [2, 3, 4, 5], [1, 2, 5], [3, 0, 4], [3, 2, 1, 0]])
    for x in (-4, 0, 4): bench(c[0]+x, c[1]-1.2, 0, 0); bench(c[0]+x, c[1]+1.3, 0, pi)
    for x, y, a in ((-14, 77, .6), (-28, 72, .35), (20, 88.5, 0), (30, 87.2, -.1), (-20, 49, .25), (34, 72, 1.2), (-36, 66, -1.2), (-2, 50, .25), (24, 62, .2)): bench(x, y, 0, a)
    for x, y in PLANT: P('Stone', True).lathe([(1.5, 0), (1.62, .1), (1.62, .42), (1.45, .5), (1.36, .5), (1.36, .4), (.001, .43)], 24, (x, y, 0)); P('Soil').lathe([(1.36, .43), (.001, .47)], 16, (x, y, 0))
    for x, y in ((-9, 74), (14, 73), (33, 78.5), (44, 69), (-24, 62), (-37, 58), (2, 58), (22, 64), (-44, 63), (-19, 41), (12, 48.6), (45, 8), (60, 6), (71, 8)): lamp(x, y, -.05 if y < 10 else 0)
    for x, y, a in ((18, 90.8, pi/2), (27, 89.8, pi/2), (6, 92.6, pi/2), (50, 76, .5)):      # 북쪽 끝의 망원경
        q = Vector((x, y, 0)); d = Vector((cos(a), sin(a), 0)); P('Scope', True).lathe([(.001, 0), (.2, 0), (.2, .05), (.07, .14), (.06, 1.2), (.08, 1.26), (.001, 1.28)], 14, q); t = Vector((-sin(a), cos(a), 0)); [P('Scope', True).beam(q+up*1.42+t*k*.08-d*.2, q+up*1.42+t*k*.08+d*.24, .13, sides=12) for k in (-1, 1)]
    m = Vector((47, 67, 0)); P('Stone').lathe([(1.7, .02), (1.7, .16), (1.35, .16), (1.35, .30), (.001, .30)], 32, m); P('Chrome', True).lathe([(.62, .30), (.62, .36), (.001, .38)], 24, m); P('Chrome', True).ball(m+up*.75, .34, 18, 10)
    m = Vector((30, 55.8, 0)); P('Stone').box(m+up*.15, (1.7, 1.7, .3), .2); P('Dark').lathe([(.55, .3), (.55, .34), (.001, .34)], 24, m)
    for x, y, a in ((37, 60.5, .3), (-30, 47.5, .3), (-17, 70, .6)): q = Vector((x, y, 0)); P('Wood').beam(q, q+up*2.3, .12); P('SignGreen').box(q+up*2.0+Vector((cos(a), sin(a), 0))*.5, (1.1, .05, .22), a); P('SignGreen').box(q+up*1.7-Vector((cos(a), sin(a), 0))*.5, (1.1, .05, .22), a)
    for x, y, a in ((-34, 52, .3), (-31.5, 52.8, .3)): q = Vector((x, y, 0)); P('SignGreen').box(q+up*1.05, (2.0, 1.0, 2.1), a); P('RoomLamp').box(q+up*1.15+Vector((-sin(a), cos(a), 0))*.51, (1.6, .03, 1.5), a); P('Dark').box(q+up*2.2, (2.3, 1.4, .1), a)
PLANT = [(-12, 64), (4, 66), (18, 78), (28, 73), (-26, 54.5), (40, 77), (-4, 84)]
def bench(x, y, z, a):
    c, d, t = Vector((x, y, z)), Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0))
    for k in range(4): P('Wood').box(c+t*(k-1.5)*.115+up*.44, (1.8, .10, .04), a)
    for k in range(3): P('Wood').box(c-t*(.25+k*.02)+up*(.58+k*.13), (1.8, .03, .10), a)
    for k in (-.72, .72): P('Iron').box(c+d*k+up*.21, (.05, .42, .42), a); P('Iron').beam(c+d*k-t*.2+up*.4, c+d*k-t*.3+up*.92, .05)

def pavilion():
    """팔각정: 여덟 기둥, 겹처마, 팔모지붕. 처마 끝 반지름 6.2m, 기둥 사이 바깥 반지름 3.9m (크기는 추정)"""
    cx, cy = SITE[1555991263].mean(0); G = 'Summit'; C = lambda r, a, z: (cx+r*cos(a), cy+r*sin(a), z); o = pi/8; A8 = [o+k*pi/4 for k in range(8)]
    for k in range(4): P('Stone').lathe([(7.6-k*.42, 0), (7.6-k*.42, .16*(k+1)), (0.01, .16*(k+1))], 8, (cx, cy, 0), o, o+2*pi)
    z0 = .64; P('Paving').lathe([(5.6, z0+.004), (.01, z0+.004)], 8, (cx, cy, 0), o, o+2*pi); R, H = 3.95, 3.35
    oct_ = lambda m, r, z, w, h: [P(m).beam(C(r, a, z), C(r, a+pi/4, z), w, h) for a in A8]
    for a in A8:
        P('Stone', True).lathe([(.36, z0), (.34, z0+.14), (.26, z0+.24), (.01, z0+.24)], 12, C(R, a, 0)); P('RedWood', True).lathe([(.215, z0+.24), (.20, z0+H)], 14, C(R, a, 0))
    oct_('Green', R, z0+H-.12, .20, .30); oct_('Green', R, z0+H-.62, .16, .24); oct_('Green', R, z0+H+.14, .34, .10)
    for a in A8:      # 창방 아래의 초각, 기둥머리의 공포
        for s in (0, 1):
            p0, p1 = Vector(C(R, a, 0)), Vector(C(R, a+(pi/4 if s == 0 else -pi/4), 0)); d = (p1-p0).normalized()
            for i in range(5): P('Green').beam(p0+d*(.2+i*.17)+up*(z0+H-.74), p0+d*(.2+i*.17)+up*(z0+H-.74-.42*(1-i/5)**1.5-.05), .05, .15)
        d = Vector((cos(a), sin(a), 0)); t = Vector((-sin(a), cos(a), 0)); q = Vector(C(R, a, 0))
        for i, (r, h) in enumerate(((.55, .26), (.85, .50), (1.15, .74))): P('Green').beam(q-d*r*.7+up*(z0+H+h), q+d*r+up*(z0+H+h+.05), .13, .16); P('White').box(q+d*(r+.02)+up*(z0+H+h+.05), (.05, .11, .12), a); P('Green').beam(q-t*(.5-.0*i)+up*(z0+H+h+.09), q+t*.5+up*(z0+H+h+.09), .12, .11); [P('RedWood').box(q+t*k*.42+up*(z0+H+h+.19), (.17, .17, .10), a) for k in (-1, 0, 1)]
    for a in A8:      # 기둥 사이의 화반
        for f in (.33, .67): q = Vector(C(R, a, 0)).lerp(Vector(C(R, a+pi/4, 0)), f); P('Green').box(q+up*(z0+H+.42), (.16, .5, .46), a+pi/8); P('Yellow').box(q+up*(z0+H+.42), (.18, .22, .22), a+pi/8)
    oct_('Green', R, z0+H+.92, .22, .22); oct_('RedWood', R+.55, z0+H+1.02, .17, .17); oct_('Green', R-1.4, z0+H+1.32, .18, .22)
    # 지붕면: 처마 끝은 모서리로 갈수록 들리고 바깥으로 뻗는다(앙곡과 안허리)
    ev = lambda f: abs(2*f-1)**2.4; ze, zt, rt = z0+H+1.18, z0+H+4.15, .42
    def roof(f, t, k, lift=0.):
        """k째 면에서 가로 f(0~1), 처마에서 꼭대기로 t(0~1)인 자리"""
        r = (6.15+.34*ev(f))*(1-t)+rt*t; a0, a1 = A8[k], A8[k]+pi/4; q = Vector((cos(a0), sin(a0), 0)).lerp(Vector((cos(a1), sin(a1), 0)), f)*r; z = ze+.46*ev(f)*(1-t)**2+(zt-ze)*(t*.62+.38*t*t)+lift; return Vector((cx, cy, 0))+q+up*z
    NF, NT = 16, 10
    for k in range(8):
        v = [roof(i/NF, j/NT, k) for i in range(NF+1) for j in range(NT+1)]; F = [[i*(NT+1)+j, (i+1)*(NT+1)+j, (i+1)*(NT+1)+j+1, i*(NT+1)+j+1] for i in range(NF) for j in range(NT)]; P('Tile', True).add(v, F)
        for i in range(NF+1):      # 수키와 골
            f = i/NF
            if abs(2*f-1) > .97: continue
            pts = [roof(f, t, k, .05) for t in np.linspace(0, 1-(abs(2*f-1))**1.0*.0-.02, 8)]; P('Tile').line(pts, .12, .12, sides=5); P('White', True).beam(pts[0]+(pts[0]-pts[1]).normalized()*.05, pts[0], .13, sides=8)
        P('Tile', True).line([roof(0, t, k, .16) for t in np.linspace(.03, 1, 9)], .24, .34); P('Ridge').line([roof(0, t, k, .06) for t in np.linspace(.03, 1, 9)], .30, .10); q = roof(0, .035, k, .34); P('Tile', True).ball(q, .15, 8, 5); P('Tile').beam(q, q+up*.35+Vector((cos(A8[k]), sin(A8[k]), 0))*.12, .08)
        for j, (rin, zin, zdn, w, m, reach) in enumerate(((R-.6, z0+H+1.72, .20, .115, 'Green', .84), (R+1.0, z0+H+1.36, .07, .09, 'Green', .985))):      # 서까래와 부연
            n = 15
            for i in range(n):
                f = (i+.5)/n; e = roof(f, 0, k); c0 = Vector((cx, cy, 0)); d = (e-c0); d.z = 0; o_ = c0+d*reach+up*(e.z-zdn); a_ = A8[k]+pi/4*f; b_ = c0+Vector((cos(a_), sin(a_), 0))*rin/ max(.92, cos(pi/8)/cos(a_-A8[k]-pi/8))+up*zin
                P(m).beam(b_, o_, w, sides=8 if j == 0 else 4); P('White' if j else 'Yellow').beam(o_, o_+(o_-b_).normalized()*.015, w*.98, sides=8 if j == 0 else 4); P('RedWood').beam(o_-(o_-b_).normalized()*.18, o_-(o_-b_).normalized()*.10, w*1.06, sides=8 if j == 0 else 4)
        P('Plank').add([roof(i/NF, 0, k, -.03) for i in range(NF+1)]+[Vector((cx, cy, 0))+(roof(i/NF, .55, k)-Vector((cx, cy, 0)))+up*-.22 for i in range(NF+1)], [[i, i+1, i+NF+2, i+NF+1] for i in range(NF)]); P('RedWood').line([roof(i/NF, 0, k, -.05) for i in range(NF+1)], .07, .09)
        a = A8[k]; e = roof(0, 0, k); b_ = Vector(C(R-.5, a, z0+H+1.62)); P('Green').beam(b_, e-up*.16, .20, .26); P('White').beam(e-up*.16, e-up*.155+Vector((cos(a), sin(a), 0))*.02, .18, .24)
    P('Ridge', True).lathe([(.62, zt-.15), (.62, zt+.1), (.42, zt+.22), (.36, zt+.5), (.5, zt+.62), (.5, zt+.72), (.22, zt+.86), (.30, zt+1.1), (.26, zt+1.3), (.08, zt+1.46), (.05, zt+1.72), (.001, zt+1.78)], 16, (cx, cy, 0))
    P('Green').lathe([(R-1.4, z0+H+1.45), (.01, z0+H+1.45)], 8, (cx, cy, 0), o, o+2*pi); [P('RedWood').beam(C(R-1.4, a, z0+H+1.42), C(R-1.4, a+pi, z0+H+1.42), .14, .16) for a in A8[:4]]; P('Lamp').lathe([(.22, z0+H+1.30), (.001, z0+H+1.28)], 12, (cx, cy, 0))
    for k in (0, 1, 2, 4, 5, 6, 7): a, b = C(R, A8[k], z0), C(R, A8[k]+pi/4, z0); P('RedWood').beam(Vector(a)+up*.45, Vector(b)+up*.45, .30, .06); [P('RedWood').beam(Vector(a).lerp(Vector(b), f)+up*0, Vector(a).lerp(Vector(b), f)+up*.42, .09) for f in (.25, .5, .75)]

def beacon():
    """봉수대: 돌 축대 위에 연기를 올리던 굴뚝(연조) 다섯. 크기는 사진에서 가늠한 추정"""
    a, b = Vector((-67.6, 96.7, 0)), Vector((-53.0, 94.4, 0)); d = (b-a).normalized(); n = Vector((-d.y, d.x, 0)); yaw = atan2(d.y, d.x); z = 3.2; L = (b-a).length; m = (a+b)/2
    P('Basalt').box((m.x, m.y, z+.2), (L+4.2, 6.0, 2.4), yaw); P('Stone').box((m.x, m.y, z+1.44), (L+4.5, 6.3, .10), yaw); T = z+1.49
    for i in range(5):
        c = a.lerp(b, i/4); prof = [(.02, 3.75)]
        for k in range(16): t0, t1 = 1-k/16, 1-(k+1)/16; r = lambda t: 1.32*(1-max(0, (t-.30)/.70)**2.3*.62); prof += [(r(t0)-.045, 3.72*t0), (r(t0)+.0, 3.72*t0-.035), (r(t1), 3.72*t1+.035), (r(t1)-.045, 3.72*t1)]
        P('Basalt', True).lathe(prof[::-1], 28, (c.x, c.y, T)); P('RoomDark').box(c-n*1.02+up*(T+1.75), (.56, .5, .95), yaw); P('Basalt').box(c-n*1.10+up*(T+2.28), (.82, .46, .16), yaw)
        if i < 4: q = a.lerp(b, (i+.5)/4); P('Basalt').box((q.x, q.y, T+.55), (1.35, .7, 1.1), yaw); P('Stone').box((q.x, q.y, T+1.14), (1.35, .86, .08), yaw)
    for s in (1,): A = m-n*3.05-d*(L/2+2); B = m-n*3.05+d*(L/2+2); rail([Vector((A.x, A.y, T)), Vector((B.x, B.y, T))], .9, 'Iron', 2.)
    for i in range(9): q = m-n*(3.3+i*.3)-d*(L/2+.4); P('Stone').box((q.x, q.y, T-.0-(i+1)*.165-.6), (2.2, .32, 1.2), yaw)
    for (i, h) in ((1554015589, 3.0), (1554015590, 2.8), (1573887524, 3.0), (1573887525, 3.0)):      # 작은 가게와 숲길 쉼터
        S = SITE[i]; c = S.mean(0); z = min(gz(*q) for q in S)
        if i > 1573000000: hut(S, max(gz(*q) for q in S)+.3, h); continue
        z = max(gz(*q) for q in S)-.2; cottage(S, z, h); P('Dark').prism(S+(S-c)*.16, z+h, z+h+.18, bottom=True)
def cottage(S, z, h):
    """매점과 화장실, 관리동 같은 작은 건물: 돌 굽, 나무 띠, 창과 문"""
    P('White').prism(S, z-3, z+h); q_ = [Vector((*v, 0)) for v in S]
    if sum(a.x*b.y-b.x*a.y for a, b in zip(q_, q_[1:]+q_[:1])) < 0: q_ = q_[::-1]
    for k, (a, b) in enumerate(zip(q_, q_[1:]+q_[:1])):
        d = b-a; L = d.length
        if L < 1: continue
        d.normalize(); n = max(1, int(L/2.4)); yaw = atan2(d.y, d.x); P('Stone').beam(a+up*(z-1.3), b+up*(z-1.3), .16, 3.4); P('Plank').beam(a+up*(z+h-.26), b+up*(z+h-.26), .14, .44)
        for i in range(n):
            m = a+d*(i+.5)*L/n; w = L/n
            if i == n//2 and k % 2 == 0: P('Frame').box(m+up*(z+1.42), (1.24, .14, 2.10), yaw); P('Plank').box(m+up*(z+1.40), (1.06, .18, 1.98), yaw); P('Chrome').box(m+d*.4+up*(z+1.4), (.05, .26, .30), yaw)
            else: P('GlassBlue').box(m+up*(z+1.45), (w*.70, .10, 1.4), yaw); P('Frame').box(m+up*(z+.70), (w*.78, .18, .08), yaw); P('Frame').box(m+up*(z+2.18), (w*.78, .16, .08), yaw); [P('Frame').box(m+d*x*w*.36+up*(z+1.45), (.07, .16, 1.5), yaw) for x in (-1, 0, 1)]
def hut(S, z, h):
    c = S.mean(0); P('Deck').prism(S, z-.2, z, bottom=True); P('RoofMetal').prism(S+(S-c)*.10, z+h, z+h+.2, bottom=True)
    for q in S[::2] if len(S) > 6 else S: P('Wood').beam((*q, gz(*q)-.5), (*q, z+h), .16)
    for a, b in zip(S, np.roll(S, -1, 0)):
        if hypot(*(b-a)) > 2.5: rail([(*a, z), (*b, z)], 1.1, 'Wood', 1.6, w=.08)

def stairs():
    """숲길의 나무 계단과 데크길: 땅에서 조금 띄운 발판, 기둥, 난간"""
    for L in lines('stairs'):
        for a, b in zip(L[:-1], L[1:]):
            a, b = Vector(a)+up*.35, Vector(b)+up*.35; d = b-a; h = hypot(d.x, d.y)
            if h < .2: continue
            yaw = atan2(d.y, d.x); t = Vector((-d.y, d.x, 0))/h; n = max(1, round(abs(d.z)/(.17 if hypot(a.x, a.y) < 260 else .30))) if abs(d.z)/h > .14 else 0
            if n: [P('Deck').box(a.lerp(b, (i+.5)/n), (h/n+.05, 1.7, .05), yaw) for i in range(n)]
            else: q = [a+t*.85, a-t*.85, b-t*.85, b+t*.85]; P('Deck').add(q+[v-up*.08 for v in q], [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]])
            for s in (-1, 1):
                p, q = a+t*s*.88, b+t*s*.88; far = hypot(p.x, p.y) > 260; [P('Wood').beam(p+up*o, q+up*o, w, g, caps=False) for o, w, g in ((-.10, .06, .2), (.98, .09, .06), (.55, .05, .04))[:2 if far else 3]]; P('Wood').beam(p-up*.9, p+up*1.0, .09, caps=False)

def rampart():
    """한양도성: 큰 돌을 쌓은 몸벽(바깥 높이 약 4.4m)과 그 위의 여장. 바깥은 남쪽과 서쪽"""
    for L in lines('wall'):
        Q = [Vector(q) for q in L]; N = []
        for i in range(len(Q)): d = Q[min(i+1, len(Q)-1)]-Q[max(i-1, 0)]; n = Vector((d.y, -d.x, 0)).normalized(); m = Q[i]; N.append(n if n.dot(Vector((-.45, -1, 0))) > 0 else -n)
        z = np.array([q.z for q in Q]); z = np.convolve(np.pad(z, 2, 'edge'), np.ones(5)/5, 'valid'); far = np.hypot(L[:, 0], L[:, 1]) > 620
        for i in range(len(Q)-1):
            v = []
            for k in (i, i+1): q = Vector((Q[k].x, Q[k].y, 0)); n = N[k]; v += [q+n*1.25+up*(z[k]-2.6), q+n*.95+up*(z[k]+2.6), q-n*.75+up*(z[k]+2.6), q-n*.85+up*(z[k]-1.5)]
            P('Rampart').add(v, [[0, 4, 5, 1], [2, 6, 7, 3]]); P('Paving').add([v[1], v[5], v[6], v[2]], [[0, 1, 2, 3]])
            if i % 1 == 0:      # 여장 한 타
                p0, p1 = (v[1]+v[2])/2+N[i]*.45, (v[5]+v[6])/2+N[i+1]*.45; d = p1-p0; zz = max(p0.z, p1.z); a_, b_ = p0+d*.05, p1-d*.05; a_.z = b_.z = zz-.05; yaw = atan2(d.y, d.x); m = (a_+b_)/2; l = (b_-a_).length
                P('Rampart').box((m.x, m.y, zz+.35), (l, .62, 1.0), yaw); P('Ridge').box((m.x, m.y, zz+.90), (l+.06, .80, .12), yaw)
                if not far[i]: [P('RoomDark').box((a_.x+(b_.x-a_.x)*f, a_.y+(b_.y-a_.y)*f, zz+.42), (.24, .64, .30), yaw) for f in (.25, .75)]

def cable():
    """남산 케이블카: 위아래 승강장, 지주 둘, 줄. 차는 따로 만들어 화면에서 움직인다"""
    C = arr('cable').reshape(-1, 3); d0 = Vector(C[1]-C[0]).normalized(); d0.z = 0; d0.normalize(); n = Vector((-d0.y, d0.x, 0)); yaw = atan2(d0.y, d0.x)
    A = Vector(C[0]); zf = -4.0; S = SITE[304260844]; R2 = SITE[468254355]
    c = Vector((*S[:4].mean(0), 0)); q = c+d0*.0; L, B = 16.5, 11.2      # 위 승강장: 북서쪽이 트인 흰 상자와 천창
    P('Stone').box((q.x, q.y, zf-3), (L+1, B+1, 6), yaw); P('Paving').box((q.x, q.y, zf+.03), (L+.8, B+.8, .06), yaw); m = q-d0*3.6
    for s in (-1, 1): w = q+n*s*(B/2-.2); P('White').box((w.x, w.y, zf+1.1), (L, .3, 2.2), yaw); P('GlassBlue').box((w.x, w.y, zf+3.6), (L, .12, 2.8), yaw); [P('White').box((w.x+d0.x*x, w.y+d0.y*x, zf+3.4), (.36, .42, 6.6), yaw) for x in (-8, -4, 0, 4, 8)]
    P('White').box((q.x, q.y, zf+7.0), (L+1.2, B+1.0, .7), yaw); P('White').box((m.x-d0.x*4.4, m.y-d0.y*4.4, zf+3.4), (.4, B, 6.6), yaw); P('RoomLamp').box((q.x, q.y, zf+6.62), (L-3, .3, .05), yaw)
    for x in (-3, 0, 3): w = q+d0*x; P('GlassBlue').box((w.x, w.y, zf+7.40), (2.2, 3.4, .12), yaw); P('White').box((w.x, w.y, zf+7.37), (2.6, 3.8, .10), yaw)
    for s in (-1, 1): w = A+n*s*2.6; P('Iron').box((w.x, w.y, A.z+.5), (5, .5, .8), yaw); P('Iron', True).lathe([(1.25, -.12), (1.4, -.12), (1.4, .12), (1.25, .12), (1.25, -.12)], 28, (w.x-d0.x*2, w.y-d0.y*2, A.z+.2))
    rail([q+d0*(L/2+.1)-n*4.8+up*zf, q+d0*(L/2+.1)-n*4.2+up*zf], 1.1)
    zr = gz(*R2.mean(0)); zr = -1.0; P('Stone').prism(R2, zr-6, zr+5.4); c = R2.mean(0); E = R2+(R2-c)*.10; P('RoofMetal').prism(E, zr+5.4, zr+5.8, bottom=True); P('RoofMetal').prism(c+(R2-c)*.62, zr+5.8, zr+6.7)
    for a, b in zip(R2, np.roll(R2, -1, 0)):
        l = hypot(*(b-a))
        if l > 5: a_, b_ = Vector((*a, 0)), Vector((*b, 0)); dd = (b_-a_).normalized(); nn = Vector((-dd.y, dd.x, 0)); nn = nn if nn.dot(Vector((*(R2.mean(0)), 0))-a_) < 0 else -nn; mm = (a_+b_)/2+nn*.05; [P('GlassBlue').box((mm.x, mm.y, zr+z), (l-1.2, .1, 1.7), atan2(dd.y, dd.x)) for z in (1.5, 4.1)]; [P('Frame').beam(a_+dd*(.6+(l-1.2)*k/6)+nn*.1+up*(zr+.65), a_+dd*(.6+(l-1.2)*k/6)+nn*.1+up*(zr+4.95), .08) for k in range(7)]
    # 지주: 벌어진 네 다리의 격자 탑과 줄을 받치는 팔
    for x, y, g, zc in DATA['pylon']:
        k = int(np.hypot(C[:, 0]-x, C[:, 1]-y).argmin()); e = Vector(C[k+1]-C[k-1]); e.z = 0; e.normalize(); t = Vector((-e.y, e.x, 0)); b = Vector((x, y, g-.5)); H = zc-g+.1; f = lambda u: 2.3-1.3*u; lv = np.linspace(0, 1, 8)
        cr = lambda i, u: b+e*(1, -1, -1, 1)[i % 4]*f(u)+t*(1, 1, -1, -1)[i % 4]*f(u)+up*H*u; [P('Stone').box(cr(i, 0)+up*.2, (1.1, 1.1, 1.4), 0) for i in range(4)]
        for i in range(4):
            P('Steel').beam(cr(i, 0), cr(i, 1), .22)
            for u, v in zip(lv[:-1], lv[1:]): P('Steel').beam(cr(i, u), cr(i+1, v), .09); P('Steel').beam(cr(i+1, u), cr(i, v), .09); P('Steel').beam(cr(i, v), cr(i+1, v), .10)
        top = b+up*(H-.35); P('Steel').beam(top-t*4.0, top+t*4.0, .5, .5); [P('Steel').beam(cr(i, .86), top+t*(3.4 if i < 2 else -3.4), .14) for i in range(4)]
        for s in (-1, 1): w = top+t*s*2.6+up*.32; P('Iron').beam(w-e*2.2-up*.22, w+up*.05, .22, .3); P('Iron').beam(w+up*.05, w+e*2.2-up*.22, .22, .3)
        w = top+up*.3; P('Dark').box(w, (2.6, 8.2, .06), atan2(e.y, e.x)); rail([w-t*4.1-e*1.2, w+t*4.1-e*1.2], 1.); rail([w-t*4.1+e*1.2, w+t*4.1+e*1.2], 1.); P('Steel').line([b+e*(f(0)+.3), b+e*(f(1)+.3)+up*H], .3, .06)
    # 아래 승강장
    S = SITE[383097725]; zb = min(gz(*q) for q in S); c = S.mean(0); zt = float(C[-1][2]); P('Stone').prism(S, zb-2, zb+3.4); P('GlassBlue').prism(c+(S-c)*.97, zb+3.4, zt+3.2, top=False); P('White').prism(S, zb+3.4, zb+3.9); P('White').prism(S, zt-3.4, zt-3.0); P('White').prism(c+(S-c)*1.05, zt+3.2, zt+4.0, bottom=True)
    for a, b in zip(S, np.roll(S, -1, 0)): l = hypot(*(b-a)); [P('Frame').beam((*(a+(b-a)*k/max(1, int(l/2.2))), zb+3.6), (*(a+(b-a)*k/max(1, int(l/2.2))), zt+3.2), .14) for k in range(int(l/2.2)+1)]
    # 줄: 굵은 지지줄 둘과 가는 끌줄
    T = np.gradient(C, axis=0); T /= np.hypot(T[:, 0], T[:, 1])[:, None]
    for s in (-1, 1):
        for off, h, r in ((-.22, 0, .055), (.22, 0, .055), (0, -.35, .03)): P('Rope').line([(p[0]-t[1]*(s*2.6+off), p[1]+t[0]*(s*2.6+off), p[2]+h) for p, t in zip(C, T)], r*2, sides=4)
def cabin():
    """케이블카의 차(48인승): 앞은 +x, 매달린 줄이 z=0. 창이 넓은 상자와 줄 위를 구르는 바퀴 틀"""
    p = lambda m, s=False: part('Cabin', m, s); L, B, H = 5.2, 2.5, 2.35; zf = -5.15
    p('Iron').box((0, 0, -.02), (3.2, .5, .28)); [p('Dark').lathe([(.001, -.06), (.2, -.06), (.2, .06), (.001, .06)], 12, (x, 0, 0)) for x in ()]
    for x in (-1.35, -.95, -.35, .35, .95, 1.35): [p('Chrome').beam((x, y, .16), (x, y+.05, .16), .30, sides=12) for y in (-.24, .19)]
    p('Iron').beam((0, 0, -.1), (0, 0, zf+H+.3), .20, .30); p('Iron').box((0, 0, zf+H+.28), (3.4, .9, .14)); [p('Iron').beam((x, 0, zf+H+.9), (x*2.2, 0, zf+H+.3), .10) for x in (-.7, .7)]
    pr = lambda x: [(x, -B/2+.18, zf), (x, B/2-.18, zf), (x, B/2, zf+.35), (x, B/2, zf+H-.3), (x, B/2-.25, zf+H), (x, -B/2+.25, zf+H), (x, -B/2, zf+H-.3), (x, -B/2, zf+.35)]
    p('CabinFloor').box((0, 0, zf+.05), (L, B-.36, .10)); p('CabinIn').box((0, 0, zf+H-.02), (L-.05, B-.55, .03)); p('Cabin').box((0, 0, zf+H+.05), (L+.06, B-.44, .13))
    for s in (-1, 1):
        p('Cabin').add([(x, s*(B/2-.18), zf-.02) for x in (-L/2, L/2)]+[(x, s*B/2, zf+.35) for x in (L/2, -L/2)], [[0, 1, 2, 3]]); p('Cabin').box((0, s*(B/2-.02), zf+.66), (L, .07, .64)); p('Red').box((0, s*(B/2+.02), zf+.80), (L+.02, .012, .10)); p('Cabin').box((0, s*(B/2-.05), zf+H-.18), (L, .08, .30)); p('CabinGlass').box((0, s*(B/2-.02), zf+1.52), (L-.1, .02, 1.10))
        for x in (-L/2+.05, -1.35, 0, 1.35, L/2-.05): p('Frame').box((x, s*(B/2-.02), zf+1.52), (.075, .075, 1.12))
        x = s*(L/2-.03); p('Cabin').box((x, 0, zf+.50), (.07, B-.1, .98)); p('Red').box((x+s*.04, 0, zf+.80), (.012, B-.08, .10)); p('Cabin').box((x, 0, zf+H-.16), (.07, B-.3, .30)); p('CabinGlass').box((x, 0, zf+1.52), (.02, B-.1, 1.10)); [p('Frame').box((x, y, zf+1.52), (.075, .075, 1.12)) for y in (-.62, .62)]; p('Lamp').box((x+s*.045, .8, zf+.42), (.02, .22, .12)); p('Lamp').box((x+s*.045, -.8, zf+.42), (.02, .22, .12))
        p('Bench').box((0, s*(B/2-.24), zf+.46), (L-.7, .30, .07)); p('Chrome').beam((-L/2+.2, s*.5, zf+H-.32), (L/2-.2, s*.5, zf+H-.32), .035, sides=8); [p('Chrome').beam((x, s*.5, zf+.1), (x, s*.5, zf+H-.05), .035, sides=8) for x in (-1.35, 1.35)]
    p('RoomLamp').box((0, 0, zf+H-.045), (L-1.4, .16, .02))

def mast():
    """서쪽 옆의 방송 송신탑. 높이 약 122m는 사진의 비례로 가늠한 추정"""
    c = Vector((-69.5, -4.5, .4)); a0 = .1; g = part; S = [(0, 15, 9, 10.4, 'Red', 1), (9, 10.4, 21, 8, 'MastWhite', 2), (21, 6.2, 36, 4.6, 'Red', 4), (36, 4.6, 54, 3.4, 'MastWhite', 6), (54, 3.4, 70, 2.5, 'Red', 7), (70, 2.5, 88, 1.6, 'MastWhite', 9), (88, 1.3, 102, 1.0, 'Red', 9), (102, 1.0, 112, .8, 'MastWhite', 8)]; q = lambda m: part('Tower', m)
    P('Paving').prism(SITE[238866254], -1.2, .4); P('White').box((c.x-6.5, c.y+9.5, 1.9), (5, 3, 3)); P('White').prism(SITE[1214950318], -1.5, 3.8); P('Dark').prism(SITE[1214950318]*1., 3.8, 4.0)
    for i in (1214950311, 1214950312): z = min(gz(*v) for v in SITE[i]); P('White').prism(SITE[i], z-.6, z+3.); P('RoofBlue').prism(SITE[i]+(SITE[i]-SITE[i].mean(0))*.12, z+3., z+3.2, bottom=True)
    for z0, w0, z1, w1, m, n in S:
        cr = lambda k, t: c+Vector((cos(a0+pi/4+k*pi/2), sin(a0+pi/4+k*pi/2), 0))*(w0+(w1-w0)*t)*.7071+up*(z0+(z1-z0)*t); th = .10+.022*w0
        for k in range(4):
            q(m).beam(cr(k, 0), cr(k, 1), th*1.2)
            for i in range(n): a, b = i/n, (i+1)/n; q(m).beam(cr(k, a), cr(k+1, b), th*.5); q(m).beam(cr(k+1, a), cr(k, b), th*.5); q(m).beam(cr(k, b), cr(k+1, b), th*.6)
        q('Steel').beam(c+up*z0, c+up*z1, .22, sides=8)
    for z, r in ((21, 5.2), (54, 3.0), (88, 1.9)): q('Steel').lathe([(.3, z), (r, z), (r, z+.12), (.3, z+.12)], 4, c, a0+pi/4, a0+pi/4+2*pi); q('Steel').ring(r, z+1.1, .07, 4, c=c, a0=a0+pi/4, a1=a0+pi/4+2*pi)
    q('Red').lathe([(.45, 112), (.40, 119), (.02, 119.2)], 12, c); q('Steel').beam(c+up*119, c+up*122, .06); [q('Steel').ring(.5, z, .14, 12, c=c) for z in np.arange(112.6, 119, 1.1)]
    for z in (54.6, 88.6, 121.6): q('Beacons' if 0 else 'Beacon').ball(c+up*(z+.3), .22, 8, 5)
    for z, k in ((25, 0), (28, 1), (31, 3), (40, 0), (46, 2)): b = a0+k*pi/2+.3; e = Vector((cos(b), sin(b), 0)); q('White').beam(c+e*3.4+up*z, c+e*3.8+up*z, 1.8, sides=18)

def small():
    """공원의 작은 건물: 화장실, 안내센터, 조망터, 버스 정류장"""
    S = SITE[304260843]; z = max(gz(*q) for q in S); P('Stone').prism(S, z-4, z+3.4); P('Dark').prism(S+(S-S.mean(0))*.1, z+3.4, z+3.7, bottom=True); S = SITE[244387320]; z = max(gz(*q) for q in S)-.3; cottage(S, z, 3.2)
    P('RoofMetal').prism(S+(S-S.mean(0))*.12, z+3.2, z+3.5, bottom=True)
    S = SITE[1554012455]; z = max(gz(*q) for q in S)+.4; P('Deck').prism(S, z-.2, z, bottom=True)
    for a, b in zip(S, np.roll(S, -1, 0)):
        rail([(*a, z), (*b, z)], 1.15, 'Wood', 1.8, w=.09); [P('Wood').beam((*q, gz(*q)-1), (*q, z), .22) for q in (a,)]
    c = np.array((232., -30.)); zb = gz(*c)+.1; a = -.85; d = Vector((cos(a), sin(a), 0)); t = Vector((-sin(a), cos(a), 0)); q = Vector((*c, zb))      # 정류장
    P('Paving').box(q-up*.6, (17, 3.4, 1.4), a); [P('Iron').beam(q+d*x-t*1.1+up*.1, q+d*x-t*1.1+up*2.7, .14) for x in (-5, 0, 5)]; P('Iron').box(q+up*2.8+t*.1, (12, 2.9, .12), a); [P('Wood').box(q+up*2.68+t*(-1.1+k*.4), (11.6, .10, .08), a) for k in range(7)]; P('Pane').add([q-d*5-t*1.1+up*.4, q+d*5-t*1.1+up*.4, q+d*5-t*1.1+up*2.4, q-d*5-t*1.1+up*2.4], [[0, 1, 2, 3]]); P('RoomLamp').box(q+up*2.62, (8, .1, .04), a)
    [P('Iron').beam(q+d*x+t*1.5+up*.1, q+d*x+t*1.5+up*.9, .12, sides=8) for x in np.arange(-8, 8.1, 2.3)]; P('SignGreen').box(q+d*6.6+up*2.3, (.8, .12, 1.0), a); P('Iron').beam(q+d*6.6, q+d*6.6+up*2.8, .08)
def build(): plaza_building(); square(); pavilion(); beacon(); stairs(); rampart(); cable(); cabin(); mast(); small()
