"""비행기 네 가지. 앞이 +x, 왼쪽이 +y, 주바퀴가 닿는 땅의 가운데가 원점이다. 크기는 같은 급 여객기의 공개 제원을 따르고 도장은 지어낸 것이다.
  wide 광동체 쌍발(길이 73.9, 너비 64.8, 높이 18.5)   quad 2층 4발(72.7, 79.8, 24.1)   narrow 협동체(44.5, 35.8, 11.8)   cargo 4발 화물기(76.3, 68.4, 19.4)
움직이는 부분(플랩, 슬랫, 스포일러, 바퀴다리, 팬)은 물체를 나눠 두고, 화면에서 움직일 축을 HINGE에 적는다"""
import numpy as np
from math import pi, cos, sin, tan, radians, hypot, atan2, asin
from kit import Part, A3, unit, mat, empty
WHITE, BELLY = 'AcWhite', 'AcBelly'
def materials():
    mat('AcWhite', (.82, .83, .84), .0, .28); mat('AcBelly', (.60, .62, .64), .0, .34); mat('AcMain', (.03, .16, .36), .0, .28); mat('AcTrim', (.85, .42, .06), .0, .3); mat('AcWing', (.52, .54, .56), .15, .38); mat('AcMetal', (.62, .63, .65), .9, .25); mat('AcDark', (.03, .032, .036), .2, .5)
    mat('AcWindow', (.012, .016, .022), .0, .08); mat('AcFan', (.10, .11, .12), .7, .32); mat('AcTire', (.018, .018, .019), .0, .85); mat('AcStrut', (.55, .56, .57), .6, .4); mat('AcLine', (.36, .37, .38), .0, .5); mat('AcHot', (.17, .15, .135), .8, .4)
    mat('AcTitle', (.82, .83, .84), .0, .28); mat('AcLogo', (.03, .16, .36), .0, .28); mat('AcGreen', (.05, .9, .35), 0, .3, emit=1.); mat('AcRed', (.95, .04, .03), 0, .3, emit=1.); mat('AcLamp', (1, .96, .88), 0, .2, emit=1.)
# L 길이, D 동체의 [반폭, 위 높이, 아래 높이], zc 가장 넓은 곳의 높이, xm 코끝에서 주바퀴까지, nose 앞바퀴까지, wing: [코끝에서 날개 뿌리 앞전까지, 뿌리 시위, 꺾이는 곳의 (y, 시위), 끝 시위, 뒤젖힘(도), 처든각(도), 날개 높이]
SPEC = dict(
    wide=dict(L=73.9, D=(3.10, 3.10, 3.10), zc=5.55, xm=36.9, nose=5.9, half=32.4, wing=(22.6, 14.6, 10.2, 8.2, 2.1, 33.5, 6., 3.75), tip='rake', eng=[(9.6, 1.98, 7.3)], fin=(10.45, 8.3, 3.0, 41., .4), htail=(10.8, 7.1, 2.5, 37., 7.), track=5.5, bogie=3, wheel=.66, mains=[(0, 5.5, 3)], win=[(.48, 7.4, 62.)], doors=[7.6, 19., 35.2, 47.8, 60.6], door_z=-.62),
    quad=dict(L=72.7, D=(3.57, 4.75, 3.66), zc=5.55, xm=35.4, nose=5.4, half=39.9, wing=(19.8, 17.6, 13.6, 10.6, 4.0, 35.8, 5.6, 3.35), tip='fence', eng=[(14.9, 1.86, 6.0), (25.7, 1.86, 5.6)], fin=(14.4, 11.4, 4.4, 40., .2), htail=(15.2, 9.6, 3.6, 36., 7.), track=6.2, bogie=2, wheel=.70, mains=[(2.0, 6.2, 2), (-2.0, 2.65, 3)], win=[(.30, 7.9, 58.), (2.75, 7.4, 55.)], doors=[8.2, 19.5, 33.5, 46.5, 57.], door_z=-.72),
    narrow=dict(L=44.5, D=(1.98, 2.07, 2.07), zc=3.65, xm=23.3, nose=5.3, half=17.3, wing=(15.4, 7.2, 6.3, 4.2, 1.6, 27.5, 5.1, 2.55), tip='shark', eng=[(5.75, 1.16, 4.4)], fin=(6.55, 5.9, 2.2, 38., .3), htail=(6.2, 4.0, 1.4, 32., 6.), track=3.8, bogie=1, wheel=.58, mains=[(0, 3.8, 1)], win=[(.42, 6.4, 37.)], doors=[4.9, 14.6, 26.6, 38.4], door_z=-.48),
    cargo=dict(L=76.3, D=(3.25, 3.42, 3.30), zc=5.55, xm=35.6, nose=7.9, half=34.2, wing=(20.6, 16.2, 12.4, 9.2, 2.4, 40.2, 7., 3.5), tip='rake', eng=[(11.7, 1.58, 5.2), (20.8, 1.58, 4.9)], fin=(11.0, 10.2, 3.6, 45., .2), htail=(11.1, 7.9, 2.7, 39., 7.), track=5.5, bogie=2, wheel=.64, mains=[(1.6, 5.5, 2), (-1.7, 1.95, 2)], win=[], doors=[10.4], door_z=-.3))
HINGE = {}
def foil(n):
    """날개 단면: 위아래로 (앞에서의 비율, 높이). 뒷전에서 위로 돌아 앞전을 지나 아래로"""
    t = (1-np.cos(np.linspace(0, pi, n)))/2; y = lambda x: 5*(.2969*np.sqrt(x)-.126*x-.3516*x**2+.2843*x**3-.1036*x**4); return t, y(t)
class Craft:
    def __init__(s, key, hi=True):
        s.k, s.p, s.hi = key, SPEC[key], hi; p = s.p; s.L = p['L']; s.R, s.U, s.B = p['D']; s.zc = p['zc']; s.parts = {}; s.hinge = {}; s.build()
    def part(s, n): return s.parts.setdefault(n, Part(n))
    # ── 동체의 겉면. s: 코끝에서의 거리, a: 둘레의 각(0 옆, 90도 위)
    def ring(s, x):
        L, R, U, B = s.L, s.R, s.U, s.B; D = 2*R; Ln, Lt = {'wide': 1.32, 'quad': 1.22, 'narrow': 1.38, 'cargo': 1.38}[s.k]*D, (3.35 if s.k != 'narrow' else 3.6)*D; q = np.clip(x/Ln, 0, 1); w = R*(1-(1-q)**2.25)**.56; up = U*(1-(1-q)**1.8)**.76; dn = B*(1-(1-q)**2.4)**.52; zc = s.zc-(.15 if s.k != 'quad' else .20)*D*(1-q)**2.2
        if s.k == 'cargo':   # 앞쪽 2층의 솟은 지붕
            h = np.clip((x-1.2)/8.2, 0, 1)**1.25*(1-np.clip((x-23)/11., 0, 1)**1.4); h = h*h*(3-2*h); up += 1.55*h; s.hump = h
        else: s.hump = 0.
        t = np.clip((x-(L-Lt))/Lt, 0, 1); g = 1-t**1.75; w = w*g+.20*t**1.75*(R/3); top = zc+up; bot = zc-dn; bot = bot+(top-bot-.55*(R/3))*t**1.62; top = top-.10*D*t**2.2; c = zc+(top+bot-2*zc)/2*min(1, t*1.6)*(1 if t > 0 else 0); return w, top-c, c-bot, c
    def surf(s, x, a, off=0.):
        w, u, d, c = s.ring(x); ca, sa = cos(a), sin(a); y = w*ca*(1-(.20*s.hump*max(0, sa)**1.5)); z = c+(u if sa > 0 else d)*sa; q = A3((s.p['xm']-x, y, z))
        if off: e = .02; f = lambda X, A: s.surf(min(max(X, .02), s.L-.02), A); n = np.cross(f(x+e, a)-f(x-e, a), f(x, a+e)-f(x, a-e)); q = q+unit(n if n[1]*ca+n[2]*sa > 0 else -n)*off
        return q
    def ang(s, x, z, side=1):
        w, u, d, c = s.ring(x); h = z+s.zc-c; a = asin(np.clip(h/(u if h > 0 else d), -.999, .999)); return a if side > 0 else pi-a
    def decal(s, m, x, z, side, P, off=.022, part='Body'):
        V = [s.surf(x+u, s.ang(x+u, z+v, side), off) for u, v in P]; s.part(part).add(m, V, [list(range(len(V)))[::(1 if side < 0 else -1)]])
    def frame(s, m, x, z, side, w, h, t, off=.022):
        O = [(-w, -h), (w, -h), (w, h), (-w, h)]; I = [(a-np.sign(a)*t, b-np.sign(b)*t) for a, b in O]
        for i in range(4): j = (i+1) % 4; s.decal(m, x, z, side, [O[i], O[j], I[j], I[i]], off)
    def fuselage(s):
        L, p = s.L, s.p; hi = s.hi; n = 56 if hi else 18; q = np.concatenate([L*.135*(np.linspace(0, 1, 30 if hi else 7)**1.6), np.linspace(L*.135, L*.70, 20 if hi else 8)[1:], np.linspace(L*.70, L-.02, 26 if hi else 9)[1:]]); q[0] = .012
        A = np.arange(n)/n*2*pi; b = s.part('Body'); lean = lambda x: .62*np.clip((x-L*.58)/(L*.10), 0, 1)*np.clip((L*.985-x)/(L*.18), 0, 1); G = [[s.surf(np.clip(x-(sin(a)*s.U)*lean(x), .01, L-.01), a) for a in A] for x in q]
        sets = {}
        for i in range(len(q)-1):
            m0 = 'AcMain' if q[i] > L*.80 else 'AcTrim' if q[i] > L*.775 else WHITE
            for j in range(n): sets.setdefault(BELLY if m0 == WHITE and sin(A[j]+pi/n) < -.52 else m0, []).append([i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j])
        k0 = len(b.v); b.add(WHITE, [v for g in G for v in g], sets.pop(WHITE), True)
        for m, F in sets.items(): b.f += [[v+k0 for v in f] for f in F]; b.mi += [m]*len(F); b.sm += [True]*len(F)
        b.add('AcHot', G[-1], [list(range(n))]); s.G = G
        rr = [(cos(t), sin(t)) for t in (np.arange(8)+.5)/8*2*pi] if hi else None
        for z, x0, x1 in p['win']:      # 창: 문이 있는 곳은 비운다
            for side in (1, -1):
                if hi:
                    step = .533; x = x0+1.6
                    while x < x1:
                        if all(abs(x-d) > 1.15 for d in p['doors']): s.decal('AcWindow', x, z, side, [(np.sign(c)*min(.135, abs(c)*.17), np.sign(q_)*min(.20, abs(q_)*.24)) for c, q_ in rr])
                        x += step
                else:
                    xs = np.linspace(x0+1.4, x1, 9)
                    for a, c in zip(xs[:-1], xs[1:]): s.decal('AcLine', a, z, side, [(0, -.12), (c-a, -.12), (c-a, .12), (0, .12)], .03)
        k = s.R/3.1
        for side in (1, -1):
            if hi:
                for d in p['doors']: s.frame('AcLine', d, p['door_z']+.55, side, .54*min(1, k+.15), .98, .045); s.decal('AcWindow', d, p['door_z']+1.0, side, [(-.10, -.12), (.10, -.12), (.10, .12), (-.10, .12)], .03)
                if s.k == 'quad': [s.frame('AcLine', d, 2.45, side, .5, .95, .045) for d in (12.5, 33.5, 50.)]
                if side < 0: [s.frame('AcLine', d, -1.75*k, side, 1.35 if s.k != 'narrow' else .9, .85*k, .04) for d in (L*.235, L*.70)]
            if s.k == 'cargo' and side > 0: s.frame('AcLine', 55., .55, side, 1.75, 1.55, .06)
        if s.k == 'cargo' and hi:      # 코가 들리는 화물문의 이음과 위층 창
            b.pipe('AcLine', [s.surf(7.1, a, .01) for a in np.linspace(-pi/2, pi*1.5, 33) if sin(a) < .62], .035, 4)
            for side in (1, -1): [s.decal('AcWindow', x, 2.72, side, [(-.13, -.19), (.13, -.19), (.13, .19), (-.13, .19)]) for x in (12.4, 13.4, 14.4)]
        # 조종석 창: 앞 둘, 옆 넷
        z0 = {'wide': .95, 'quad': .75, 'narrow': .74, 'cargo': 2.72}[s.k]; h = {'wide': .88, 'quad': .92, 'narrow': .66, 'cargo': .82}[s.k]; topz = lambda x: s.ring(x)[1]+s.ring(x)[3]-s.zc
        X = np.linspace(.3, L*.16, 400); at = lambda v: float(X[np.argmax([topz(x) >= v for x in X])]); xl, xh = at(z0-h*.5), at(z0+h*.52); lx = xh-xl      # 앞 유리의 아래 끝과 위 끝
        for side in (1, -1):
            def pane(P, nu=6, nv=5):
                (a, b_, c, d) = [A3(q) for q in P]; V = []
                for i in range(nu):
                    for j in range(nv): u, v = i/(nu-1), j/(nv-1); q = (a*(1-u)+b_*u)*(1-v)+(d*(1-u)+c*u)*v; V.append(s.surf(q[0], q[1] if side > 0 else pi-q[1], .022))
                F = [[i*nv+j, (i+1)*nv+j, (i+1)*nv+j+1, i*nv+j+1] for i in range(nu-1) for j in range(nv-1)]; b.add('AcWindow', V, [f[::-1] for f in F] if side > 0 else F, True)
            f = lambda x, z: (x, s.ang(x, z, 1)); bot, top = lambda x: z0-h*.5+(x-xl)*.03, lambda x: z0+h*.5+(x-xh)*.02
            mid = lambda x: next((a for a in np.linspace(.3, pi/2, 200) if s.surf(x, a)[1] <= .06), pi/2); e0, e1, e2, e3 = xl+lx*.42+.10*k, xl+lx*.42+1.05*k, xl+lx*.42+1.95*k, xl+lx*.42+2.75*k
            pane([(xl+.05, mid(xl+.05)), f(e0, bot(e0)), f(e0+lx*.62, top(e0)), (xh, mid(xh))], 8); g = .09
            pane([f(e0+g, bot(e0)), f(e1, bot(e1)), f(e1+.12, top(e1)), f(e0+lx*.62+g, top(e0))]); pane([f(e1+g, bot(e1)), f(e2, bot(e2)+.02), f(e2-.05, top(e2)-.02), f(e1+.12+g, top(e1))])
            if s.k != 'narrow': pane([f(e2+g, bot(e2)+.03), f(e3, bot(e3)+h*.34), f(e3-.35*k, top(e3)-.08), f(e2+g-.05, top(e2)-.03)], 5, 4)
        # 이름을 적을 자리와 지붕의 안테나
        T = {'wide': (9.6, 23.5, 1.15, 1.95), 'quad': (10., 26., 1.05, 2.05), 'narrow': (6.4, 14.8, .82, 1.45), 'cargo': (26., 44., .3, 1.75)}[s.k]; m = 12
        for side in (1, -1):
            xs = np.linspace(T[0], T[1], m); V, uv = [], []
            for i, x in enumerate(xs):
                for j, z in enumerate((T[2], (T[2]+T[3])/2, T[3])): V.append(s.surf(x, s.ang(x, z, side), .02)); uv.append(((1-i/(m-1)) if side < 0 else i/(m-1), j/2))
            f = [[i*3+j, i*3+j+1, (i+1)*3+j+1, (i+1)*3+j] for i in range(m-1) for j in range(2)]; b.add('AcTitle', V, f if side > 0 else [q[::-1] for q in f], True, uv)
        if hi:
            for x in (L*.20, L*.36, L*.55): o = s.surf(x, pi/2); b.add('AcWhite', [o+(.35, .02, -.05), o+(-.35, .02, -.05), o+(-.42, 0, .42), o+(-.02, 0, .42), o+(.35, -.02, -.05), o+(-.35, -.02, -.05)], [[0, 3, 2, 1], [4, 5, 2, 3], [0, 4, 3], [1, 2, 5]])
            o = s.surf(L*.42, pi/2); b.lathe('AcRed', o-(0, 0, .05), (0, 0, 1), [(0, .12), (.12, .10), (.2, .02)], 8); o = s.surf(L*.47, -pi/2); b.lathe('AcRed', o+(0, 0, .3), (0, 0, -1), [(0, .12), (.5, .10), (.58, .02)], 8)
        # 날개와 동체 사이의 덮개: 배 밑의 볼록한 곳
        x0, cr = p['wing'][0], p['wing'][1]; xs = np.linspace(x0-cr*.22, x0+cr*1.32, 18 if hi else 8); ph = np.linspace(-pi*.93, -pi*.07, 15 if hi else 7); G = []
        for i, x in enumerate(xs): t = i/(len(xs)-1); g = sin(pi*t)**.55 if 0 < t < 1 else 0; w, u, d, c = s.ring(x); G.append([(p['xm']-x, (w*.80+w*.30*g)*cos(a), c-d*.12+(d*.86+.38*k*g*(s.R/3.1+.2))*sin(a)*1.02) for a in ph])
        b.grid(BELLY, G, True, True)
    # ── 날개. 앞전의 자리와 시위를 옆으로 간 거리 y로 구한다
    def plan(s, y):
        x0, cr, yk, ck, ct, sw, dih, zw = s.p['wing']; H = s.p['half']; le = x0+tan(radians(sw))*(y-0)*1.0; ck_ = ck; c = cr+(ck-cr)*min(1, y/yk) if y < yk else ck+(ct-ck)*(y-yk)/(H-yk); tip = max(0, (y-H*.955)/(H*.045)) if s.p['tip'] == 'rake' else 0
        le += tip**1.5*2.0*(H/33); c = c*(1-.62*tip**1.6); z = zw+tan(radians(dih))*y+(y/H)**2.4*H*.030; t = .135-.045*min(1, y/yk) if y < yk else .09-.012*(y-yk)/(H-yk); return s.p['xm']-le, c, z, t
    def strip(s, m, part, ys, side, a, b, n, up=1., drop=0., cap=True, smooth=True):
        """시위의 a에서 b까지만 두른 날개 조각"""
        t, h = foil(n); T = a+(b-a)*t; Y = 5*(.2969*np.sqrt(T)-.126*T-.3516*T**2+.2843*T**3-.1036*T**4); G = []
        for y in ys:
            x, c, z, th = s.plan(y); u = np.concatenate([T[::-1], T[1:] if a == 0 else T]); v = np.concatenate([Y[::-1]*.62, -Y[1:]*.38 if a == 0 else -Y*.38]); G.append([(x-q*c, y*side, z+w*th*c*2*up-(q-.3)*c*.035+drop) for q, w in zip(u, v)])
        s.part(part).grid(m, G, smooth, side < 0, closed=True); 
        if cap: s.part(part).add(m, G[0], [list(range(len(G[0])))[::(1 if side > 0 else -1)]]); s.part(part).add(m, G[-1], [list(range(len(G[-1])))[::(-1 if side > 0 else 1)]])
    def wings(s):
        p, hi = s.p, s.hi; H = p['half']; yk = p['wing'][2]; y0 = s.R*.55; n = 9 if hi else 5; E = [e[0] for e in p['eng']]; f0, f1 = s.R*1.02, yk*.985; g0, g1 = yk*1.015, H*.735; TE = .735
        for side in (1, -1):
            ys = sorted(set(np.round(np.concatenate([np.linspace(y0, H*.955, 13 if hi else 5), np.linspace(H*.955, H, 6 if hi else 2) if p['tip'] == 'rake' else [H*.955, H], [yk]]), 3)))
            s.strip('AcWing', 'Body', ys, side, .055, TE, n); s.strip('AcMetal', f"Slat{'L' if side > 0 else 'R'}", [y for y in ys if y >= f0 and y < H*.96] or ys, side, 0, .115, 6 if hi else 4, 1.03)
            s.strip('AcMetal', 'Body', [y for y in ys if y >= H*.95], side, 0, .115, 5, 1.0); s.strip('AcWing', 'Body', [y0, f0], side, 0, 1, 7)
            fy = lambda a, b: np.linspace(a, b, 5 if hi else 2); sd = 'L' if side > 0 else 'R'
            for nme, a, b in (('FlapIn', f0+.02, f1), ('FlapOut', g0, g1)):
                s.strip('AcWing', nme+sd, fy(a, b), side, TE-.02, 1, 6 if hi else 4, .97); xa, ca, za, _ = s.plan(a); xb, cb, zb, _ = s.plan(b); P0, P1 = A3((xa-ca*TE, a*side, za)), A3((xb-cb*TE, b*side, zb)); s.hinge[nme+sd] = dict(o=((P0+P1)/2).round(3).tolist(), a=(unit(P1-P0)*side).round(4).tolist(), k='flap', d=round(float(ca+cb)*.055, 3))
            s.strip('AcWing', 'Body', fy(g1+.04, H*.955), side, TE, 1, 6 if hi else 4)      # 보조날개
            if p['tip'] == 'rake': s.strip('AcWing', 'Body', [y for y in ys if y >= H*.955-.01], side, TE, 1, 5)
            else: s.strip('AcWing', 'Body', [H*.955, H], side, TE, 1, 5)
            xa, ca, za, _ = s.plan(f0); xb, cb, zb, _ = s.plan(H*.95); s.hinge['Slat'+sd] = dict(o=[round(float(v), 3) for v in ((xa+xb)/2, (f0+H*.95)/2*side, (za+zb)/2)], a=(unit(A3((xb-xa, (H*.95-f0)*side, zb-za)))*side).round(4).tolist(), k='slat', d=round(float(ca+cb)*.028, 3))
            # 스포일러: 플랩 바로 앞의 윗면 판
            sp = s.part('Spoil'+sd); n_ = 6 if hi else 2; Y = np.linspace(g0+.3, g1-.2, n_+1); a_, b_ = .60, .735
            fz = lambda q, th, c: 5*(.2969*q**.5-.126*q-.3516*q**2+.2843*q**3-.1036*q**4)*.62*th*c*2-(q-.3)*c*.035
            for ya, yb in zip(Y[:-1], Y[1:]):
                P = []
                for y in (ya+.05, yb-.05): x, c, z, th = s.plan(y); P += [(x-a_*c, y*side, z+fz(a_, th, c)+.018), (x-b_*c, y*side, z+fz(b_, th, c)+.018)]
                sp.add('AcLine' if False else 'AcWing', [P[0], P[1], P[3], P[2]], [[0, 1, 2, 3][::(1 if side < 0 else -1)]]); 
            x0_, c0, z0, t0 = s.plan(Y[0]); x1_, c1, z1, t1 = s.plan(Y[-1]); P0, P1 = A3((x0_-a_*c0, Y[0]*side, z0+fz(a_, t0, c0))), A3((x1_-a_*c1, Y[-1]*side, z1+fz(a_, t1, c1))); s.hinge['Spoil'+sd] = dict(o=((P0+P1)/2).round(3).tolist(), a=(unit(P1-P0)*side).round(4).tolist(), k='spoil', d=0)
            # 플랩 레일 덮개(카누)
            for y in ([yk*.62]+list(np.linspace(yk*1.16, g1*.96, 3 if s.k != 'narrow' else 2))):
                x, c, z, th = s.plan(y); l = c*.62; r = .030*c+.16*(H/33); s.part('Body').lathe('AcWing', (x-c*.50, y*side, z-th*c*.42-r*.25), (-1, 0, -.05), [(l*t, r*max(.02, sin(pi*t**.8))**.75) for t in np.linspace(0, 1, 9 if hi else 4)], 10 if hi else 6)
            # 날개 끝: 치켜든 판, 위아래 울타리, 등
            x, c, z, th = s.plan(H*.999); b = s.part('Body')
            if p['tip'] == 'shark': s.blade('AcMain', [(x, H*side, z, c, .10), (x-.95, (H+.42)*side, z+.75, c*.80, .09), (x-1.75, (H+.62)*side, z+2.35, c*.36, .08)], side)
            if p['tip'] == 'fence': s.blade('AcMain', [(x-c*.05, H*side, z-1.15, c*.42, .08), (x+.1, H*side, z, c*.98, .07), (x-c*.42, (H+.05)*side, z+1.25, c*.50, .08)], side)
            b.lathe('AcGreen' if side < 0 else 'AcRed', (x-.15, (H-.05)*side, z+.02), (0, side, 0), [(0, .10), (.13, .08), (.18, .01)], 8); x2, c2, z2, _ = s.plan(s.R*1.12); b.lathe('AcLamp', (x2+.02, s.R*1.12*side, z2-.02), (1, 0, 0), [(-.05, .24), (.02, .22), (.05, .02)], 10)
        for x, y, z, c, *_ in []: pass
    def blade(s, m, S, side, part='Body', n=7):
        """세운 날개: (앞전 x, y, z, 시위, 두께 비) 단면을 잇는다. 두께는 이어지는 방향과 직각인 옆으로"""
        t, h = foil(n if s.hi else 4); G = []
        for i, (x, y, z, c, th) in enumerate(S):
            a, b = S[max(0, i-1)], S[min(len(S)-1, i+1)]; d = unit((0, b[1]-a[1], b[2]-a[2])); nrm = A3((0, -d[2], d[1])); u = np.concatenate([t[::-1], t[1:]]); v = np.concatenate([h[::-1], -h[1:]]); G.append([A3((x-q*c, y, z))+nrm*w*th*c for q, w in zip(u, v)])
        s.part(part).grid(m, G, True, False, closed=True); s.part(part).add(m, G[-1], [list(range(len(G[-1])))[::-1]]); return G
    def tail(s):
        p, L, xm = s.p, s.L, s.p['xm']; b = s.part('Body'); h, cr, ct, sw, back = p['fin']; zt = s.ring(L-cr*.85)[1]+s.ring(L-cr*.85)[3]-.35; x0 = xm-(L-cr-back-tan(radians(sw))*h*.10-1.2*(s.R/3)); S = [(x0+1.6*(cr/8), 0, zt-.2, cr*1.16, .085), (x0-.4, 0, zt+h*.09, cr*1.0, .095)]+[(x0-tan(radians(sw))*h*t, 0, zt+h*t, cr+(ct-cr)*t, .092) for t in np.linspace(.2, 1, 6 if s.hi else 3)]
        s.blade('AcMain', S, 1); X = lambda t: x0-tan(radians(sw))*h*t; C = lambda t: cr+(ct-cr)*t
        for side in (1, -1):      # 꼬리 그림을 붙일 자리, 방향타의 이음
            V, uv = [], []
            for j, t in enumerate((.26, .5, .74, .94)):
                for i, q in enumerate((.10, .35, .60)): hq = 5*(.2969*q**.5-.126*q-.3516*q**2+.2843*q**3-.1036*q**4); V.append((X(t)-q*C(t), side*(hq*.092*C(t)+.02), zt+h*t)); uv.append((i/2 if side > 0 else 1-i/2, j/3))
            f = [[j*3+i, j*3+i+1, (j+1)*3+i+1, (j+1)*3+i] for j in range(3) for i in range(2)]; b.add('AcLogo', V, [q[::-1] for q in f] if side > 0 else f, True, uv)
            q = .70; hq = lambda t: .092*C(t)*.17*.98; b.beam('AcLine', (X(.12)-q*C(.12), side*(hq(.12)*1.25+.02), zt+h*.12), (X(.97)-q*C(.97), side*(hq(.97)*1.25+.02), zt+h*.97), .05, .03, False)
            hs, hc, ht, hsw, hd = p['htail']; xr = xm-(L-hc-(1.0 if s.k == 'narrow' else 3.2)-tan(radians(hsw))*hs*.22); w, u, d, c = s.ring(xm-xr+hc*.5); zr = c+u*.12; y0 = w*.35; S = [(xr-tan(radians(hsw))*(y-y0), y*side, zr+tan(radians(hd))*(y-y0), hc+(ht-hc)*(y-y0)/(hs-y0), .09) for y in np.linspace(y0, hs, 6 if s.hi else 3)]; s.blade('AcWing', S if side > 0 else S, side)
            a, z = S[1], S[-1]; b.beam('AcLine', (a[0]-a[3]*.72, a[1], a[2]+a[3]*.035), (z[0]-z[3]*.72, z[1], z[2]+z[3]*.035), .05, .03, False)
        e = s.surf(L-.05, 0); b.lathe('AcLamp', (e[0]-.02, 0, e[2]), (-1, 0, 0), [(0, .09), (.1, .07), (.14, .01)], 8)
    def engines(s):
        hi = s.hi; n = 32 if hi else 14; s.fans = []
        for i, (y, R, ln) in enumerate(s.p['eng']):
            x, c, z, th = s.plan(y); front = x+ln*.62; zc = z-R*(1.02 if s.k == 'narrow' else 1.10)-.12
            for side in (1, -1):
                b = s.part('Body'); o = (front, y*side, zc); d = (-1, 0, -.02); m = lambda P: [(q*ln, r*R) for q, r in P]; col = 'AcMain' if s.k in ('wide', 'narrow') else WHITE
                b.lathe('AcMetal', o, d, m([(.135, .735), (.05, .755), (.012, .80), (0, .845), (.010, .89), (.035, .925), (.06, .945)]), n); b.lathe(col, o, d, m([(.06, .945), (.15, .985), (.30, 1.), (.48, .985), (.64, .93), (.78, .85), (.80, .83)]), n); b.lathe('AcDark', o, d, m([(.80, .83), (.70, .80), (.55, .78)]), n)
                b.lathe('AcLine', o, d, m([(.27, .72), (.20, .725), (.135, .735)]), n); b.lathe('AcDark', o, d, m([(.33, .05), (.33, .73), (.27, .72)]), n)
                b.lathe('AcMetal', o, d, m([(.60, .62), (.74, .60), (.88, .50), (1.0, .40)]), n); b.lathe('AcHot', o, d, m([(1.0, .40), (.92, .36)]), n); b.lathe('AcHot', o, d, m([(.90, .27), (1.0, .24), (1.10, .13), (1.17, .02)]), max(8, n//2))
                # 기둥: 날개 밑과 엔진 위를 잇는다
                P = [(front-ln*.24, zc+R*.97), (front-ln*.55, zc+R*.95), (front-ln*1.02, zc+R*.45), (x-c*.46, z-th*c*.40), (x-c*.10, z-th*c*.25), (x+.05*c, z+.10)]; w = .24*(R/1.9)+.06; b.add(WHITE, [(a, y*side+w, q) for a, q in P]+[(a, y*side-w, q) for a, q in P], [[5, 4, 3, 2, 1, 0], [6, 7, 8, 9, 10, 11]]+[[k, (k+1) % 6, (k+1) % 6+6, k+6] for k in range(6)])
                if hi:      # 안쪽 옆의 작은 날개판
                    a = pi*.24; q = (front-ln*.22, y*side-side*cos(a)*R*.98, zc+sin(a)*R*.98); b.add(WHITE, [q, (q[0]-ln*.22, q[1], q[2]), (q[0]-ln*.20, q[1]-side*.42*R*cos(a), q[2]+.42*R*sin(a)), (q[0]-ln*.12, q[1]-side*.42*R*cos(a), q[2]+.42*R*sin(a))], [[0, 1, 2, 3], [3, 2, 1, 0]])
                f = s.part(f"Fan{i}{'L' if side > 0 else 'R'}"); fo = A3((front-ln*.235, y*side, zc-.005*ln)); r0, r1 = .20*R, .715*R; nb = 20 if hi else 0
                f.lathe('AcFan', fo+(ln*.02, 0, 0), (1, 0, 0), [(-.02*ln, r0*1.05), (.02*ln, r0*.95), (.055*ln, r0*.6), (.075*ln, .01)], 14 if hi else 8)
                if hi: f.beam('AcWhite', fo+(ln*.045, 0, r0*.42), fo+(ln*.040, r0*.62, r0*.35), .04, .05); f.beam('AcWhite', fo+(ln*.040, r0*.62, r0*.35), fo+(ln*.030, r0*.80, -.12), .04, .05)
                for q in range(nb):
                    a = q/nb*2*pi; G = []
                    for t in np.linspace(0, 1, 5): r = r0+(r1-r0)*t; tw = .35+.75*t; w = (.10+.10*t)*R; sk = .10*t*t; e = A3((0, cos(a+sk), sin(a+sk))); g = A3((0, -sin(a+sk), cos(a+sk))); G.append([fo+e*r+g*w*sin(tw)*u+A3((1, 0, 0))*w*cos(tw)*u*-1 for u in (-1, 1)])
                    f.grid('AcFan', G, True); 
                if not hi: f.lathe('AcFan', fo, (1, 0, 0), [(0, r1), (.01, r0)], 14)
                s.hinge[f.n] = dict(o=fo.round(3).tolist(), a=[1, 0, 0], k='fan', d=0)
    def wheels(s, p, x, y, z, r, w, n):
        for q in (-1, 1): 
            c = A3((x, y+q*w*1.12, z)); p.lathe('AcTire', c-(0, w*.5, 0), (0, 1, 0), [(0, r*.55), (.02*r, r*.86), (.14*r, r), (w-.14*r, r), (w-.02*r, r*.86), (w, r*.55)], n); p.lathe('AcStrut', c-(0, w*.42, 0), (0, 1, 0), [(0, .03), (0, r*.56), (w*.84, r*.56), (w*.84, .03)][::1], max(8, n//2), False)
        p.tube('AcStrut', (x, y-w*1.6, z), (x, y+w*1.6, z), r*.16, 6)
    def gear(s):
        p, hi = s.p, s.hi; n = 20 if hi else 9; r = p['wheel']; w = r*.70
        for i, (dx, y, nb) in enumerate(p['mains']):
            for side in (1, -1):
                g = s.part(f"Gear{i}{'L' if side > 0 else 'R'}"); inb = y < s.R; zt = s.plan(y)[2]-.25 if not inb else s.zc-s.B*.80; ax = 1.02*r*1.12; xs = [(k-(nb-1)/2)*2*ax for k in range(nb)]
                for x in xs: s.wheels(g, dx+x, y*side, r, r, w, n)
                if nb > 1: g.beam('AcStrut', (dx+xs[0], y*side, r+.03), (dx+xs[-1], y*side, r+.03), r*.42, r*.46)
                top = (dx+.12, (y-(.0 if inb else .35))*side, zt); g.tube('AcStrut', (dx, y*side, r), (dx+.02, y*side, r+(zt-r)*.42), r*.22, 10); g.tube('AcStrut', (dx+.02, y*side, r+(zt-r)*.38), top, r*.32, 10); g.tube('AcStrut', (dx+.05, y*side, r+(zt-r)*.55), (dx+.4, max(.4, y-2.1*r/.6)*side, zt+.15), r*.13, 6); g.tube('AcStrut', (dx+.05, y*side, r+(zt-r)*.52), (dx+1.7*r/.6, (y-.15)*side, zt+.1), r*.13, 6)
                g.beam('AcStrut', (dx-.30*r/.6, y*side, r+.25), (dx-.48*r/.6, y*side, r+(zt-r)*.27), .16, .06); g.beam('AcStrut', (dx-.48*r/.6, y*side, r+(zt-r)*.27), (dx-.2, y*side, r+(zt-r)*.44), .16, .06)
                q = (y+.42*r/.6+.12)*side; g.box(BELLY, dx-1.0*r/.6, dx+1.0*r/.6, min(q, q+.05*side), max(q, q+.05*side), r+(zt-r)*.40, zt+.15)
                s.hinge[g.n] = dict(o=[round(dx+.12, 3), round(top[1], 3), round(zt, 3)], a=[side, 0, 0] if not inb else [0, 1, 0], k='gear', d=round(float(y-s.R*.35), 2) if not inb else 0)
        x = p['xm']-p['nose']; g = s.part('GearN'); rn = r*.84; zt = s.surf(p['nose'], -pi/2)[2]+.3; s.wheels(g, x, 0, rn, rn, w*.62, n); g.tube('AcStrut', (x, 0, rn), (x+.10, 0, rn+(zt-rn)*.5), rn*.17, 10); g.tube('AcStrut', (x+.08, 0, rn+(zt-rn)*.42), (x+.2, 0, zt), rn*.25, 10); g.tube('AcStrut', (x+.1, 0, rn+(zt-rn)*.6), (x+1.5, 0, zt), rn*.12, 6)
        for q in (1, -1): g.box(WHITE, x-1.1, x+1.2, min(q*.62, q*.66), max(q*.62, q*.66), rn+(zt-rn)*.52, zt+.05); g.lathe('AcLamp', (x+.22, q*.17, rn+(zt-rn)*.55), (1, 0, 0), [(0, .10), (.08, .11), (.1, .02)], 8)
        s.hinge['GearN'] = dict(o=[round(x+.2, 3), 0, round(zt, 3)], a=[0, -1, 0], k='gear', d=0); p['xn'] = p['xm']-p['nose']
    def build(s): s.fuselage(); s.wings(); s.tail(); s.engines(); s.gear()
def outward(p, c):
    """이어진 면끼리 묶어 바깥을 보게 뒤집는다. 닫힌 덩이는 부피의 부호로, 납작한 것은 놓인 자리로 정한다"""
    V = np.array(p.v); _, ix = np.unique(np.round(V*1000).astype(int), axis=0, return_inverse=True); ix = ix.reshape(-1); par = list(range(len(V)))
    def root(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for q in p.f:
        for i in q[1:]: par[root(ix[i])] = root(ix[q[0]])
    G = {}
    for k, q in enumerate(p.f): G.setdefault(root(ix[q[0]]), []).append(k)
    for F in G.values():
        P = [V[p.f[k]] for k in F]; n = [sum(np.cross(q[i]-q[0], q[i+1]-q[0]) for i in range(1, len(q)-1))/2 for q in P]; m = [q.mean(0) for q in P]; o = np.concatenate(P).mean(0); area = sum(np.linalg.norm(a) for a in n); vol = sum(float(a @ (b-o)) for a, b in zip(n, m))/3; N = sum(n)
        if abs(vol) > .004*area**1.5 or p.mi[F[0]] in ('AcWhite', 'AcMain') and len(F) > 40: s = vol
        elif p.mi[F[0]] == 'AcFan': s = N[0]
        elif p.mi[F[0]] == 'AcLogo': s = N[1]*o[1]
        elif 'Spoil' in p.n: s = N[2]
        elif abs(o[1]) < c.R*1.15 and np.linalg.norm(N) > .5*area: s = float(N @ (0, o[1], o[2]-c.zc))
        else: continue
        if s < 0:
            for k in F: p.f[k] = p.f[k][::-1]
NAMES = dict(wide='PlaneWide', quad='PlaneQuad', narrow='PlaneNarrow', cargo='PlaneCargo')
def make(col=None, hi=True, suffix='', place=None):
    """모두 만들어 이름 밑에 부품으로 단다. 돌려주는 값은 이름 -> (빈 물체, 부품의 축)"""
    materials(); out = {}
    for k, name in NAMES.items():
        c = Craft(k, hi); root = empty(name+suffix, None, (0, 0, 0), col); tri = 0
        for n, p in c.parts.items():
            if p.f: outward(p, c)
            o = p.done(root, col)
            if o: o.name = name+suffix+'_'+n; o.data.name = o.name; tri += sum(len(f)-2 for f in p.f)
        out[k] = (root, c.hinge); V = np.array([v for p in c.parts.values() for v in p.v]); print(name+suffix, 'tris', tri, 'parts', len(c.parts), 'size', np.ptp(V, 0).round(2), 'z', V[:, 2].min().round(2), flush=True)
    return out
