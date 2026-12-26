"""대웅전과 극락전의 그림: 후불탱(부처의 모임), 사천왕 벽화, 단청 모음판. 실제 그림의 짜임(인물 수, 자리, 주된 빛깔)만 따르고 새로 그린다."""
import numpy as np
from math import pi, cos, sin, hypot
from PIL import Image, ImageDraw, ImageFilter
INK = (74, 42, 32); RED, GRN, WHT, OCH, BLU, SKN, GLD, PNK = (158, 52, 42), (62, 112, 88), (222, 210, 186), (188, 144, 84), (84, 104, 146), (226, 200, 164), (202, 158, 78), (190, 116, 98)
def curve(P, n=8, closed=True):
    """점들을 지나는 부드러운 선"""
    P = np.asarray(P, float); m = len(P); out = []
    for i in range(m if closed else m-1):
        a, b, c, d = (P[(i+k) % m] for k in (-1, 0, 1, 2)) if closed else (P[max(i-1, 0)], P[i], P[i+1], P[min(i+2, m-1)])
        for t in np.arange(n)/n: out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    if not closed: out.append(P[-1])
    return [tuple(p) for p in out]
class Pen:
    """(0,0)이 발, 위로 +1 이 키인 자리에 그린다. flip: 좌우 뒤집기"""
    def __init__(s, D, x, y, h, flip=False, w=None): s.D, s.x, s.y, s.h, s.f, s.w = D, x, y, h, -1 if flip else 1, w or max(2, round(h*.0030))
    def T(s, P): return [(s.x+s.f*a*s.h, s.y-b*s.h) for a, b in P]
    def fill(s, P, c, line=INK, w=None, smooth=True):
        Q = s.T(curve(P) if smooth else P); s.D.polygon(Q, fill=c)
        if line: s.D.line(Q+Q[:2], fill=line, width=w or s.w, joint='curve')
    def both(s, P, c, line=INK): [s.fill([(k*a, b) for a, b in P], c, line) for k in (-1, 1)]
    def line(s, P, c=INK, w=None, closed=False): s.D.line(s.T(curve(P, closed=closed)), fill=c, width=w or s.w, joint='curve')
    def ring(s, a, b, r, c, line=INK, ry=None, w=None): (x, y), = s.T([(a, b)]); rx, ry = r*s.h, (ry or r)*s.h; s.D.ellipse([x-rx, y-ry, x+rx, y+ry], fill=c, outline=line, width=w or s.w)
def ribbon(p, P, w, c, back=None):
    """너울거리는 천의 띠: 테두리와 안쪽 줄"""
    Q = np.array(curve(P, 10, False)); d = np.gradient(Q, axis=0); n = np.stack([-d[:, 1], d[:, 0]], 1)/np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6)[:, None]; k = w*(.75+.45*np.sin(np.linspace(0, 9, len(Q))))[:, None]; L = np.concatenate([Q+n*k, (Q-n*k)[::-1]]); p.fill(L, c, smooth=False); p.D.line(p.T(Q+n*k*.35), fill=tuple(int(v*.72) for v in c), width=max(1, p.w-1))
def face(p, cx, cy, r, kind='bodhi', skin=SKN, look=0., hair=(34, 38, 46)):
    """r: 얼굴 반폭. kind: bodhi, buddha, young, old, king"""
    W = lambda P: [(cx+a*r, cy+b*r) for a, b in P]; old, king = kind in ('old', 'arhat'), kind == 'king'
    if kind == 'buddha': p.fill(W([(-1.08, .1), (-1.0, .9), (-.5, 1.35), (-.42, 1.85), (0, 2.05), (.42, 1.85), (.5, 1.35), (1.0, .9), (1.08, .1), (0, -.3)]), (40, 52, 84)); p.ring(cx, cy+1.45*r, r*.14, (200, 70, 50))
    elif kind == 'bodhi': p.fill(W([(-1.12, -.2), (-1.1, .8), (-.5, 1.5), (0, 1.75), (.5, 1.5), (1.1, .8), (1.12, -.2), (0, -.4)]), hair)
    elif king: p.fill(W([(-1.25, -.9), (-1.3, .5), (0, 1.3), (1.3, .5), (1.25, -.9), (.5, -1.75), (-.5, -1.75)]), (96, 52, 38))
    for k in (-1, 1): p.fill(W([(k*.92, .15), (k*1.18, .20), (k*1.14, -.55), (k*1.02, -.95), (k*.9, -.5)]), skin)
    p.fill(W([(-.95, .35), (-.92, -.35), (-.62, -.98), (0, -1.28), (.62, -.98), (.92, -.35), (.95, .35), (.72, 1.0), (0, 1.22), (-.72, 1.0)]), skin); lw = max(1, p.w-1)
    if kind in ('young', 'old', 'arhat'): p.fill(W([(-.93, .45), (-.70, 1.02), (0, 1.24), (.70, 1.02), (.93, .45), (.5, .62), (0, .58), (-.5, .62)]), tuple(int(v*k) for v, k in zip(skin, (.78, .84, .88))), None)
    e = look*.12
    for k in (-1, 1):
        x = k*.42+e
        if king: p.ring(cx+x*r, cy+.12*r, .20*r, (240, 234, 220), INK, .15*r); p.ring(cx+(x+e)*r, cy+.12*r, .075*r, (24, 18, 18)); p.line(W([(x-.34*k*-1, .62), (x, .42), (x-.34*k, .26)]), INK, p.w*2)
        else: p.line(W([(x-.27, .03), (x, .10), (x+.27, .03)]), INK, p.w); p.line(W([(x-.22, .02), (x, -.03), (x+.22, .02)]), (110, 74, 58), lw); p.ring(cx+(x+e*.4)*r, cy+.035*r, .055*r, (30, 22, 22), None); p.line(W([(x-.30*k, .30), (x, .44), (x+.34*k, .30)]), (60, 84, 70) if kind in ('buddha', 'bodhi') else INK, lw)
    p.line(W([(e+.06, .26), (e+.10, -.22), (e+.17, -.36), (e, -.42), (e-.15, -.36)]), (128, 78, 58), lw); p.fill(W([(e-.24, -.70), (e, -.64), (e+.24, -.70), (e, -.83)]), (188, 48, 40), None); p.line(W([(e-.26, -.70), (e, -.73), (e+.26, -.70)]), INK, lw)
    if old: [p.line(W([(k*.72, -.28), (k*.52, -.55), (k*.55, -.85)]), (120, 76, 58), lw) for k in (-1, 1)]; [p.line(W([(-.4, y), (0, y+.05), (.4, y)]), (120, 76, 58), lw) for y in (.62, .78)]
    if kind == 'arhat': p.line(W([(-.25, -.92), (-.1, -1.45), (.05, -1.7)]), (190, 186, 176), p.w); p.line(W([(.2, -.92), (.12, -1.45), (.1, -1.65)]), (190, 186, 176), p.w)
    if king: p.fill(W([(-.75, -.45), (-.3, -.55), (0, -.50), (.3, -.55), (.75, -.45), (.55, -1.1), (.25, -1.5), (0, -1.75), (-.25, -1.5), (-.55, -1.1)]), (60, 38, 34)); p.fill(W([(-.26, -.70), (0, -.62), (.26, -.70), (0, -.88)]), (196, 56, 44)); [p.line(W([(x, -.95), (x*1.1, -1.45)]), (120, 84, 70), lw) for x in (-.35, -.18, 0, .18, .35)]
def crown(p, cx, cy, r, c=RED):
    W = lambda P: [(cx+a*r, cy+b*r) for a, b in P]
    for x, h in ((-.95, .55), (.95, .55), (-.5, .95), (.5, .95), (0, 1.25)): p.fill(W([(x-.34, .80), (x-.40, 1.05+h*.4), (x-.10, 1.0+h*.8), (x, 1.05+h), (x+.10, 1.0+h*.8), (x+.40, 1.05+h*.4), (x+.34, .80)]), c); p.ring(cx+x*r, cy+(1.0+h*.35)*r, .13*r, GLD)
    p.fill(W([(-1.15, .62), (0, .92), (1.15, .62), (1.1, .90), (0, 1.18), (-1.1, .90)]), GLD)
    for k in (-1, 1): p.fill(W([(k*1.1, .75), (k*1.55, .85), (k*1.75, 1.25), (k*1.45, 1.1), (k*1.35, .45), (k*1.6, -.2), (k*1.35, -.75), (k*1.2, -.1), (k*1.12, .4)]), c)
def hands(p, P, skin=SKN):
    for (x, y), a in P:
        R = lambda u, v: (x+u*cos(a)-v*sin(a), y+u*sin(a)+v*cos(a)); p.fill([R(-.012, -.016), R(-.016, .012), R(-.012, .042), R(0, .050), R(.010, .042), R(.014, .014), R(.024, .022), R(.020, .004), R(.012, -.016)], skin); [p.line([R(u, .014), R(u, .040)], (150, 104, 80), max(1, p.w-1)) for u in (-.006, .002)]
def standing(p, seed, pal, halo=GRN, kind='bodhi', pose=0, look=0.):
    """선 보살이나 제자. pal: (치마, 겉옷, 천의, 안감)"""
    r = np.random.default_rng(seed); sk, ov, sc, li = pal; w = r.uniform(-.012, .012)
    if halo: p.ring(0, .855, .135, halo, INK, .135); p.ring(0, .855, .122, None, (208, 190, 140), .122, 1)
    p.fill([(-.13, .30), (-.155, .06), (-.17, .015), (-.08, .03), (0, .012), (.08, .03), (.17, .015), (.155, .06), (.13, .30), (.10, .52), (-.10, .52)], li); p.both([(.01, .008), (.06, .016), (.085, .0), (.05, -.012), (.005, -.006)], SKN)
    p.fill([(-.12, .34), (-.135, .12), (-.10, .085), (-.05, .115), (0, .075), (.05, .115), (.10, .085), (.135, .12), (.12, .34), (.09, .54), (-.09, .54)], sk); [p.line([(x*.55, .50), (x*.9+w, .3), (x, .10)], tuple(int(v*.66) for v in sk)) for x in (-.09, -.055, .055, .09)]
    if kind == 'bodhi':
        p.fill([(-.026, .50), (-.034, .20), (0, .13), (.034, .20), (.026, .50)], WHT); [p.ring(0, y, .010, (RED, GRN, GLD)[i % 3], INK) for i, y in enumerate((.44, .38, .32, .26, .20))]; [p.fill([(k*.030, .46), (k*.072, .40), (k*.080, .33), (k*.050, .27), (k*.032, .33)], ov) for k in (-1, 1)]
    p.fill([(-.055, .74), (-.125, .70), (-.115, .58), (-.085, .47), (0, .45), (.085, .47), (.115, .58), (.125, .70), (.055, .74)], WHT if kind == 'bodhi' else ov); p.fill([(-.045, .74), (-.052, .64), (0, .60), (.052, .64), (.045, .74), (0, .76)], SKN)
    kind == 'bodhi' and (p.fill([(-.09, .50), (0, .53), (.09, .50), (.088, .462), (0, .485), (-.088, .462)], ov), [p.ring(x, .665-.045*cos(x*22), .0085, GLD) for x in np.linspace(-.060, .060, 7)], p.ring(0, .612, .013, RED))
    sl = [(.075, .725), (.145, .69), (.185, .58), (.195, .46), (.215, .32), (.180, .285), (.150, .36), (.120, .46), (.105, .56)]; p.both(sl, ov); [p.line([(k*.12, .66), (k*.155, .52), (k*.175, .34)], tuple(int(v*.66) for v in ov)) for k in (-1, 1)]; p.both([(.150, .36), (.120, .46), (.100, .53), (.135, .55), (.17, .44), (.18, .37)], li)
    if pose == 0: p.both([(.115, .60), (.060, .585), (.015, .600), (.015, .635), (.065, .635), (.12, .655)], ov); hands(p, [((-.012, .635), -.15), ((.012, .635), .15)])
    elif pose == 1: p.fill([(-.13, .62), (-.05, .52), (-.02, .55), (-.10, .67)], ov); p.fill([(.13, .60), (.095, .55), (.07, .66), (.10, .69)], ov); hands(p, [((-.015, .545), -1.2), ((.085, .69), -.1)]); p.line([(.085, .66), (.10, .80), (.07, .90)], (70, 104, 70), p.w+1); p.fill([(.07, .88), (.035, .93), (.055, .945), (.07, .975), (.085, .945), (.105, .93)], PNK)
    else: p.both([(.13, .60), (.060, .50), (.02, .505), (.03, .545), (.10, .66)], ov); hands(p, [((-.02, .53), -1.3), ((.02, .515), 1.3)]); p.line([(-.05, .53), (.0, .555), (.10, .60)], GLD, p.w*2)
    if kind == 'bodhi':
        a = r.uniform(-.02, .02); [ribbon(p, [(k*.10, .72), (k*.175, .64), (k*.150, .50), (k*.05, .34+a*k), (k*-.02, .30)], .013, sc) for k in (-1, 1)]; [ribbon(p, [(k*.165, .50), (k*.215, .38), (k*.185, .24), (k*.225, .12), (k*.19, .03), (k*.24, -.02)], .014, sc) for k in (-1, 1)]; p.both([(.055, .75), (.075, .69), (.085, .60), (.065, .62), (.05, .70)], (44, 44, 54))
    else: p.fill([(-.06, .745), (-.02, .60), (.10, .47), (.12, .56), (.05, .66), (.03, .75)], sc)
    face(p, 0, .848, .058, kind, SKN if kind != 'old' else (206, 164, 128), look); kind == 'bodhi' and crown(p, 0, .848, .058, RED if seed % 3 else GRN)
def seated(p, robe=RED, halo=GRN, table=True):
    """큰 광배 앞의 부처. 키 1: 대좌 밑에서 머리 끝까지"""
    p.ring(0, .60, .33, (110, 108, 88), INK, .36); [p.ring(0, .60, .33-k, None, c, .36-k, w) for k, c, w in ((.010, RED, 5), (.020, (214, 200, 160), 3), (.032, GRN, 6), (.044, BLU, 3))]
    for i in range(46):                                                                                # 신광 안의 꽃
        a = i*2.4; q = .27*(i/46)**.5; x, y = q*cos(a), .60+q*1.08*sin(a); [p.ring(x+.010*cos(b), y+.010*sin(b), .0075, (212, 176, 160) if i % 2 else (176, 84, 72), None) for b in np.arange(5)*2*pi/5]
    p.ring(0, .865, .150, halo, INK, .150); p.ring(0, .865, .138, None, (220, 196, 128), .138, 4); p.ring(0, .865, .158, None, RED, .158, 5)
    if table: p.fill([(-.24, .02), (.24, .02), (.22, .10), (.26, .16), (.21, .215), (-.21, .215), (-.26, .16), (-.22, .10)], RED, smooth=False); p.fill([(-.10, .02), (.10, .02), (.085, .20), (-.085, .20)], (112, 110, 84), smooth=False); [p.fill([(x-.022, .185), (x-.026, .225), (x, .255), (x+.026, .225), (x+.022, .185)], c) for x, c in zip(np.linspace(-.23, .23, 10), [PNK, WHT]*5)]
    p.fill([(-.29, .245), (-.30, .30), (-.24, .355), (-.10, .39), (.10, .39), (.24, .355), (.30, .30), (.29, .245), (.15, .215), (0, .235), (-.15, .215)], robe); [p.line([(k*.27, .30), (k*.15, .275), (k*.02, .30)], (104, 28, 24)) for k in (-1, 1)]; [p.line([(k*.22, .335), (k*.12, .305), (0, .335)], (104, 28, 24)) for k in (-1, 1)]; p.fill([(-.05, .225), (0, .27), (.05, .225), (.03, .195), (-.03, .195)], GRN)
    p.fill([(-.06, .74), (-.155, .70), (-.185, .60), (-.16, .46), (-.12, .36), (.12, .36), (.17, .46), (.19, .60), (.155, .70), (.06, .74)], SKN); p.fill([(-.115, .47), (0, .50), (.12, .47), (.115, .37), (-.115, .37)], GRN); p.fill([(-.125, .485), (0, .515), (.12, .485), (.12, .465), (0, .495), (-.12, .465)], RED)
    p.fill([(.05, .745), (.13, .725), (.195, .66), (.225, .52), (.20, .38), (.10, .36), (.02, .38), (.06, .50), (.065, .62)], robe); [p.line(q, (104, 28, 24)) for q in ([(.09, .72), (.10, .58), (.07, .40)], [(.13, .70), (.145, .55), (.11, .39)], [(.17, .66), (.185, .52), (.16, .39)])]; p.line([(.05, .745), (.065, .62), (.055, .50), (.02, .385)], GLD, p.w*2)
    p.fill([(-.155, .70), (-.195, .60), (-.225, .46), (-.215, .36), (-.185, .345), (-.165, .46), (-.13, .58)], SKN); hands(p, [((-.20, .335), pi)]); p.fill([(.19, .47), (.09, .415), (.02, .425), (.03, .455), (.16, .53)], robe); hands(p, [((.0, .44), 1.4)]); [p.line([(-.028, y), (0, y-.006), (.028, y)], (150, 104, 80)) for y in (.752, .740, .728)]
    face(p, 0, .845, .066, 'buddha')
def clouds(D, W, H, seed, cols=(GLD, (86, 112, 84), OCH), rows=30):
    r = np.random.default_rng(seed)
    for j in range(rows):
        y = H*(j+.5)/rows
        for i in range(12):
            x, w, c = r.uniform(-.05, 1.05)*W, r.uniform(.05, .11)*W, cols[r.integers(len(cols))]; c = tuple(int(v*r.uniform(.72, 1.0)) for v in c); h = w*.30; P = [(x-w, y)]+[(x-w+2*w*(k+.5)/5+r.normal()*w*.03, y-h*(.6+.5*sin((k+.5)/5*pi))) for k in range(5)]+[(x+w, y), (x, y+h*.25)]; D.polygon(curve(P, 5), fill=c); D.line(curve(P[:-1], 5, False), fill=tuple(int(v*.55) for v in c), width=2)
def age(im, seed, dirt=.22):
    """오래된 그림처럼 얼룩지고 바래게 한다"""
    im = im.convert('RGB'); a = np.asarray(im).astype(float); L = a.mean(2); ln = Image.fromarray(((L < 92)*255).astype('uint8')); k = max(2, im.width//150); a = a*(1-.42*np.asarray(ln.filter(ImageFilter.GaussianBlur(k))).astype(float)/255*(L > 92))[..., None]      # 바림: 선 가까이를 어둡게 물들인다
    r = np.random.default_rng(seed); h, w = a.shape[:2]; n = np.zeros((h, w))
    for k, g in ((6, .5), (20, .3), (90, .2)): n += g*np.asarray(Image.fromarray((r.random((k, k))*255).astype('uint8')).resize((w, h), Image.BICUBIC))/255
    gy = a.mean(2, keepdims=True); a = a*.88+gy*.12; a = a*(1-dirt+dirt*1.6*n[..., None])+(n[..., None]-.5)*14; f = r.random((h, w)); a[f > .997] *= .75; return Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
def assembly(W=1024, H=1140, amita=False):
    """후불탱: 가운데 부처, 좌우 보살 열, 제자, 위쪽 여덟 존자와 두 부처"""
    k = 2; w, h = W*k, H*k; im = Image.new('RGB', (w, h), (118, 108, 72)); D = ImageDraw.Draw(im); clouds(D, w, h, 5); X = lambda u: w*(.5+u); Y = lambda v: h*(1-v); F = lambda u, v, s, **o: Pen(D, X(u), Y(v), h*s, u > 0)
    pals = [(RED, GRN, BLU, WHT), (WHT, RED, GRN, PNK), (GRN, RED, (150, 60, 50), WHT), (RED, BLU, GRN, OCH), (OCH, GRN, RED, WHT)]; pals = [p[1:]+p[:1] if amita else p for p in pals]
    D.rectangle([X(-.17), Y(.24), X(.17), Y(.10)], fill=(150, 54, 48)); [D.line([X(-.17), Y(.10+.14*i/14), X(.17), Y(.10+.14*i/14)], fill=(190, 112, 90), width=2) for i in range(15)]; D.rectangle([X(-.32), Y(.10), X(.32), Y(0)], fill=(112, 84, 56))
    for u, v in ((-.13, .60), (.13, .60)): p = F(u, v, .36); p.ring(0, .855, .135, (92, 122, 100)); p.fill([(-.14, .5), (-.16, .70), (0, .76), (.16, .70), (.14, .5)], RED); face(p, 0, .848, .060, 'buddha')        # 다른 세계의 두 부처
    r = np.random.default_rng(3)
    for i, (u, v) in enumerate(((-.36, .53), (-.255, .55), (-.41, .47), (-.305, .48), (.36, .53), (.255, .55), (.41, .47), (.305, .48))): p = F(u, v, .40); p.fill([(-.15, .5), (-.15, .69), (0, .75), (.15, .69), (.15, .5)], (RED, GRN, BLU)[i % 3]); p.fill([(-.04, .74), (0, .62), (.04, .74)], SKN); face(p, 0, .848, .066, 'arhat' if i % 2 else 'young', [(214, 176, 140), (190, 138, 104), (224, 196, 166)][i % 3], r.uniform(-1, 1))
    n = 0
    for u, v, s in ((.42, .36, .46), (.19, .42, .44), (.33, .27, .46), (.225, .29, .45)):
        for sg in (-1, 1): standing(F(sg*u, v, s), 10+n, pals[n % 5], (74, 118, 90) if n % 4 < 2 else (92, 126, 100), look=sg, pose=0); n += 1
    seated(Pen(D, X(0), Y(.225), h*.645), GRN if 0 else RED)
    for sg in (-1, 1): standing(F(sg*.405, .095, .56), 31+sg, pals[(3+sg) % 5], (78, 122, 94), look=sg, pose=2)
    for sg in (-1, 1): standing(F(sg*.150, .045, .50), 41+sg, (RED, GRN if sg > 0 else (196, 188, 170), RED, WHT), None, 'old' if sg > 0 else 'young', 0, sg)
    for sg in (-1, 1): standing(F(sg*.270, .035, .57), 51+sg, pals[(1+sg) % 5], (84, 126, 100), look=sg, pose=1)
    B = int(w*.022); D.rectangle([0, 0, w, h], outline=(196, 180, 146), width=B); D.rectangle([B, B, w-B, h-B], outline=(146, 48, 40), width=8); D.rectangle([0, 0, w, int(h*.042)], fill=(126, 124, 96)); D.line([0, int(h*.042), w, int(h*.042)], fill=(146, 48, 40), width=8)
    for i in range(11): x, y = w*(.06+.088*i), h*.021; q = Pen(D, x, y, h, w=2); q.ring(0, 0, .0125, (150, 46, 38)); [q.ring(.0060*cos(a), .0060*sin(a), .0036, GLD, None) for a in np.arange(6)*pi/3]
    return age(im.resize((W, H), Image.LANCZOS), 7)
def warrior(p, seed, pal, item, skin):
    """갑옷 입은 사천왕"""
    a, b, c = pal; p.ring(0, .87, .165, (60, 122, 92), INK, .165); [ribbon(p, [(k*.10, .74), (k*.24, .82), (k*.33, .66), (k*.24, .52), (k*.34, .38), (k*.25, .22), (k*.33, .08)], .020, (170, 62, 46) if k > 0 else (120, 158, 132)) for k in (-1, 1)]
    p.both([(.02, .02), (.12, .035), (.17, .0), (.10, -.02), (.02, -.015)], (70, 54, 48)); p.both([(.02, .30), (.115, .30), (.125, .14), (.10, .02), (.035, .02), (.025, .15)], c); [p.fill([(k*.03, y), (k*.12, y+.01), (k*.115, y-.03), (k*.035, y-.04)], GLD) for k in (-1, 1) for y in (.13, .06)]
    p.fill([(-.20, .27), (-.10, .235), (0, .265), (.10, .235), (.20, .27), (.155, .48), (-.155, .48)], a); [p.line([(x*.8, .47), (x, .27)], (96, 32, 26)) for x in np.linspace(-.17, .17, 9)]
    for k in (-1, 1): p.fill([(k*.02, .49), (k*.17, .47), (k*.185, .30), (k*.10, .28), (k*.03, .32)], b, smooth=False); [p.line([(k*(.03+.02*i), .32+.026*j), (k*(.045+.02*i), .312+.026*j), (k*(.06+.02*i), .32+.026*j)], WHT, 1) for i in range(6) for j in range(6)]
    p.fill([(-.17, .74), (-.15, .60), (-.13, .48), (.13, .48), (.15, .60), (.17, .74), (0, .78)], WHT); p.fill([(-.14, .74), (0, .70), (.14, .74), (.135, .60), (.10, .53), (-.10, .53), (-.135, .60)], b); [p.line([(x, .69-.02*j), (x+.015, .682-.02*j), (x+.03, .69-.02*j)], WHT, 1) for j in range(7) for x in np.arange(-.12, .10, .03)]; [p.ring(0, .625, r_, c_) for r_, c_ in ((.052, GLD), (.036, a), (.016, WHT))]; p.fill([(-.15, .755), (0, .715), (.15, .755), (.145, .715), (0, .675), (-.145, .715)], GLD); p.fill([(-.15, .515), (0, .54), (.15, .515), (.145, .465), (0, .485), (-.145, .465)], GLD); p.ring(0, .500, .034, (150, 60, 44)); face(p, 0, .505, .016, 'king', (206, 160, 90))
    p.both([(.12, .75), (.21, .73), (.255, .62), (.225, .57), (.15, .62)], b); p.both([(.13, .77), (.20, .765), (.235, .70), (.17, .675), (.12, .70)], GLD)
    p.fill([(-.24, .62), (-.205, .47), (-.09, .53), (-.10, .58), (-.18, .56), (-.18, .64)], a); p.fill([(.24, .62), (.26, .48), (.20, .42), (.155, .47), (.19, .53), (.17, .62)], a)
    if item == 'sword': p.fill([(-.11, .50), (.18, 1.10), (.20, 1.13), (.205, 1.09), (-.08, .49)], (206, 212, 206), smooth=False); p.fill([(-.125, .545), (-.05, .50), (-.055, .48), (-.13, .52)], GLD)
    elif item == 'pagoda': [p.fill([(.10, y), (.23, y), (.205, y+.035), (.125, y+.035)], (RED, GLD)[i % 2], smooth=False) for i, y in enumerate((.50, .545, .59, .635))]; p.line([(.165, .67), (.165, .73)], GLD, p.w*2)
    elif item == 'lute': p.fill([(-.14, .40), (-.06, .43), (.10, .58), (.26, .74), (.245, .76), (.06, .62), (-.10, .53), (-.17, .47)], (166, 104, 60)); p.line([(-.12, .45), (.24, .74)], INK)
    else: ribbon(p, [(-.12, .50), (-.24, .60), (-.12, .72), (-.26, .84), (-.17, .96)], .022, (74, 128, 96)); p.fill([(-.20, .94), (-.10, .95), (-.08, 1.0), (-.14, 1.04), (-.22, 1.02)], (74, 128, 96)); p.ring(-.13, 1.0, .012, WHT); p.ring(-.127, 1.0, .005, INK); p.fill([(-.20, .955), (-.09, .965), (-.10, .945), (-.19, .935)], (190, 60, 46)); [p.fill([(x, 1.02), (x-.03, 1.09), (x+.012, 1.03)], GLD) for x in (-.17, -.145)]; [p.line([(-.09, .985), (-.03, 1.0+q), (-.02, .95+q)], WHT) for q in (0, .03)]; [p.fill([(-.21+.012*i, .93-.012*i), (-.26+.01*i, .955-.014*i), (-.215+.012*i, .90-.012*i)], (190, 60, 46)) for i in range(6)]
    hands(p, [((-.095, .525), .5), ((.17, .47), -.6)], skin); face(p, 0, .885, .072, 'king', skin); crown(p, 0, .885, .072, RED)
def kings(left, W=460, H=1040):
    """사천왕 벽화: 두 천왕과 금강 둘, 용왕이나 용녀"""
    k = 2; w, h = W*k, H*k; im = Image.new('RGB', (w, h), (206, 200, 178)); D = ImageDraw.Draw(im); clouds(D, w, h, 9+left, ((196, 190, 168), (150, 180, 156), (210, 200, 176), (182, 116, 92)), 24); q = lambda u, v, s: Pen(D, w*(.5+u), h*(1-v), h*s, u > 0)
    for i, (u, v, sk) in enumerate(((-.30, .50, (170, 112, 84)), (.02, .575, (196, 170, 144)))): p = q(u, v, .42); p.ring(0, .86, .16, (112, 160, 134)); p.fill([(-.19, .45), (-.21, .68), (0, .77), (.21, .68), (.19, .45)], sk); ribbon(p, [(-.2, .74), (-.05, .60), (.12, .66), (.22, .50)], .022, RED); face(p, 0, .86, .085, 'king', sk)
    p = q(.32, .565, .40); standing(p, 3+left, (WHT, RED if left else GRN, BLU, WHT), (150, 182, 160), 'bodhi', 0, -1)
    warrior(q(.17, .30, .60), 1, (RED, (120, 158, 132), (150, 70, 54)), 'lute' if left else 'pagoda', (214, 190, 160)); warrior(q(-.10, .03, .66), 2, ((166, 58, 44), GRN, (92, 110, 140)), 'dragon' if left else 'sword', (150, 92, 66) if left else (196, 176, 150))
    r = np.random.default_rng(left+2)
    for i in range(5): u = r.uniform(-.4, .4); ribbon(q(u, .03, .3), [(0, .0), (.2, .12), (-.05, .26), (.18, .42)], .02, (168, 66, 50) if i % 2 else (118, 160, 134))
    D.rectangle([0, 0, w, h], outline=(120, 48, 36), width=14); return age(im.resize((W, H), Image.LANCZOS), 11+left, .30)

# ══ 안쪽 단청과 불단 그림 모음판 (1024 x 1024)
def atlas():
    k = 2; im = Image.new('RGB', (1024*k, 1024*k), (30, 44, 38)); D = ImageDraw.Draw(im); REG = {}
    dk, tl, lt, rd, og, cr, gd, bk, bl = (22, 40, 34), (52, 104, 88), (132, 170, 146), (124, 44, 34), (176, 92, 54), (206, 194, 164), (206, 160, 74), (16, 16, 17), (46, 62, 108)
    def reg(n, x, y, w, h): REG[n] = ((x+1.5)/1024, 1-(y+h-1.5)/1024, (x+w-1.5)/1024, 1-(y+1.5)/1024); return x*k, y*k, w*k, h*k
    def flower(cx, cy, r, cols, m=8, a0=0.):
        for q, c in enumerate(cols):
            R = r*(1-q/len(cols)); [D.ellipse([cx+R*.62*cos(a)-R*.38, cy+R*.62*sin(a)-R*.38, cx+R*.62*cos(a)+R*.38, cy+R*.62*sin(a)+R*.38], fill=c) for a in a0+np.arange(m)*2*pi/m+q*pi/m]; D.ellipse([cx-R*.7, cy-R*.7, cx+R*.7, cy+R*.7], fill=c)
    def leaf(cx, cy, r, a, c, w=.32):
        u = np.array([cos(a), sin(a)]); v = np.array([-sin(a), cos(a)]); D.polygon(curve([tuple(np.array([cx, cy])+u*r*t+v*r*w*q) for t, q in ((.0, 0), (.35, 1), (.75, .55), (1, 0), (.75, -.55), (.35, -1))], 5), fill=c)
    def scroll(cx, cy, r, sg, c, w): t = np.linspace(0, 2.6*pi, 40); q = r*(1-t/(3.0*pi)); D.line([(cx+sg*q_*cos(t_), cy+q_*sin(t_)) for t_, q_ in zip(t, q)], fill=c, width=w, joint='curve')
    for i, (bg, a, b) in enumerate(((rd, (og, cr, tl, gd), lt), ((86, 34, 28), (cr, og, rd, gd), tl), (tl, (cr, rd, og, gd), rd))):                                      # 우물천장 반자
        x, y, w, h = reg(f'pan{i}', i*132, 0, 128, 128); D.rectangle([x, y, x+w, y+h], fill=dk); D.rectangle([x+8, y+8, x+w-8, y+h-8], fill=bg); [leaf(x+w/2, y+h/2, w*.52, a_, b, .30) for a_ in pi/4+np.arange(4)*pi/2]; [leaf(x+w/2, y+h/2, w*.40, a_, dk, .20) for a_ in np.arange(4)*pi/2]; flower(x+w/2, y+h/2, w*.30, a, 8)
    x, y, w, h = reg('seal', 400, 0, 128, 128); D.rectangle([x, y, x+w, y+h], fill=(96, 36, 28)); D.rectangle([x+6, y+6, x+w-6, y+h-6], fill=lt); D.rectangle([x+10, y+10, x+w-10, y+h-10], fill=tl); [scroll(x+w/2+sx*w*.36, y+h/2+sy*h*.36, w*.10, sx, lt, 4) for sx in (-1, 1) for sy in (-1, 1)]; D.ellipse([x+20, y+20, x+w-20, y+h-20], fill=lt); D.ellipse([x+25, y+25, x+w-25, y+h-25], fill=(30, 24, 22)); flower(x+w/2, y+h/2, w*.24, (gd, (30, 24, 22), gd), 6)        # 금빛 연꽃 둥근 판
    def cart(n, x, y, w, h, bg, a, b):                                                                    # 길쭉한 안상 무늬
        x, y, w, h = reg(n, x, y, w, h); D.rectangle([x, y, x+w, y+h], fill=(90, 34, 28)); e = h*.10; D.rectangle([x+e, y+e, x+w-e, y+h-e], fill=dk); P = [(x+w*.05, y+h*.5), (x+w*.10, y+h*.20), (x+w*.30, y+h*.24), (x+w*.5, y+h*.14), (x+w*.7, y+h*.24), (x+w*.90, y+h*.20), (x+w*.95, y+h*.5), (x+w*.90, y+h*.80), (x+w*.7, y+h*.76), (x+w*.5, y+h*.86), (x+w*.3, y+h*.76), (x+w*.10, y+h*.80)]; Q = curve(P, 6); D.polygon(Q, fill=bg); D.line(Q+Q[:2], fill=a, width=4)
        flower(x+w/2, y+h/2, h*.24, (b, a, b), 6); [scroll(x+w*(.5+sg*t), y+h*(.5+.10*q), h*.17, sg*q, a, 5) for sg in (-1, 1) for t, q in ((.13, 1), (.22, -1), (.31, 1), (.39, -1))]
    cart('cartG', 0, 132, 256, 64, tl, lt, og); cart('cartR', 260, 132, 256, 64, rd, lt, cr); cart('cartW', 520, 132, 256, 64, (40, 60, 54), cr, rd)
    x, y, w, h = reg('tabU', 532, 0, 110, 128); D.rectangle([x, y, x+w, y+h], fill=(70, 78, 84)); D.rectangle([x+8, y+8, x+w-8, y+h-8], fill=rd); D.rectangle([x+8, y+8, x+w-8, y+h-8], outline=lt, width=4); [leaf(x+w/2, y+h/2, h*.44, a, tl, .30) for a in pi/4+np.arange(4)*pi/2]; [leaf(x+w/2, y+h/2, h*.36, a, lt, .16) for a in np.arange(4)*pi/2]; flower(x+w/2, y+h/2, h*.17, (cr, tl, og), 6)
    x, y, w, h = reg('tabL', 646, 0, 110, 128); D.rectangle([x, y, x+w, y+h], fill=(92, 36, 30)); D.rounded_rectangle([x+8, y+8, x+w-8, y+h-8], 22, fill=(150, 184, 178)); D.rounded_rectangle([x+14, y+14, x+w-14, y+h-14], 18, outline=(64, 116, 112), width=4); [scroll(x+w/2+sx*w*.22, y+h/2+sy*h*.22, w*.15, sx, (60, 112, 110), 5) for sx in (-1, 1) for sy in (-1, 1)]; flower(x+w/2, y+h/2, w*.16, ((60, 112, 110), cr, rd), 8)
    # 금모루단청: 끝에 무늬를 넣은 부재
    def moru(n, y, h, mid, ends):
        x, y, w, h = reg(n, 0, y, 1024, h); D.rectangle([x, y, x+w, y+h], fill=mid); D.rectangle([x, y, x+w, y+h*.07], fill=(92, 34, 28)); D.rectangle([x, y+h*.93, x+w, y+h], fill=(92, 34, 28)); D.rectangle([x, y+h*.07, x+w, y+h*.10], fill=cr); D.rectangle([x, y+h*.90, x+w, y+h*.93], fill=cr)
        for t in np.arange(.31, .70, .054): flower(w*t, y+h/2, h*.13, (lt, ends, gd), 6); scroll(w*(t+.027), y+h*.5, h*.10, 1, lt, 3)
        for s in (0, 1):
            f = (lambda q: q) if s == 0 else (lambda q: w-1-q)
            for i, c in enumerate((cr, bl, cr, rd, og, cr, lt, tl, dk)): e = 600-i*24; D.polygon([(f(0), y+h*.1), (f(e-70), y+h*.1), (f(e), y+h/2), (f(e-70), y+h*.9), (f(0), y+h*.9)], fill=c)
            flower(f(230), y+h/2, h*.42, (cr, rd, og, cr, tl, gd), 8); flower(f(40), y+h/2, h*.36, (lt, bl, cr, rd), 6); flower(f(378), y+h/2, h*.20, (cr, bl, gd), 6)
    moru('bm1', 200, 104, tl, rd); moru('bm2', 308, 76, (74, 52, 40), og)
    # 별화: 앉은 작은 부처, 꽃
    for i in range(3):
        x, y, w, h = reg(f'pb{i}', 760+88*i, 0, 86, 128); D.rectangle([x, y, x+w, y+h], fill=((70, 88, 76), (96, 82, 66), (62, 74, 84))[i]); p = Pen(D, x+w/2, y+h*.98, h*.95, w=2); p.ring(0, .52, .30, (116, 96, 78), INK, .38); p.fill([(-.30, .06), (-.24, .24), (-.17, .40), (-.16, .56), (0, .62), (.16, .56), (.17, .40), (.24, .24), (.30, .06), (0, .02)], (rd, (150, 74, 48), tl)[i]); p.fill([(-.05, .62), (0, .44), (.05, .62)], SKN); p.ring(0, .74, .17, (72, 112, 92), INK, .17); face(p, 0, .73, .080, 'buddha')
    x, y, w, h = reg('vine', 780, 132, 244, 64); D.rectangle([x, y, x+w, y+h], fill=(66, 58, 46)); t = np.linspace(0, 1, 60); D.line([(x+w*q, y+h*(.5+.24*sin(q*6*pi))) for q in t], fill=lt, width=5); [flower(x+w*q, y+h*(.5-.20*sin(q*6*pi)), h*.20, (og, cr, rd), 6) for q in np.arange(1, 12, 2)/12]
    # 나뭇결: 마루와 기둥, 널
    r = np.random.default_rng(4)
    for n, x0, y0, w0, h0, base, sc in (('wood', 0, 390, 512, 380, (124, 92, 64), 1.), ('plank', 516, 390, 508, 380, (150, 128, 98), 1.4)):
        x, y, w, h = reg(n, x0, y0, w0, h0); yy, xx = np.mgrid[0:h, 0:w]/float(w); g = np.zeros((h, w))
        for i in range(5): f = 5*2**i; a = r.random(3)*6; g += (.55**i)*np.sin((yy*f*3.1+.05*np.sin(xx*5+a[0])*f+.02*np.sin(xx*17+a[1])*f)*2*pi+a[2])
        g += .5*np.repeat(r.normal(size=(h, 1)), w, 1)*.8; v = np.clip(1+.085*sc*g+.05*r.normal(size=(h, w)), .45, 1.45)
        for _ in range(16): cx, cy, q = r.random()*1., r.random()*h/w, .006+.010*r.random(); v *= 1-.55*np.exp(-(((xx-cx)/2.4)**2+(yy-cy)**2)/q**2)
        im.paste(Image.fromarray(np.clip(v[..., None]*np.array(base), 0, 255).astype('uint8')), (x, y)); D = ImageDraw.Draw(im)
    x, y, w, h = reg('floral', 0, 780, 240, 240); D.rectangle([x, y, x+w, y+h], fill=(150, 34, 60)); [flower(x+w*(i+.5+.5*(j % 2))/4, y+h*(j+.5)/4, w*.09, ((214, 150, 80), (150, 34, 60), (230, 190, 120)), 6) for i in range(4) for j in range(4)]                                   # 방석 비단
    x, y, w, h = reg('plain', 244, 780, 60, 60); D.rectangle([x, y, x+w, y+h], fill=(255, 255, 255))
    a = np.asarray(im.resize((1024, 1024), Image.LANCZOS)).astype(float); n = np.asarray(Image.fromarray((r.random((160, 160))*255).astype('uint8')).resize((1024, 1024), Image.BICUBIC))/255.; m = a.min(2) < 250; a = np.where(m[..., None], a*(.80+.34*n)[..., None], a); return Image.fromarray(np.clip(a, 0, 255).astype('uint8')), REG
