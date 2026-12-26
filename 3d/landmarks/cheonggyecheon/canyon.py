"""물길: 옹벽, 화단, 산책로, 돌계단 물가, 바닥, 바위, 징검다리, 계단, 비탈길, 난간."""
import numpy as np, bmesh
from math import pi, sin, cos, hypot
from mathutils import Vector
from kit import part, group, Part, copies
from shape import *
rg = np.random.default_rng(7); CHUNK = 160
def W(s, t, z=0.):
    p = P2(np.atleast_1d(np.asarray(s, float)), np.asarray(t, float)); return np.column_stack([p, np.broadcast_to(z, len(p))])
w1 = lambda s, t, z=0.: tuple(W(s, t, z)[0])
yaw = lambda s: float(np.arctan2(-at(NRM[:, 0], s), at(NRM[:, 1], s)))      # 물길 방향의 각
gname = lambda s: 'Far' if s >= FINE else f'C{int(max(0, s)//CHUNK)}'
def sweep(g, m, ss, prof, smooth=False, wall=False):
    """단면(남쪽에서 북쪽으로 이어지는 (t, z) 점들)을 물길을 따라 민다"""
    ss = np.asarray(ss, float); T = np.array([np.broadcast_to(t, len(ss)) for t, z in prof], float); Z = np.array([np.broadcast_to(z, len(ss)) for t, z in prof], float); V = Z if wall else np.cumsum(np.vstack([np.zeros(len(ss)), np.hypot(np.diff(T, axis=0), np.diff(Z, axis=0))]), 0)+T[0]
    P = np.stack([W(ss, T[j], Z[j]) for j in range(len(prof))], 1); part(g, m, smooth).grid(P, np.stack([np.broadcast_to(ss[:, None], P.shape[:2]), V.T], -1))
def cap(g, m, s, t0, t1, z0, z1, face):
    """물길을 가로막는 면. face -1이면 상류 쪽을 본다"""
    a, b = (t0, t1) if face > 0 else (t1, t0); part(g, m).add([w1(s, a, z0), w1(s, b, z0), w1(s, b, z1), w1(s, a, z1)], [[0, 1, 2, 3]], [(a, z0), (b, z0), (b, z1), (a, z1)], True)
def runs(k):
    """참거짓이 바뀌는 곳에서 나눈다"""
    i = np.flatnonzero(np.diff(k.astype(int)))+1; e = np.r_[0, i, len(k)]; return [(a, b, bool(k[a])) for a, b in zip(e[:-1], e[1:])]
def rock(p, r, k=(1, .8, .62), n=2):
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=n, radius=1); D = [(Vector(rg.normal(size=3)).normalized(), .62+.3*rg.random()) for _ in range(7)]; a = rg.random()*6.28; V = []
    for v in b.verts:
        q = v.co.copy()
        for d, h in D:
            o = q.dot(d)-h
            if o > 0: q -= d*o*.85
        q = q*(1+.05*rg.normal()); x, y, z = q.x*k[0]*r, q.y*k[1]*r, q.z*k[2]*r; V.append((p[0]+x*cos(a)-y*sin(a), p[1]+x*sin(a)+y*cos(a), p[2]+z))
    F = [[v.index for v in f.verts] for f in b.faces]; b.free(); return V, F
ROCKS = {}
def lay(g, p, r, k=(1, .85, .66)):
    """돌 열 가지를 돌려 가며 놓는다"""
    if not ROCKS:
        for i in range(10): q = Part(f'Rock{i}', 'Rock', 'C0', True); q.add(*rock((0, 0, 0), 1., (1, .92, .9))); ROCKS[i] = q.mesh()
    copies(g, ROCKS[int(rg.integers(10))], [(p, (rg.normal()*.12, rg.normal()*.12, rg.random()*6.28), (r*k[0], r*k[1], r*k[2]))])
def body():
    cuts = sorted({0, 72, 847, 906, FINE, L}|set(range(0, FINE, CHUNK)))
    for a, b in zip(cuts[:-1], cuts[1:]):
        far = a >= FINE; ss = np.unique(np.r_[np.arange(a, b, 4 if far else 1), b]); g = gname(a); ramp = 847 <= a < 906; p = PATH[ss]; w = WATER[ss]; hn, hs = HN[ss], HS[ss]; low = a < 72; fn = hn if low else hn-1.15; fs = hs if low else hs-(2.5 if ramp else 1.15); tn = np.zeros(len(ss)) if low else np.full(len(ss), -1.45); ts = ramp_z(ss) if ramp else tn; e = 0
        for sd, h, f, top in ((1, hn, fn, tn), (-1, hs, fs, ts)):
            q = lambda pr: [(sd*t, z) for t, z in pr][::sd]; r = sd < 0 and ramp
            if low: sweep(g, 'Granite', ss, q([(h, p-.8), (h, -.02)]), wall=True)
            else:
                sweep(g, 'Ashlar', ss, q([(f, p-.8), (f, top-(.0 if r else .16))]), wall=True); sweep(g, 'Granite', ss, q([(f-.05, top-.16), (f-.05, top+.05), (f+.30, top+.05), (f+.30, top-.08)])); sweep(g, 'Pave' if r else 'Bank' if far else 'Soil', ss, q([(f+.30, top+(.0 if r else -.05)), (h, top+(.0 if r else -.05))])); sweep(g, 'Ashlar', ss, q([(h, top-.3), (h, -.02)]), wall=True)
            sweep(g, 'Granite', ss, q([(h-.07, -.10), (h-.07, .14), (h+.36, .14), (h+.36, -.30)]))
        flag = (ss >= FLAG[0]) & (ss <= FLAG[1])
        for sd, f, E in ((1, fn, EN[ss]), (-1, fs, -ES[ss])):
            q = lambda pr, i: [(sd*(t[i] if hasattr(t, '__len__') else t), z[i] if hasattr(z, '__len__') else z) for t, z in pr][::sd]
            for i, j, st in runs(STEP[ss][:-1] | STEP[ss][1:]):
                i = np.arange(i, j+1); s2 = ss[i]; m = 'Pave' if st or (sd > 0 and not far) else 'RedEarth'
                for i2, j2, fl in runs(flag[i][:-1] & flag[i][1:]): k = i[i2:j2+1]; sweep(g, 'Flag' if fl and sd > 0 else m, ss[k], q([(E, p), (f, p)], k))
                if st: T1, T2, T3 = E-TREAD, E-2*TREAD, E-3*TREAD; sweep(g, 'Granite', s2, q([(T3, w-.7), (T3, p-2*RISE), (T2, p-2*RISE), (T2, p-RISE), (T1, p-RISE), (T1, p+.004), (E, p+.004)], i))
                else:
                    sweep(g, 'Granite', s2, q([(E-.22, p-.25), (E-.22, p+.02), (E, p+.02)], i)); T = (TN if sd > 0 else -TS)[ss]-.45; n = 5 if far else 9; pr = []
                    for u in np.linspace(0, 1, n): t = T+(E-.2-T)*u; z = w-.26+(p-w+.24)*(u*u*(3-2*u))**.72+.05*np.sin(ss*1.7+u*9)*np.sin(u*pi)+.04*np.sin(ss*.73+u*5)*np.sin(u*pi); pr.append((t, z))
                    sweep(g, 'Bank', s2, q(pr, i), True)
                    for k, fc in ((i[0], -1), (i[-1], 1)):      # 돌계단과 만나는 끝을 돌로 막는다
                        if 0 < k < len(ss)-1:
                            B = [(sd*t[k], z[k]) for t, z in pr]+[(sd*(E[k]-.2), p[k]+.02), (sd*E[k], p[k]+.02)]; B = B if (sd > 0) == (fc > 0) else B[::-1]; n2 = len(B)
                            part(g, 'Granite').add([w1(ss[k], t, w[k]-.9) for t, z in B]+[w1(ss[k], t, z) for t, z in B], [[v, v+1, v+1+n2, v+n2] for v in range(n2-1)], [(t, w[k]-.9) for t, z in B]+[(t, z) for t, z in B], True)
        U = np.linspace(0, 1, 7 if far else 23); wide = np.convolve(STEP, [1, 1, 1], 'same') > 0; near = wide[ss]; lo, hi = np.where(wide, np.minimum(TS-1.6, ES+3*TREAD-.15), TS-1.6)[ss], np.where(wide, np.maximum(TN+1.6, EN-3*TREAD+.15), TN+1.6)[ss]; pr = []
        for u in U: t = lo+(hi-lo)*u; o = np.maximum(0, np.maximum(t-TN[ss], TS[ss]-t)-.1)*~near; pr.append((t, w-depth(ss, t)-1.2*o))
        sweep(g, 'Bed', ss, pr, True)
    # 막는 면: 화단이 시작되는 곳, 비탈길의 위와 아래, 끝
    for sd in (1, -1): cap('C0', 'Ashlar', 72, sd*(HN[72]-1.15), sd*HN[72], PATH[72]-.5, -1.40, -sd); cap('Far', 'Ashlar', L, sd*14, 0, -9, 0, sd)
    cap('C5', 'Ashlar', 847, -(HS[847]-2.5), -(HS[847]-1.15), PATH[847]-.5, .0, 1); cap('C5', 'Ashlar', 847, -(HS[847]-1.15), -HS[847], -1.6, .0, 1); cap('C5', 'Ashlar', 906, -(HS[906]-1.15), -HS[906], PATH[906]-.5, -1.4, 1)
def rail(name, posts, bars):
    """2m 한 칸: 활처럼 휜 살과 가는 가로대. x는 길 방향, y는 길 바깥쪽"""
    m = Part(name, 'Rail', 'C0'); m.beam((0, .04, 1.18), (2, .04, 1.18), .085, .05)
    for z, d in bars: m.beam((0, d, z), (2, d, z), .026, caps=False)
    for k in posts:
        B = [(2*k, d, z) for d, z in ((0, .13), (-.13, .40), (-.15, .72), (-.07, 1.0), (.04, 1.17))]
        for c, d in zip(B[:-1], B[1:]): m.beam(c, d, .09 if k == 0 else .05, .05 if k == 0 else .035, caps=False)
    return m.mesh()
def rails():
    M = (rail('RailA', (0, .25, .5, .75), ((.28, -.10), (.50, -.15), (.72, -.14), (.94, -.08))), rail('RailB', (0,), ((.6, -.14),)))
    for sd, G in ((1, gaps(1)), (-1, gaps(-1))):
        H = HN if sd > 0 else HS; e = [0.]+[v for a, b in G for v in (a-.1, b+.1)]+[float(L)]
        for a, b in zip(e[::2], e[1::2]):
            if b-a < 1: continue
            n = max(1, round((b-a)/2)); S = np.linspace(a, b, n+1)
            for s, s2 in zip(S[:-1], S[1:]):
                p, q = [np.array(w1(x, sd*(at(H, x)+.15))) for x in ((s, s2) if sd > 0 else (s2, s))]; d = q-p; copies(gname(s), M[s >= FINE], [(tuple(p), (0, 0, float(np.arctan2(d[1], d[0]))), (float(hypot(d[0], d[1]))/2, 1, 1))])
def stairs():
    """길에서 산책로로 내려가는 쇠 계단. 석축에 붙어 있다"""
    out = []
    for sd, s0, d in STAIRS:
        g = gname(s0); H, F = (HN, FN) if sd > 0 else (HS, FS); wd = 1.55; tm = lambda s, o: sd*(at(F, s)-o); m, r, st = part(g, 'Metal'), part(g, 'Rail'), part(g, 'Granite'); z1 = float(at(PATH, s0+d*11)); n = 26; ri = -z1/n; tr = .30; S1 = s0+d*1.6
        def quad(sa, sb, z, o0=0., o1=wd, th=.07, pt=m): pt.add([w1(s, tm(s, o), z-q) for q in (th, 0) for s, o in ((sa, o0), (sb, o0), (sb, o1), (sa, o1))], [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
        quad(s0, S1, .0, -(1.45 if s0 > 72 else .3), wd, .16, st); s, z = S1, 0.
        for i in range(1, n):
            z -= ri; e = s+d*(1.3 if i == n//2 else tr); quad(s, e+d*.02, z, .04, wd-.04, .05, st); s = e
        out.append((sd, s0, S1, s)); mid = S1+d*tr*(n//2-1); zm = -ri*(n//2)
        L1 = [(S1, 0), (mid, zm+ri), (mid+d*1.3, zm), (s, z1+ri)]
        for o in (.06, wd-.06):
            for (a, za), (b, zb) in zip(L1[:-1], L1[1:]): m.beam(w1(a, tm(a, o), za-.16), w1(b, tm(b, o), zb-.16), .07, .28)
        for a, z in ((S1, -.2), (mid+d*.65, zm-.2)):
            m.beam(w1(a, tm(a, wd-.12), z1-.1), w1(a, tm(a, wd-.12), z), .14); m.beam(w1(a, tm(a, .1), z), w1(a, tm(a, wd-.1), z), .12)
        R = [(s0+d*.05, 0)]+L1; o = wd-.05
        for h, t in ((1.05, .055), (.75, .025), (.45, .025)):
            for (a, za), (b, zb) in zip(R[:-1], R[1:]): r.beam(w1(a, tm(a, o), za+h), w1(b, tm(b, o), zb+h), t)
            r.beam(w1(s0+d*.05, tm(s0, o), h), w1(s0+d*.05, tm(s0, -.95), h), t)
        for (a, za), (b, zb) in zip(R[:-1], R[1:]):
            k = max(1, round(abs(b-a)/1.0))
            for i in range(k+1): u = i/k; q = a+(b-a)*u; r.beam(w1(q, tm(q, o), za+(zb-za)*u), w1(q, tm(q, o), za+(zb-za)*u+1.05), .045)
    # 비탈길의 난간
    r = part('C5', 'Rail'); S = np.arange(RAMP[0]-1.5, RAMP[1]-.4, 1.9); T = [-(HS[int(s)]-2.5+.15) if s >= 847 else -(at(HS, s)-2.4) for s in S]
    for h, t in ((1.1, .06), (.75, .028), (.42, .028)):
        for i in range(len(S)-1): r.beam(w1(S[i], T[i], ramp_z(S[i])+h), w1(S[i+1], T[i+1], ramp_z(S[i+1])+h), t)
    for s, t in zip(S, T): r.beam(w1(s, t, ramp_z(s)), w1(s, t, ramp_z(s)+1.1), .05)
    return out
def stones():
    for s, t, a, l, b, h in STONES:
        z = float(at(WATER, s)); o = part(gname(s), 'Granite'); x, y, _ = w1(s, t); c = (h-.55)/2; o.slab((x, y, z+c), (l, b, h+.55), yaw(s)+a, .05)
    for q in RIFFLE:      # 여울보: 물 밖으로 조금 내민 돌들
        n = 30
        for i in range(n):
            t = at(TS, q)+(at(TN, q)-at(TS, q))*(i+rg.random())/n; s = q+rg.normal()*.75; r = .20+.26*rg.random(); lay(gname(s), w1(s, t, float(at(WATER, s))-r*.42+rg.normal()*.05), r, (1.15, .9, .62))
    for s in np.arange(20, FINE, 2.6):      # 물속에 흩어진 돌
        c, h = (at(TN, s)+at(TS, s))/2, (at(TN, s)-at(TS, s))/2; t = c+h*(rg.random()*2-1)*.92; r = .12+.26*rg.random()**2; lay(gname(s), w1(s, t, float(at(WATER, s)-depth(s, t))+r*.15), r, (1.2, .95, .6))
    ok = ~STEP
    for s in np.arange(240, FINE, .62):      # 물가의 자연석
        for sd in (1, -1):
            q = s+rg.random()*.5; i = min(L, int(q))
            if not ok[i] or not ok[min(L, i+2)] or not ok[max(0, i-2)]: continue
            T = at(TN, q) if sd > 0 else -at(TS, q); r = .22+.30*rg.random()**1.5; lay(gname(q), w1(q, sd*(T+rg.normal()*.16), float(at(WATER, q))+.03+r*.12), r, (1.15, .85, .68))
            if rg.random() < .33: r = .25+.2*rg.random(); E = at(EN, q) if sd > 0 else -at(ES, q); lay(gname(q), w1(q, sd*(T+(E-T)*(.35+.4*rg.random())), float(at(WATER, q))+.28), r, (1.15, .85, .68))
    for s in np.arange(FINE+3, L-4, 5.):
        for sd in (1, -1): T = at(TN, s) if sd > 0 else -at(TS, s); r = .35+.3*rg.random(); lay('Far', w1(s+rg.random()*2, sd*T, float(at(WATER, s))+.05), r, (1.6, .9, .7))
LAMPS = []
def lamps():
    """석축 아래쪽의 낮은 등. 약 6m마다"""
    for s in np.arange(9, FINE, 6.):
        for sd, F in ((1, FN), (-1, FS)):
            if any(a-1 < s < b+1 for a, b in (BR['gwangtong'],)) or (sd > 0 and MURAL[0]-1 < s < MURAL[1]+1): continue
            p = w1(s, sd*(at(F, s)-.03), float(at(PATH, s))+.62); a = yaw(s); part(gname(s), 'Dark').box(p, (.34, .10, .24), a); q = w1(s, sd*(at(F, s)-.085), p[2]-.02); part(gname(s), 'Lamp').box(q, (.26, .02, .13), a); LAMPS.append((s, sd))
def build(): body(); rails(); out = stairs(); stones(); lamps(); return out
