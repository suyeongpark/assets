"""수다라장과 법보전: 살창, 판가와 경판, 지붕틀, 기와. 나무결과 담, 현판, 경판 글씨 그림도 여기서 그린다. panjeon.py가 불러 쓴다.
단면의 높이, 살창 크기, 살의 굵기는 논문의 그림과 숫자에서 잰 값이다. 근거는 README 참고"""
import sys
from kit import *
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else HERE)

# ══ 그림: 나무결, 회벽, 흙과 기와로 켜켜이 쌓은 담
def img(a): return Image.fromarray((np.clip(a, 0, 1)*255).astype('uint8'))
def stretch(seed, w=1024, h=512, kx=4, ky=48, octs=4):           # 가로로 길게 늘어난 노이즈
    r = np.random.default_rng(seed); s = np.zeros((h, w)); a = 1.
    for o in range(octs):
        px, py = kx*2**o, min(ky*2**o, h); g = r.random((py, px)); x = np.arange(w)/w*px; y = np.arange(h)/h*py; i, j = x.astype(int), y.astype(int); u, v = x-i, y-j; u, v = u*u*(3-2*u), v*v*(3-2*v); v = v[:, None]
        s += a*((g[j][:, i]*(1-u)+g[j][:, (i+1) % px]*u)*(1-v)+(g[(j+1) % py][:, i]*(1-u)+g[(j+1) % py][:, (i+1) % px]*u)*v); a *= .62
    return (s-s.min())/(s.max()-s.min())
ww, wh = 1024, 512; warp = stretch(41, ww, wh, 1, 4, 3); fine = stretch(42, ww, wh, 6, 128, 2); yy = np.arange(wh)[:, None]/wh
rings = (.5+.5*np.sin((yy*7+warp*3.4)*2*pi))**1.6; g = .80+.075*(rings-.5)+.30*(fine-.5)+.20*(stretch(43, ww, wh, 2, 10, 3)-.5)
rw = np.random.default_rng(44)
for _ in range(34):                                              # 마른 나무의 갈라진 금
    y, x, l = rw.integers(wh), rw.integers(ww), rw.integers(90, 420); xs = np.arange(l); ys = (y+np.cumsum(rw.normal(size=l)*.16)).astype(int); t = np.sin(np.linspace(0, pi, l))
    for d, k in ((0, .46), (1, .26*(l > 200))): g[(ys+d) % wh, (xs+x) % ww] *= 1-k*t
for _ in range(3):                                               # 옹이
    cx, cy, r0 = rw.integers(ww), rw.integers(40, wh-40), rw.uniform(7, 15); X, Y = np.meshgrid(np.arange(ww)-cx, np.arange(wh)-cy); X = (X+ww/2) % ww-ww/2; q = np.hypot(X/2.1, Y)/r0; g = g*(1-.55*np.exp(-q**2*1.3))+.10*np.sin(q*7)*np.exp(-q*.75)
save('wood', img(np.stack([g*1.02, g*.985, g*.93], -1)), 'JPEG')
p0 = noise2(512, 51, 6, 3, .6); g = .90+.10*(p0-.5)+.05*(noise2(512, 52, 3, 64, .9)-.5); save('plaster', img(np.stack([g, g*.985, g*.95], -1)), 'JPEG')
# 기와 담: 진흙 켜 사이에 암키와 조각이 가로줄로 박혀 있다 (그림 한 장 = 2.4 x 1.2 m)
h, w = 512, 1024; mud = noise2(1024, 53, 6, 8, .6)[:h]; a = np.stack([.70+.22*mud, .53+.19*mud, .345+.13*mud], -1); rw = np.random.default_rng(54); n = 13
for i in range(n):
    x = rw.integers(80); y0 = (i+.5)*h/n
    while x < w+60:
        l = rw.integers(70, 128); xs = np.arange(x, x+l); t = np.linspace(-1, 1, l); y = y0+rw.normal()*2.0+4.5*(1-t*t)*rw.choice([-.3, 1]); th = rw.uniform(6.5, 10); c = A([.40, .37, .33])*rw.uniform(.62, 1.12)
        for k in range(l):
            c0, c1 = int(y[k]-th/2), int(y[k]+th/2); a[c0 % h:max(c0 % h, c1 % h)+1, xs[k] % w] = c*(.85+.3*rw.random()); a[(c1+1) % h:(c1+3) % h or h, xs[k] % w] *= .62
        x += l+rw.integers(2, 14)
save('tilewall', img(a), 'JPEG')
# 현판과 주련, 경판 글씨
SG = Image.new('RGB', (1024, 1024), (30, 24, 20)); Dg = ImageDraw.Draw(SG); GOLD, INK = (236, 178, 52), (24, 22, 22)
def board(n, x, y, w, h, s, fg, bg, edge, cols=1, fr=9, k=.80):   # 가로 현판은 오른쪽부터, cols > 1이면 세로로 cols줄
    region(n, x, y, w, h); Dg.rectangle([x, y, x+w, y+h], fill=edge); Dg.rectangle([x+fr, y+fr, x+w-fr, y+h-fr], fill=bg); W_, H_ = w-2*fr, h-2*fr; rows = len(s)//cols if cols > 1 else 1; nx, ny = (cols, rows) if cols > 1 else (len(s), 1)
    px = int(min(W_/nx, H_/ny)*k); f = font(px)
    for i, ch in enumerate(s): c, r = (i//rows, i % rows) if cols > 1 else (i, 0); Dg.text((x+w-fr-W_*(c+.5)/nx, y+fr+H_*(r+.5)/ny), ch, font=f, fill=fg, anchor='mm')
def pillar(n, x, s, fg=INK, bg=(214, 208, 194)): region(n, x, 420, 74, 590); Dg.rectangle([x, 420, x+74, 1010], fill=bg); f = font(int(min(60, 560/len(s)*.92))); [Dg.text((x+37, 420+590*(i+.5)/len(s)), ch, font=f, fill=fg, anchor='mm') for i, ch in enumerate(s)]
board('sutra', 4, 4, 500, 150, '修多羅藏', GOLD, (30, 26, 24), (86, 124, 134)); board('beopbo', 512, 4, 440, 150, '法寶殿', GOLD, (30, 26, 24), (86, 124, 134)); board('eight', 4, 162, 520, 130, '八萬大藏經', (206, 196, 176), (40, 34, 30), (74, 58, 44)); board('boan', 532, 162, 340, 120, '普眼堂', (214, 206, 190), (44, 40, 38), (84, 66, 50)); board('daejeok', 880, 162, 140, 190, '大寂光殿', GOLD, (26, 22, 22), (44, 74, 82), 2, 8, .86); board('daebang', 4, 300, 460, 110, '大方廣殿', (204, 206, 204), (38, 62, 76), (80, 40, 32))
for i, (s, *c) in enumerate((('四十年說何曾法',), ('六千卷經獨此方',), ('圓覺道場何處',), ('現今生死卽是',), ('佛身充滿', (38, 62, 140)), ('法力難思', (38, 62, 140)))): pillar(f'jr{i}', 4+i*80, s, *c)
save('sign', SG.filter(ImageFilter.GaussianBlur(.6)).quantize(128))
# 경판: 반야심경(현장 옮김)의 글자를 23줄 14자에 맞춰 놓고 좌우를 뒤집는다. 실제 경판의 글씨와 줄 나눔이 아니다
BODY = '觀自在菩薩行深般若波羅蜜多時照見五蘊皆空度一切苦厄舍利子色不異空空不異色色卽是空空卽是色受想行識亦復如是舍利子是諸法空相不生不滅不垢不淨不增不減是故空中無色無受想行識無眼耳鼻舌身意無色聲香味觸法無眼界乃至無意識界無無明亦無無明盡乃至無老死亦無老死盡無苦集滅道無智亦無得以無所得故菩提薩埵依般若波羅蜜多故心無罣礙無罣礙故無有恐怖遠離顚倒夢想究竟涅槃三世諸佛依般若波羅蜜多故得阿耨多羅三藐三菩提故知般若波羅蜜多是大神呪是大明呪是無上呪是無等等呪能除一切苦眞實不虛故說般若波羅蜜多呪卽說呪曰揭帝揭帝般羅揭帝般羅僧揭帝菩提僧莎訶'
assert len(BODY) == 260, len(BODY)
W_, H_ = 2048, 768; PR = Image.new('L', (W_, H_), 0); d = ImageDraw.Draw(PR); f = font(46); cw, chh = W_/24.6, H_/15.1; lines = ['般若波羅蜜多心經', '　　唐三藏法師玄奘譯']+[BODY[i:i+14] for i in range(0, 260, 14)]+['般若波羅蜜多心經']
rw = np.random.default_rng(5)
for c, s in enumerate(lines):
    for r_, ch in enumerate(s): d.text((W_-cw*(c+1.3)+rw.normal()*1.1, chh*(r_+1.05)+rw.normal()*1.1), ch, font=f, fill=255, anchor='mm')
d.rectangle([18, 16, W_-18, H_-16], outline=255, width=5); PR.save(f'{TMP}/print.png')
os.makedirs(OUT+'/web/src/data', exist_ok=True); PR.resize((1536, 576), Image.LANCZOS).quantize(16).save(OUT+'/web/src/data/print.png', optimize=True)
m = np.asarray(PR.transpose(Image.FLIP_LEFT_RIGHT).filter(ImageFilter.GaussianBlur(1.4))).astype(float)/255; edge = np.asarray(PR.transpose(Image.FLIP_LEFT_RIGHT).filter(ImageFilter.GaussianBlur(5))).astype(float)/255; w1 = np.asarray(Image.fromarray((stretch(61, 1024, 512, 4, 64, 3)*255).astype('uint8')).resize((W_, H_)))/255.
v = .25+.30*m+.16*(w1-.5)-.14*edge*(1-m); save('carve', img(np.stack([v*1.06, v*.90, v*.78], -1)).resize((1536, 576), Image.LANCZOS), 'JPEG')
mat('Wood', 'wood', .82); mat('Wall', 'plaster', .92); mat('TileWall', 'tilewall', .95); mat('Sign', 'sign', .6); mat('Carve', 'carve', .55); mat('Lime', 'plaster', .9); mat('Block', 'wood', .6)

# ══ 나무 부재: 나무결이 긴 쪽을 따라 흐르게 편다
OUTW, INW, DOORW = A((.42, .285, .175)), A((.36, .215, .115)), A((.40, .30, .205)); BROWN = A((.30, .165, .085)); RW = np.random.default_rng(77)
def wood(g, x0, x1, y0, y1, z0, z1, c=OUTW, skip='', m='Wood', v=.10):
    p = A([[x0, y0, z0], [x1, y1, z1]], float); L = p[1]-p[0]; ax = int(np.argmax(L)); o = RW.random(2)*7; c = A(c)*(1-v+2*v*RW.random()); V = A([(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], float)
    F, U = [], []
    for k, f in dict(b=[3, 2, 1, 0], t=[4, 5, 6, 7], s=[0, 1, 5, 4], e=[1, 2, 6, 5], n=[2, 3, 7, 6], w=[3, 0, 4, 7]).items():
        if k in skip: continue
        q = V[f]-p[0]; nrm = 2 if k in 'bt' else 1 if k in 'sn' else 0; a = ax if ax != nrm else [i for i in range(3) if i != nrm][0]; b = [i for i in range(3) if i not in (a, nrm)][0]; F.append(f); U.append([(e[a]/2.0+o[0], e[b]/1.0+o[1]+nrm*.31) for e in q])
    g.add(m, V, F, U, c); return g
def beam(g, p, q, w, h, c=OUTW, m='Wood'): g.loft(m, *(lambda P, Q, o: ([[tuple(P+e) for e in o], [tuple(Q+e) for e in o]],))(*(lambda P, Q: (P, Q, (lambda d: (lambda u: (lambda t: A([-u*w-t*h, u*w-t*h, u*w+t*h, -u*w+t*h])/2)(np.cross(u, d)))((lambda u: u/np.linalg.norm(u) if np.linalg.norm(u) > .01 else A((1., 0, 0)))(np.cross(d, (0, 0, 1)))))((Q-P)/np.linalg.norm(Q-P))))(A(p, float), A(q, float))), cap=(True, True), uv=(2*(w+h), .5), c=A(c)*(.9+.2*RW.random()))
def pole(g, p, q, r, k=8, c=OUTW, r2=None, cap=(True, True), m='Wood'):
    p, q = A(p, float), A(q, float); d = (q-p)/np.linalg.norm(q-p); u = np.cross(d, (0, 0, 1) if abs(d[2]) < .95 else (1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(u, d); a = (np.arange(k)+.5)/k*2*pi; o = np.outer(np.cos(a), u)+np.outer(np.sin(a), w); g.loft(m, [p+o*r, q+o*(r2 or r)], cap=cap, uv=(2*pi*r, .5), c=A(c)*(.88+.24*RW.random()))
def wall(g, x0, x1, z0, z1, y, t=.05, c=(.90, .76, .54), hole=None):
    """앞뒤로 회를 바른 벽. hole=(x0, x1, z0, z1)이면 그 자리를 비운다"""
    R = [(x0, x1, z0, z1)] if hole is None else [(x0, x1, z0, hole[2]), (x0, x1, hole[3], z1), (x0, hole[0], hole[2], hole[3]), (hole[1], x1, hole[2], hole[3])]
    for a, b, p, q in R:
        if b-a > .004 and q-p > .004: g.box('Wall', a, b, y-t, y+t, p, q, c)
def slats(g, x0, x1, z0, z1, y, c=OUTW, w=.035, d=.065, gap=.068, fr=.08, fd=.06, sill=True):
    """붙박이 살창: 살 너비 35, 깊이 65, 사이 68, 틀 80 x 120 mm"""
    n = max(2, int(round((x1-x0-gap)/(w+gap)))); s = (x1-x0)/(n+ (gap/(w+gap)))
    p = (x1-x0-n*w)/(n+1)
    for i in range(n): a = x0+p+(w+p)*i; wood(g, a, a+w, y-d/2, y+d/2, z0-.02, z1+.02, c, 'bt', v=.16)
    for a, b in ((x0-fr, x0), (x1, x1+fr)): wood(g, a, b, y-fd, y+fd, z0-fr, z1+fr, c)
    for a, b in ((z0-fr, z0), (z1, z1+fr)): wood(g, x0, x1, y-fd-.004, y+fd+.004, a, b, c, 'ew')

# ══ 수다라장과 법보전. 바닥(판전 안 흙바닥)이 z=0이고 자리에 놓을 때 ZF만큼 올린다
BAY, NB, HX, HY, ZF = 60.44/15, 15, 60.44/2, 8.73/2, .45; R0 = .26
RF = Roof(HX+1.72, HY+1.79, 3.42, (HX+1.72)-(HY+1.79), .42, .16, .13, 0); ZE = 4.13; top = lambda y: ZE+RF.P(RF.Y-abs(y))     # 기와 윗면 높이
WIN = dict(SF=((1.19, 2.92, 3.38), (2.14, .70, 1.74)), SR=((2.12, 2.62, 3.50), (1.18, .68, 1.90)), BF=((1.14, 2.94, 3.37), (2.27, .70, 1.68)), BR=((2.19, 2.50, 3.55), (2.01, .72, 1.68)), SD=((1.19, 2.92, 3.38), (2.14, .70, 1.74)))   # (너비, 아래, 위): 위 창, 아래 창
def column_(g, x, y, zt=4.02, r=R0, base=True, z0=.02, c=OUTW):    # 배흘림 기둥과 자연석 주춧돌
    P = [(r*.90, z0), (r*1.0, z0+.9), (r*1.02, z0+1.5), (r*.95, z0+2.8), (r*.80, zt)]; k = 14; a = np.arange(k)/k*2*pi; o = RW.random()*3
    with g.at(x, y, 0, o):
        g.loft('Wood', [[(q*cos(t), q*sin(t), z) for t in a] for q, z in P], uv=(1.0, .5), c=c*(.92+.16*RW.random()))
        if base: e = RW.random()*6; g.lathe('Stone', [(r*1.95, -.14), (r*1.9, -.02), (r*1.55, .05), (r*1.2, .07)], 11, (.46, .42, .36), f=lambda t, q, z: 1+.13*sin(2*t+e)+.08*sin(3*t+e*2))
def capital(g, x, y, z, s=1, c=OUTW):                             # 주두와 간단한 초공
    with g.at(x, y, 0):
        g.sq('Wood', [(.20, z), (.27, z+.10), (.27, z+.20)], c)
        for q in (-1, 1): g.ext('Wood', [(q*.10, z-.24), (q*.42, z-.18), (q*.62, z-.02), (q*.68, z+.10), (q*.52, z+.06), (q*.40, z+.12), (q*.10, z+.14)][::q], -.06, .06, 'x', c*1.05)
def midbeam(g, z0, z1, y, c=OUTW, x=BAY/2): wood(g, -x, x, y-.09, y+.09, z0, z1, c)
def wallbay_(name, kind, half=BAY/2, door=None):
    """기둥 사이 벽 한 칸: 하인방, 중인방, 창방, 위아래 살창. 바깥이 -y"""
    g = Geo(name); X = half-.17; (uw, u0, u1), (lw, l0, l1) = WIN[kind]; zb = 2.03 if u0 > 2.7 else 1.99; zt = 2.36 if u0 > 2.7 else 2.32; e = .08; k = X/(BAY/2-.17); uw *= min(1, k+.05); lw *= min(1, k+.05)
    wood(g, -half, half, -.10, .10, 3.72, 4.05, OUTW); wood(g, -half, half, -.07, .07, 4.05, 4.24, OUTW*.96); midbeam(g, zb, zt, 0, x=half); wood(g, -X, X, -.08, .08, .10, .34, OUTW); g.box('Wall', -X, X, -.10, .13, -.12, .12, (.55, .45, .33))
    P = (.88, .73, .50) if kind[0] == 'S' else (.90, .77, .56)
    wall(g, -X, X, zt, 3.72, 0, c=P, hole=(-uw/2-e, uw/2+e, u0-e, u1+e)); slats(g, -uw/2, uw/2, u0, u1, 0)
    if door is None:
        if kind[0] == 'B' and kind[1] == 'F':                     # 법보전 앞 아래쪽은 널벽
            for s in (-1, 1):
                n = 3; a = lw/2+e; b = X; [wood(g, *sorted((s*(a+(b-a)*i/n), s*(a+(b-a)*(i+1)/n))), -.035, .035, .34, zb, OUTW*.95) for i in range(n)]
            wood(g, -lw/2-e, lw/2+e, -.05, .05, .34, l0-e, OUTW*.9); wood(g, -lw/2-e, lw/2+e, -.05, .05, l1+e, zb, OUTW*.9)
        else:
            wall(g, -X, X, .34, zb, 0, c=A(P)*(1.02 if kind != 'SR' else 1.06), hole=(-lw/2-e, lw/2+e, l0-e, l1+e))
            for s in (-1, 1): wood(g, *sorted((s*(lw/2+e+.0), s*(lw/2+e+.07))), -.055, .055, .34, zb, OUTW)
        slats(g, -lw/2, lw/2, l0, l1, 0)
    else:                                                        # 널문과 좁은 살창
        s = door; a, b = sorted((s*.35, s*(X-.10))); wood(g, a-.09, a, -.09, .09, .34, zb, OUTW); wood(g, b, b+.09, -.09, .09, .34, zb, OUTW); n = 4; [wood(g, a+(b-a)*i/n+.003, a+(b-a)*(i+1)/n-.003, -.055, -.01, .34, zb, DOORW) for i in range(n)]
        for z in (.66, 1.66): wood(g, a, b, -.085, -.055, z, z+.12, DOORW*.8); [g.box('Paint', a+(b-a)*(i+.5)/5-.018, a+(b-a)*(i+.5)/5+.018, -.095, -.085, z+.04, z+.08, (.05, .05, .05)) for i in range(5)]
        a, b = sorted((s*.26, -s*X)); q0, q1 = a+.20, b-.20; wall(g, a, b, .34, zb, 0, c=P, hole=(q0-e, q1+e, l0-e, l1+e)); slats(g, q0, q1, l0, l1, 0)
    return g
for k in ('SF', 'SR', 'BF', 'BR'): wallbay_('Bay'+k, k)
wallbay_('BayBD0', 'BF', door=1); wallbay_('BayBD1', 'BF', door=-1); WY = HY/2; wallbay_('BayEnd', 'SD', HY/2)
def outline(w, h0, h1, n=40, p=2.9):                              # 종 모양 문: 아래는 넓적하고 위는 둥글다
    a = -pi/2+np.arange(n)/n*2*pi; c, s = np.cos(a), np.sin(a); zc = (h0+h1)/2; q = np.where(s < 0, 4.2, 2.25); return np.stack([w/2*np.sign(c)*abs(c)**(2/q)*(1-.05*s), zc+(h1-h0)/2*np.sign(s)*abs(s)**(2/q)], 1)
def sudara_front():
    g = Geo('SudaraGate'); X = BAY/2-.17; wood(g, -BAY/2, BAY/2, -.10, .10, 3.72, 4.05, OUTW); wood(g, -BAY/2, BAY/2, -.07, .07, 4.05, 4.24, OUTW); midbeam(g, 2.86, 3.10, 0); wood(g, -X, X, -.09, .09, -.05, .10, OUTW)
    W, H0, H1 = 1.28, .10, 2.86; n = 40; I = outline(2.40, .13, 2.74, n); a = np.arctan2(I[:, 1]-(H0+H1)/2, I[:, 0]); k = np.minimum(W/np.maximum(abs(np.cos(a)), 1e-6), (H1-H0)/2/np.maximum(abs(np.sin(a)), 1e-6)); O = np.stack([k*np.cos(a), (H0+H1)/2+k*np.sin(a)], 1)
    for y, f in ((-.07, 1), (.07, -1)): R = [[(x, y, z) for x, z in P] for P in (O, I)]; g.add('Wood', A(R).reshape(-1, 3), [[i, (i+1) % n, n+(i+1) % n, n+i][::f] for i in range(n)], [[(q[i][1]/2, q[i][0]) for q, i in ((O, i), (O, (i+1) % n), (I, (i+1) % n), (I, i))][::f] for i in range(n)], DOORW*1.05)
    g.loft('Wood', [[(x, y, z) for x, z in I] for y in (-.07, .07)], uv=(3, .5), c=DOORW)
    for s in (-1, 1):
        wood(g, *sorted((s*W, s*(W+.13))), -.10, .10, .10, 2.86, OUTW*1.1); wood(g, *sorted((s*(W+.13), s*X)), -.05, .05, .10, 2.86, DOORW)
        for z in (.75, 1.9): wood(g, *sorted((s*(W-.06), s*(W+.28))), -.125, -.10, z, z+.07, DOORW*.7)
        g.box('Wood', *sorted((s*1.30, s*1.36)), .12, 1.20, .16, 2.75, DOORW*.75)            # 안으로 열어 둔 문짝
    x0, x1, z0, z1 = -X+.12, X-.12, 3.14, 3.66; wood(g, -X, -X+.12, -.05, .05, 3.10, 3.72); wood(g, X-.12, X, -.05, .05, 3.10, 3.72)   # 교창
    for i in range(-6, 46):
        for d in (-1, 1):
            a = x0+i*.10; p, q = (a, a+(z1-z0)) if d > 0 else (a+(z1-z0), a); u0, u1 = 0, 1; lo, hi = min(p, q), max(p, q)
            if hi <= x0 or lo >= x1: continue
            f = lambda x: z0+(z1-z0)*((x-p)/(q-p)); P0, P1 = max(lo, x0), min(hi, x1); g.bar('Paint', (P0, d*.008, f(P0)), (P1, d*.008, f(P1)), .016, .018, (.05, .045, .04))
    def sg(n, w, h, z, y, t=.10): g.pic(n, [(-w/2, y-t, z), (w/2, y-t, z), (w/2, y-t-.26, z+h), (-w/2, y-t-.26, z+h)], m='Sign'); g.loft('Paint', [[(-w/2, y-t+e, z), (w/2, y-t+e, z), (w/2, y-t-.26+e, z+h), (-w/2, y-t-.26+e, z+h)] for e in (.004, .06)], cap=(False, True), c=(.10, .14, .15))
    sg('sutra', 2.35, .72, 3.42, -.14)
    for i, s in ((0, 1), (1, -1)): x = s*BAY/2; g.pic(f'jr{i}', [(x-.17, -.37, 1.05), (x+.17, -.37, 1.05), (x+.17, -.33, 3.45), (x-.17, -.33, 3.45)], m='Sign'); wood(g, x-.18, x+.18, -.365, -.30, 1.03, 3.47, DOORW*.8, 's')
    return g
sudara_front()
def open_bay(name, w=1.7, h=2.35, sign_=None, jr=None, leaves=True):  # 가운데 문칸
    g = Geo(name); X = BAY/2-.17; wood(g, -BAY/2, BAY/2, -.10, .10, 3.72, 4.05); wood(g, -BAY/2, BAY/2, -.07, .07, 4.05, 4.24); midbeam(g, h+.16, h+.44, 0); wood(g, -X, X, -.09, .09, -.05, .10); wall(g, -X, X, h+.44, 3.72, 0)
    for s in (-1, 1):
        a, b = sorted((s*w/2, s*X)); wood(g, *sorted((s*w/2, s*(w/2+.12))), -.09, .09, .10, h+.16); wall(g, *sorted((s*(w/2+.12), s*X)), .10, h+.16, 0)
        if leaves:                                               # 바깥으로 연 문짝
            for i in range(3): wood(g, *sorted((s*(w/2+.02), s*(w/2+.06))), -.10-(i+1)*w/6, -.10-i*w/6-.004, .14, h+.10, DOORW)
            for z in (.5, 1.8): wood(g, *sorted((s*(w/2+.06), s*(w/2+.09))), -.10-w/2, -.10, z, z+.10, DOORW*.8)
    wood(g, -w/2-.12, w/2+.12, -.09, .09, h, h+.16)
    if sign_: n, sw, sh, z = sign_; g.pic(n, [(-sw/2, -.24, z), (sw/2, -.24, z), (sw/2, -.48, z+sh), (-sw/2, -.48, z+sh)], m='Sign'); g.loft('Paint', [[(-sw/2, -.236+e, z), (sw/2, -.236+e, z), (sw/2, -.476+e, z+sh), (-sw/2, -.476+e, z+sh)] for e in (0, .06)], cap=(False, True), c=(.10, .14, .15))
    if jr:
        for i, s in zip(jr, (1, -1)): x = s*BAY/2; g.pic(f'jr{i}', [(x-.17, -.37, 1.05), (x+.17, -.37, 1.05), (x+.17, -.33, 3.45), (x-.17, -.33, 3.45)], m='Sign'); wood(g, x-.18, x+.18, -.365, -.30, 1.03, 3.47, DOORW*.8, 's')
    return g
open_bay('SudaraBack', 1.55, 2.30); open_bay('BeopGate', 2.3, 2.55, ('beopbo', 1.75, .60, 3.30), (2, 3)); open_bay('BeopBack', 1.2, 2.2, leaves=False)

# ── 지붕틀: 대들보, 종보, 동자주, 도리, 서까래
PZ, MZ, TZ, MY = 4.39, 5.52, 6.97, 2.20
def frame_():
    g = Geo('Frame'); c = INW*.92; wood(g, -.17, .17, -HY-.05, HY+.05, 4.08, 4.46, c); wood(g, -.14, .14, -MY-.2, MY+.2, 5.16, 5.48, c)
    for s in (-1, 1): wood(g, -.10, .10, s*MY-.13, s*MY+.13, 4.46, 5.16, c); g.ext('Wood', [(s*MY-.5, 4.98), (s*MY-.3, 4.82), (s*MY+.3, 4.82), (s*MY+.5, 4.98), (s*MY+.42, 5.14), (s*MY-.42, 5.14)], -.07, .07, 'x', c*1.1); g.ext('Wood', [(s*MY-.42, 4.46), (s*MY-.34, 4.66), (s*MY+.34, 4.66), (s*MY+.42, 4.46)][::-1], -.11, .11, 'x', c)
    wood(g, -.10, .10, -.11, .11, 4.46, 5.16, c); wood(g, -.10, .10, -.12, .12, 5.48, 6.80, c); g.ext('Wood', [(-.44, 6.55), (-.3, 6.42), (.3, 6.42), (.44, 6.55), (.36, 6.70), (-.36, 6.70)], -.07, .07, 'x', c*1.1)
    for s in (-1, 1): beam(g, (0, s*1.55, 5.5), (0, s*.12, 6.86), .11, .14, c)
    for s in (-1, 1): capital(g, 0, s*HY, 4.0, c=OUTW)
    for y in (-3.3, -1.2, 1.2, 3.3):                             # 빛바랜 머리초: 옛 사진에 보이는 들보 단청의 흔적
        for sx in (-1, 1): g.pic('beam2', [(sx*.174, y+sx*.75, 4.10), (sx*.174, y-sx*.75, 4.10), (sx*.174, y-sx*.75, 4.44), (sx*.174, y+sx*.75, 4.44)], (.30, .27, .20), (.0, .32))
    return g
frame_(); g = Geo('Column'); column_(g, 0, 0); g = Geo('ColumnIn'); column_(g, 0, 0, 4.1, .20, c=INW)
def rz(y): return top(y)-.30                                      # 서까래 중심선
def eave_bay():
    g = Geo('RafterBay'); n = 11; s = BAY/n
    for q in (-1, 1):
        ye, zm = q*(RF.Y-.32), rz(MY)-.02
        for i in range(n): x = -BAY/2+(i+.5)*s; pole(g, (x, ye, rz(ye)-.02), (x, q*MY*.93, zm+.03), .068, 7, OUTW*1.05); pole(g, (x, q*MY*1.05, zm+.08), (x, 0, rz(0)-.03), .06, 6, INW, cap=(False, False))
        for (a, za), (b, zb), c in (((RF.Y-.05, rz(RF.Y-.05)+.08), (MY, zm+.09), OUTW*.82), ((MY, zm+.12), (0, rz(0)+.06), INW*.7)): g.add('Wood', [(-BAY/2, q*a, za), (BAY/2, q*a, za), (BAY/2, q*b, zb), (-BAY/2, q*b, zb)], [[0, 1, 2, 3][::-q]], [[(0, 0), (2, 0), (2, 4), (0, 4)][::-q]], c)
        wood(g, -BAY/2, BAY/2, *sorted((q*(RF.Y-.10), q*(RF.Y-.02))), rz(RF.Y-.05)+.07, rz(RF.Y-.05)+.17, OUTW*.9, 'ew')
    for y, z, r in ((-HY, PZ, .15), (HY, PZ, .15), (-MY, MZ, .14), (MY, MZ, .14), (0, TZ, .14)): pole(g, (-BAY/2, y, z), (BAY/2, y, z), r, 10, INW*.95, cap=(False, False))
    return g
eave_bay()
LAP = .36; WC = A((.235, .245, .262))                               # 기와 색(그림과 곱한다)
def rowpts(S, side, q, e, lo=0.):
    n = max(1, int(round((e-lo)/LAP))); d = lo+(e-lo)*np.arange(n+1)/n; return A([S.at(side, q, t) for t in d])
def tilerow(g, P, sd, od, tone=1., lime=True, r=.086):
    """수키와 한 줄: 한 장마다 아래 끝이 턱지게 겹친다. 아래 끝은 회로 막는다"""
    arc = [(cos(a)*r, sin(a)*r*1.12) for a in (0, pi/4, pi/2, 3*pi/4, pi)]; R = []; Z = A([0, 0, 1.]); V = []; t = 0
    for a, b in zip(P, P[1:]):
        R += [[a+sd*u*1.06+Z*(v*1.06+.016) for u, v in arc], [b+sd*u*.93+Z*(v*.93) for u, v in arc]]
    g.loft('Tile', R, closed=False, uv=(1, .68), c=WC*tone*2.4)
    if lime: f = P[0]+od*.012; g.add('Lime', [f+sd*u*.98+Z*(v*.98+.012) for u, v in arc]+[f-Z*.045+sd*.05, f-Z*.045-sd*.05][::-1], [[0, 1, 2, 3, 4, 5, 6]], None, (.80, .79, .76))
def pan(g, A_, B_, od, tone=1., edge=True):
    """암키와 골: 두 수키와 사이의 오목한 바닥. 겹친 끝마다 턱이 진다"""
    k = max(len(A_), len(B_)); f = lambda w: A([[np.interp(i, np.linspace(0, 1, len(w)), w[:, j]) for j in range(3)] for i in np.linspace(0, 1, k)]); a, b = f(A_), f(B_); Z = A([0, 0, 1.]); R = []
    for i in range(k-1):
        for q, h in ((i, .012), (i+1, -.004)): m = (a[q]+b[q])/2; R.append([a[q]+Z*h, m+Z*(h-.045), b[q]+Z*h])
    g.loft('Tile', R, closed=False, uv=(1, .68), c=WC*tone*1.75)
    if edge: a, b = a[0], b[0]; m = (a+b)/2; g.add('Tile', [a+od*.02, m+od*.02-Z*.035, b+od*.02, b+od*.03-Z*.06, m+od*.03-Z*.105, a+od*.03-Z*.06], [[0, 5, 4, 1], [1, 4, 3, 2]], [[(.2, .3), (.2, .5), (.5, .5), (.5, .3)]]*2, WC*2.0)
SP = .30; X_, NY = A([1., 0, 0]), A([0, -1., 0]); NC = int((RF.X-RF.Y-.3)/SP); g = Geo('TileRow'); P = rowpts(RF, 'f', 0, RF.Y); tilerow(g, P, X_, NY); pan(g, P, P+X_*SP, NY)
def roof_end():
    """모서리 두 곳과 옆 비탈 (오른쪽 끝). 반 바퀴 돌려 왼쪽에도 쓴다"""
    g = Geo('RoofEnd'); S = RF; q0 = (NC+1)*SP; n = int((S.X-.14-q0)/SP); Y_ = A([0, 1., 0])
    for s, f in ((1, A([1, 1, 1.])), (-1, A([1, -1, 1.]))):
        prev = rowpts(S, 'f', q0-SP, S.Y)
        for i in range(n+1):
            q = q0+i*SP; P = rowpts(S, 'f', q, min(S.Y, max(.3, S.X-q))); t = .9+.2*RW.random(); tilerow(g, P*f, X_, NY*f, t); (i or s < 0) and pan(g, prev*f, P*f, NY*f, t); prev = P
    m = int((S.Y-.14)/SP); prev = None
    for i in range(-m, m+1): q = i*SP; P = rowpts(S, 'r', q, max(.3, S.Y-abs(q))); t = .9+.2*RW.random(); tilerow(g, P, Y_, X_, t); prev is not None and pan(g, prev, P, X_, t); prev = P
    for s in (-1, 1): D_ = np.linspace(-.10, S.Y, 11); ridge(g, [S.at('f', S.X-d, max(d, 0))*A([1, -s, 1])+A([0, 0, .03]) for d in D_], .26, .30, True)          # 내림마루
    up = A([0, 0, ZE]); at = lambda sd, q, d, dz: S.at(sd, q, d, dz)+up; zm = rz(MY)-.02; cy, cx = MY, HX-(HY-MY)                                                                    # 서까래: 모서리는 부챗살
    for sd in (-1, 1):
        lst = []; xs = np.arange(HX-2*BAY+.183, S.X-.30, BAY/11)
        for x in xs: a = at('f', x, .30, -.32)*A([1, sd, 1]); ix = x if x < cx else cx+(x-cx)*.16; i_ = A([ix, -sd*cy*.95, zm+.02]); pole(g, a, i_, .068, 7, OUTW*1.05); lst.append((at('f', x, .04, -.16)*A([1, sd, 1]), a+A([0, 0, .08]), i_+A([0, 0, .08])))
        T_ = A(lst); K = 3; g.add('Wood', T_.reshape(-1, 3), [[i*K+j, (i+1)*K+j, (i+1)*K+j+1, i*K+j+1][::sd] for i in range(len(lst)-1) for j in range(K-1)], [[(i*.2, j*2.), (i*.2+.2, j*2.), (i*.2+.2, j*2.+2), (i*.2, j*2.+2)][::sd] for i in range(len(lst)-1) for j in range(K-1)], OUTW*.80)
    lst = []
    for y in np.arange(-S.Y+.32, S.Y-.30, .366): a = at('r', y, .30, -.32); iy = y if abs(y) < cy else np.sign(y)*(cy+(abs(y)-cy)*.16); i_ = A([cx+.1, iy, zm+.02]); pole(g, a, i_, .068, 7, OUTW*1.05); lst.append((at('r', y, .04, -.16), a+A([0, 0, .08]), i_+A([0, 0, .08])))
    T_ = A(lst); K = 3; g.add('Wood', T_.reshape(-1, 3), [[i*K+j, (i+1)*K+j, (i+1)*K+j+1, i*K+j+1] for i in range(len(lst)-1) for j in range(K-1)], [[(i*.2, j*2.), (i*.2+.2, j*2.), (i*.2+.2, j*2.+2), (i*.2, j*2.+2)] for i in range(len(lst)-1) for j in range(K-1)], OUTW*.80)
    for s in (-1, 1): a = at('f', S.X-.12, .12, -.30)*A([1, -s, 1]); beam(g, a, (cx-.1, s*cy*.95, zm+.02), .22, .28, OUTW)                    # 추녀
    zi = zm+.14; [g.add('Wood', [(HX-2*BAY, s*MY, zi), (cx, s*MY, zi), (cx-MY, 0, rz(0)+.04), (HX-2*BAY, 0, rz(0)+.04)], [[0, 1, 2, 3][::s]], [[(0, 0), (2, 0), (2, 3), (0, 3)][::s]], INW*.7) for s in (-1, 1)]; g.add('Wood', [(cx, -MY, zi), (cx, MY, zi), (cx-MY, 0, rz(0)+.04)], [[0, 1, 2]], [[(0, 0), (2, 0), (1, 3)]], INW*.7)
    for y, z, r in ((-HY, PZ, .15), (HY, PZ, .15)): pole(g, (HX-2*BAY, y, z), (HX+.3, y, z), r, 10, INW*.95)
    for y, z, r, x in ((-MY, MZ, .14, cx+.3), (MY, MZ, .14, cx+.3), (0, TZ, .14, cx-MY)): pole(g, (HX-2*BAY, y, z), (x, y, z), r, 10, INW*.95)
    pole(g, (HX, -HY-.3, PZ), (HX, HY+.3, PZ), .15, 10, INW*.95); pole(g, (cx, -MY-.3, MZ), (cx, MY+.3, MZ), .14, 10, INW*.95); wood(g, HX-HY, HX+.05, -.15, .15, 4.10, 4.42, INW)
    return g
roof_end(); g = Geo('RidgeLong'); xr = RF.X-RF.Y; ridge(g, [(x, 0, ZE+RF.H+.02+.16*(abs(x)/xr)**3) for x in np.linspace(-xr-.05, xr+.05, 41)], .34, .48, True, True)
# ── 기단: 흙다짐 바닥과 장대석
g = Geo('Podium'); bx, by = HX+1.78, HY+1.78
for a, b, th, q in ((-bx, bx, 0, by), (-bx, bx, pi, by), (-by, by, pi/2, bx), (-by, by, -pi/2, bx)):
    with g.at(0, 0, 0, th):
        x = a
        while x < b-.01: l = min(b-x, RW.uniform(1.1, 2.4)); l = b-x if b-x-l < .5 else l; g.cbox('Stone', x+.006, x+l-.006, -q-.02*RW.random(), -q+.34, -.62, .0-.02*RW.random(), .025, A((.52, .48, .41))*(.82+.3*RW.random())); x += l
g.box('Ground', -bx+.3, bx-.3, -by+.3, by-.3, -.3, -.012, (.56, .47, .34), 'bsenw')
# ── 판가와 경판
LV = (.55, 1.24, 1.93, 2.64, 3.31); BH, BT = .238, .043
def blocks(name, L, seed, both=False, depth=.66):
    """꽂아 둔 경판 한 줄. 마구리가 앞(-y)을 보고 세로로 선다"""
    g = Geo(name); r = np.random.default_rng(seed); n = int(L/(BT+.0022)); x = -L/2+(L-n*(BT+.0022))/2
    for i in range(n):
        if r.random() < .015: x += BT+.0022; continue
        w, h, y, t = BT*r.uniform(.86, 1.0), BH*r.uniform(.985, 1.008), r.normal()*.008, r.normal()*.012; k = r.uniform(.55, 1.25); c = A((.185, .135, .100))*k*(1+.10*r.normal(size=3)*A([1, .3, .6])); V = [(x+e*w+t*f*h, y+q*depth, f*h) for q in (0, 1) for f in (0, 1) for e in (0, 1)]; o = r.random()*5
        F = [[0, 1, 3, 2], [2, 3, 7, 6]]+([[5, 4, 6, 7]] if both else []); U = [[(o+u, .2*e+o) for u, e in ((0, 0), (0, 1), (.14, 1), (.14, 0))]]*len(F); g.add('Block', V, F, U, c)
        for q, s in (((0, -1), (1, 1)) if both else ((0, -1),)):    # 마구리 홈과 쪽지
            Y = y+q*depth+s*.0025
            if r.random() < .55: a = h*r.uniform(.52, .60); b = a+h*.30; X0, X1 = x+w*.2, x+w*.8; g.add('Wall', [(X0+t*a, Y, a), (X1+t*a, Y, a), (X1+t*b, Y, b), (X0+t*b, Y, b)], [[0, 1, 2, 3][::-s]], None, A((.62, .55, .42))*r.uniform(.45, 1.0))
        x += BT+.0022
    return g
VAR = 4
for i in range(VAR): blocks(f'RowC{i}', 1.86, 300+i); blocks(f'RowT{i}', 1.52, 310+i, True, .67)
def rack_c():                                                    # 가운데 판가 한 칸(기둥 한 줄 포함)
    g = Geo('RackC'); c = INW*1.15
    for s in (-1, 1):
        wood(g, -.10, .10, *sorted((s*.85, s*1.05)), .0, 3.98, c); wood(g, -.07, .07, *sorted((s*.23, s*.35)), .06, 3.94, c); g.box('Stone', -.2, .2, *sorted((s*.74, s*1.16)), -.05, .03, (.42, .38, .32))
        wood(g, BAY/2-.035, BAY/2+.035, *sorted((s*.93, s*1.0)), .47, 3.94, c); wood(g, BAY/2-.06, BAY/2+.06, *sorted((s*.84, s*.99)), .0, .50, c, 'b')
        for z in LV+(3.98,): wood(g, .10, BAY-.10, *sorted((s*.84, s*.985)), z-.06, z+.05, c, 'ew'); wood(g, .07, BAY-.07, *sorted((s*.24, s*.34)), z-.05, z+.04, c*.8, 'ew')
        for x in (0, BAY/2): wood(g, x-.055, x+.055, *sorted((s*.95, s*1.70)), 2.46, 2.60, c)
        for y in (1.10, 1.41): wood(g, -.05, BAY-.05, *sorted((s*y, s*(y+.27))), 2.60, 2.645, c*1.05)                                        # 딛고 오르는 널
    for z in LV+(3.98,): wood(g, -.06, .06, -.9, .9, z-.12, z-.05, c); wood(g, BAY/2-.05, BAY/2+.05, -.9, .9, z-.12, z-.05, c)
rack_c()
def rack_end():                                                  # 판가 줄의 끝기둥
    g = Geo('RackEnd'); c = INW*1.15
    for s in (-1, 1): wood(g, -.10, .10, *sorted((s*.85, s*1.05)), .0, 3.98, c); wood(g, -.07, .07, *sorted((s*.23, s*.35)), .06, 3.94, c)
    for z in LV+(3.98,): wood(g, -.06, .06, -.9, .9, z-.12, z-.05, c)
rack_end()
def rack_t():                                                    # 살창 사이에 벽과 직각으로 놓은 판가. 벽이 -y
    g = Geo('RackT'); c = INW*1.15
    for y in (.24, 1.97):
        for x in (-.31, .31): wood(g, x-.06, x+.06, y-.075, y+.075, 0, 3.98, c)
        for z in LV+(3.98,): wood(g, -.36, .36, y-.045, y+.045, z-.11, z-.04, c)
        g.box('Stone', -.42, .42, y-.15, y+.15, -.05, .025, (.42, .38, .32))
    for z in LV+(3.98,):
        for x in (-.31, .31): wood(g, x-.055, x+.055, .30, 1.90, z-.05, z+.05, c, 'ns')
    for y in (.24, 1.97): wood(g, -.55, .55, y-.05, y+.05, 2.49, 2.60, c)
    for x in (-.52, .37): wood(g, x, x+.16, .10, 2.10, 2.60, 2.64, c)
rack_t()
def partition():                                                 # 가운데 칸과 판가 사이 칸막이: 아래는 널, 위는 살
    g = Geo('Partition'); c = INW
    for y0, y1 in ((-HY+.12, -2.15), (-1.15, 1.15), (2.15, HY-.12)):
        n = int(round((y1-y0)/.24)); [wood(g, -.025, .025, y0+(y1-y0)*i/n+.002, y0+(y1-y0)*(i+1)/n-.002, .06, 2.0, c) for i in range(n)]; wood(g, -.05, .05, y0, y1, 2.0, 2.14, c); n = int((y1-y0)/.115)
        for i in range(n): y = y0+(i+.5)*(y1-y0)/n; wood(g, -.02, .02, y-.022, y+.022, 2.14, 3.86, c)
    for y in (-2.15, -1.15, 1.15, 2.15): wood(g, -.07, .07, y-.06, y+.06, 0, 3.92, c)
    wood(g, -.06, .06, -HY+.1, HY-.1, 3.86, 4.06, c); [wood(g, -.06, .06, *sorted((s*1.15, s*2.15)), 2.16, 2.34, c) for s in (-1, 1)]
partition()
def altar():                                                     # 법보전 가운데 칸의 불단. 불상은 간단한 모양이다
    g = Geo('Altar'); c = (.34, .07, .045); g.box('Paint', -1.35, 1.35, -.55, .75, 0, 1.05, c); g.box('Paint', -1.45, 1.45, -.65, .80, 1.05, 1.15, (.44, .12, .06)); [g.box('Paint', x-.36, x+.36, -.57, -.545, .22, .84, (.05, .12, .10)) for x in (-.9, 0, .9)]; G_ = (.78, .50, .14)
    g.box('Paint', -1.5, 1.5, .74, .80, 1.15, 3.7, (.16, .05, .035))
    for x, k in ((0, 1.0), (-.92, .72), (.92, .72)):
        with g.at(x, .25, 1.15, 0, k): g.lathe('Paint', [(.44, 0), (.50, .08), (.42, .16), (.36, .20)], 18, (.36, .16, .06)); g.lathe('Gold', [(.40, .2), (.45, .28), (.36, .40), (.22, .52), (.24, .74), (.27, .86), (.16, .96), (.085, 1.0), (.09, 1.05), (.145, 1.13), (.15, 1.22), (.12, 1.31), (.07, 1.37), (.05, 1.43), (0, 1.45)], 20, G_, f=lambda a, r, z: 1+.18*abs(cos(a))*(z < .9)-.06*(z < .9)); [g.rod('Gold', (s*.26, 0, .80), (s*.33, -.10, .48), .07, 8, G_) for s in (-1, 1)]; g.rod('Gold', (-.30, -.12, .46), (.30, -.12, .46), .06, 8, G_)
mat('Gold', None, .32, .85); altar()
def rackset(M, seed):                                            # 한 판전의 판가 전체. 가운데 칸은 비운다
    r = np.random.default_rng(seed); L = lambda n, *a, **k: put(n, *a, M=M, **k)
    for b in list(range(-7, 0))+list(range(1, 8)):
        x0 = (b-.5)*BAY
        L('RackC', x0); b in (-1, 7) and L('RackEnd', x0+BAY-(.12 if b < 0 else .3))
        for s in (0, pi):
            for z in LV:
                for h in (0, 1): [L(f'RowC{r.integers(VAR)}', x0+(.10+BAY/2-.035)/2+(0 if e == 0 else (BAY/2+.035+BAY-.10)/2-(.10+BAY/2-.035)/2), -.985 if s == 0 else .985, z+.052+h*.243, s) for e in (0, 1)]
    for b in range(1, 15):
        x = (b-7.5)*BAY
        if abs(x) < BAY*.6: continue
        for s in (-1, 1):
            th = 0 if s < 0 else pi; L('RackT', x, s*HY, 0, th)
            for z in LV:
                for h in (0, 1): L(f'RowT{r.integers(VAR)}', x-.335, s*(HY-1.105), z+.052+h*.243, -pi/2)
def big_hall(y, kind):
    M = T(0, y, ZF); L = lambda n, *a, **k: put(n, *a, M=M, **k); front, back = ('BaySF', 'BaySR') if kind == 'S' else ('BayBF', 'BayBR')
    for i in range(16):
        x = (i-7.5)*BAY; [L('Column', x, s*HY, 0, .4*i) for s in (-1, 1)]; L('ColumnIn', x, 0, 0, i*.7)
        if 0 < i < 15: L('Frame', x)
    for b in range(-7, 8):
        x = b*BAY; f = front if b else ('SudaraGate' if kind == 'S' else 'BeopGate')
        if kind == 'B' and abs(b) == 1: f = 'BayBD0' if b < 0 else 'BayBD1'
        L(f, x, -HY); L(back if b else ('SudaraBack' if kind == 'S' else 'BeopBack'), x, HY, 0, pi)
        if abs(b) <= 5: L('RafterBay', x)
    for s in (-1, 1): [L('BayEnd', s*HX, q*HY/2, 0, s*pi/2) for q in (-1, 1)]; L('RoofEnd', 0, 0, 0, 0 if s > 0 else pi); L('Partition', s*(BAY/2-.02))
    for i in range(-NC, NC+1):
        L('TileRow', i*SP, 0, ZE); L('TileRow', -i*SP, 0, ZE, pi)
    L('RidgeLong'); L('Podium'); rackset(M, 5 if kind == 'S' else 6); kind == 'B' and L('Altar', 0, 1.1)
for k in ('Tile', 'Lime'): q = GEO['RoofEnd'].p[k]; q['v'] = [v+A([0, 0, ZE]) for v in q['v']]                 # 처마 끝이 0인 지붕 좌표에서 처마 높이만큼 올린다
YH = 12.35; big_hall(-YH, 'S'); big_hall(YH, 'B')
