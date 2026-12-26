"""청계광장: 바닥, 물길 모형, 나선 탑, 분수 못, 폭포와 팔석담, 광장 계단. 광장에서는 x 동쪽, y 북쪽."""
import numpy as np
from math import pi, sin, cos, atan2
from kit import part, IMG
from shape import *
from canyon import W, w1, lay, LAMPS
YN = lambda x: np.interp(x, [-42, -38, -26, 11, 57, 78], [38, 34, 22, 19, 15.4, 13.8]); YS = lambda x: np.interp(x, [-42, -38, -26, 11, 57, 78], [-16.5, -12, -.6, -4.4, -9.6, -10.85])
yc = lambda x: 4.6+3.2*np.exp(-(np.asarray(x, float)+3.6)/8)+1.3*np.sin(np.asarray(x, float)*.21+.5)+.5*np.sin(np.asarray(x, float)*.53)      # 물길 모형의 가운데
POOL = (64.5, 78.6, -4.1, 8.9); TOWER = (-8., 9.)
def ground():
    p = part('Plaza', 'Pave'); d = part('Plaza', 'Dark'); X = lambda a, b: np.unique(np.r_[np.arange(a, b, 1.), b])
    def strip(a, b, lo, hi, m='Pave'): x = X(a, b); y0, y1 = lo(x), hi(x); P = np.stack([np.column_stack([x, y, 0*x]) for y in (y0, y1)], 1); part('Plaza', m).grid(P, P[:, :, :2])
    c = lambda v: (lambda x: np.full(len(x), float(v))); a, b, y0, y1 = POOL
    strip(-42, -3.6, YS, YN); strip(-3.6, 63, YS, lambda x: yc(x)-.62); strip(-3.6, 63, lambda x: yc(x)+.62, YN); strip(63, a, YS, YN); strip(a, 77.6, YS, c(y0)); strip(a, 77.6, c(y1), YN)
    for x in np.arange(-38, 63, 6.):      # 바닥의 어두운 줄무늬
        lo, hi = float(YS(x))+.05, float(YN(x))-.05
        for u, v in ((lo, float(yc(x))-.66), (float(yc(x))+.66, hi)) if x > -3 else ((lo, hi),): d.box((x, (u+v)/2, .001), (.16, v-u, .006))
    # 물길 모형: 두 턱과 바닥, 22개의 작은 다리
    x = X(-3.6, 63); y = yc(x); g = lambda o, z: np.column_stack([x, y+o, 0*x+z]); part('Plaza', 'Granite').grid(np.stack([g(o, z) for o, z in ((-.62, 0), (-.62, .035), (-.40, .035), (-.40, -.12), (-.30, -.12), (-.30, -.24))], 1)); part('Plaza', 'Granite').grid(np.stack([g(o, z) for o, z in ((.30, -.24), (.30, -.12), (.40, -.12), (.40, .035), (.62, .035), (.62, 0))], 1)); part('Plaza', 'Bed', True).grid(np.stack([g(o, -.22) for o in (-.31, 0, .31)], 1))
    for q in np.linspace(1.5, 61, 22): f = atan2(float(yc(q+.1)-yc(q-.1)), .2); part('Plaza', 'White').slab((q, float(yc(q)), .055), (.20+.12*(int(q*7) % 3), 1.02, .05), f, .012)
def tower():
    """나선 탑: 높이 20m, 지름 6m. 자리와 크기만 맞춘 단순한 나선으로, 실제 작품의 모양이 아니다"""
    cx, cy = TOWER; N, turns, H = 260, 7.5, 20.; V = []; F = []; Zb = lambda u: H*(1-(1-u)**1.18)*.97
    for i in range(N+1):
        u = i/N; a = u*turns*2*pi+.6; r = 2.9*(1-u)**.92+.07; z = Zb(u)+.25; w = .32+1.05*(1-u)
        for dr, dz in ((.0, 0), (.13, 0), (.13-.10*w, w), (-.10*w, w)): V.append((cx+(r+dr)*cos(a), cy+(r+dr)*sin(a), z+dz))
    for i in range(N): F += [[i*4+k, (i+1)*4+k, (i+1)*4+(k+1) % 4, i*4+(k+1) % 4] for k in range(4)]
    part('Tower', 'Spiral', True).add(V, F+[[0, 1, 2, 3], [N*4+3, N*4+2, N*4+1, N*4]])
    part('Tower', 'Steel', True).lathe([(.16, .1), (.09, 14), (.03, H-.35), (.001, H)], 10, (cx, cy, 0))
    for i in range(6, N-20, 13): u = i/N; a = u*turns*2*pi+.6; r = 2.9*(1-u)**.92; z = Zb(u)+.45; part('Tower', 'Steel').beam((cx, cy, z), (cx+r*cos(a), cy+r*sin(a), z), .05)
    part('Tower', 'Dark', True).lathe([(3.7, -.24), (3.7, .24), (4.2, .24), (4.2, .0)], 48, (cx, cy, 0)); part('Tower', 'Dark').lathe([(.001, .03), (3.72, .03)], 48, (cx, cy, 0))
def falls():
    a, b, y0, y1 = POOL; d = part('Falls', 'Dark'); f = FALL; t0, t1 = f['t']; lip, led = f['lip'], f['ledge']; z0 = -5.3
    # 분수 못: 낮은 테두리와 바닥
    for c, s in (((a-.2, (y0+y1)/2, .05), (.4, y1-y0+.8, .42)), (((a+77.6)/2, y0-.2, .05), (77.6-a, .4, .42)), (((a+77.6)/2, y1+.2, .05), (77.6-a, .4, .42))): d.slab(c, s, 0, .03)
    d.add([(a, y0, -.42), (77.7, y0, -.42), (77.7, y1, -.42), (a, y1, -.42)], [[0, 1, 2, 3]], open=True)
    for i in range(9):
        for j in range(3): part('Falls', 'Steel').lathe([(.001, -.10), (.07, -.10), (.09, -.42)], 6, (67+j*2.6, y0+1.1+(y1-y0-2.2)*i/8, 0))
    # 머리벽
    B = lambda s0, s1, t0, t1, z0, z1, m='Dark', p=None: (p or part('Falls', m)).add([w1(s, t, z) for z in (z0, z1) for s, t in ((s0, t0), (s1, t0), (s1, t1), (s0, t1))], [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
    B(-.5, .0, -12.4, t0, z0, -.01, 'Granite'); B(-.5, 0, t1, 12.4, z0, -.01, 'Granite'); B(-.5, .28, t0, t1, z0, lip, 'Dark'); B(.2, 1.2, t0, t1, z0, lip-.02, 'Dark'); B(1.1, f['s'], t0, t1, z0, led, 'Dark')
    for t in (t0, t1): B(-.05, f['s']+.35, t-.22, t+.22, z0, .12)
    for t in np.linspace(t0+2.2, t1-2.2, 4):      # 네모 돌: 새로 그린 단순한 무늬
        B(1.55, 2.5, t-.48, t+.48, led-.02, .02); r = part('Falls', 'Steel', True); q = lambda u, v: w1(2.51, t+u, led+.5+v); r.tube([q(u, v) for u, v in ((-.36, -.34), (.36, -.34), (.36, .34), (-.36, .34))], .022, 4, close=True); [r.tube([q(f*(.15-.12*(1-i/15)*cos(i*.62)), .06*f+.13*(1-i/15)*sin(i*.62)) for i in range(14)], .018, 5) for f in (1, -1)]; r.tube([q(-.28+.56*i/12, -.25+.03*sin(i*1.05)) for i in range(13)], .016, 5)
    S = part('Falls', 'Granite')      # 광장 계단: 스물다섯 단, 가운데에 참
    n, r0, r1 = 25, 8.35, 11.85; s, z = .1, 0.; ri = -float(at(PATH, 10))/n; M = part('Falls', 'Rail'); L1 = [(0., 0.)]
    for i in range(n): z -= ri; e = s+(1.4 if i == 12 else .31); (B(s, e+.02, r0, r1, z0, z, 'Granite') if i < n-1 else None); L1 += [(s, z+ri), (e, z)] if i in (0, 12, 13, n-1) else []; s = e
    end = s; L2 = [(0, 0), (.1+12*.31, -12*ri), (.1+12*.31+1.4, -13*ri), (end, -n*ri)]; B(-.05, end+.3, r0-.3, r0, z0, -4.4, 'Granite')
    for t in (r0-.12, (r0+r1)/2):
        for h, w in ((1.0, .055), (.7, .03), (.4, .03)): M.line([w1(q, t, z+h) for q, z in L2], w)
        for (a1, za), (b1, zb) in zip(L2[:-1], L2[1:]):
            for u in np.linspace(0, 1, max(2, round((b1-a1)/1.1)+1)): q, z = a1+(b1-a1)*u, za+(zb-za)*u; M.beam(w1(q, t, z-.05), w1(q, t, z+1.0), .05)
    for t in (r0-.15,): part('Falls', 'Granite').add([w1(q, tt, zz) for tt in (r0-.3, r0) for q, zz in ((0, -5), (end, -5), (end, L2[3][1]+.05), (L2[2][0], L2[2][1]+.05), (L2[1][0], L2[1][1]+.05), (0, .05))], [[5, 4, 3, 2, 1, 0], [6, 7, 8, 9, 10, 11]]+[[i, (i+1) % 6, (i+1) % 6+6, i+6] for i in range(6)])
    G = [(-11.7, t0-.3), (t1+.3, r0-.35)]      # 머리벽 위의 난간
    for u, v in G:
        k = max(1, round((v-u)/1.5)); T = np.linspace(u, v, k+1); [M.line([w1(-.2, t, h) for t in T], w) for h, w in ((1.1, .07), (.8, .03), (.5, .03), (.2, .03))]; [M.beam(w1(-.2, t, 0), w1(-.2, t, 1.1), .07) for t in T]
    # 팔석담: 여덟 고장에서 온 돌이라는 이야기를 따라 돌 여덟 개
    for i, (s, t) in enumerate(((6.2, -4.1), (7.6, 5.9), (8.2, -1.2), (9.6, 3.2), (11.4, -3.6), (12.6, 4.9), (13.6, .4), (16.6, -4.6))): lay('Falls', w1(s, t, float(at(WATER, s))-.02), .62+.12*(i % 3), (1.1, .9, .72))
    return end
def screen():
    """삼각동 벽천: 석축 안쪽의 검은 판과 물받이"""
    a, b = SCREEN; g = 'C2'; z = float(at(PATH, a)); d = part(g, 'Dark'); f = lambda s, o, z: w1(s, -(at(FS, s)-o), z); q = [f(s, o, h) for h in (z+.2, -1.62) for s, o in ((a, -.1), (b, -.1), (b, .10), (a, .10))]; F = [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]; d.add(q, F); d.add([f(s, o, h) for h in (z-.1, z+.34) for s, o in ((a-.3, .75), (b+.3, .75), (b+.3, .95), (a-.3, .95))], F); d.add([f(s, o, h) for h in (z-.1, z+.12) for s, o in ((a-.3, 0), (b+.3, 0), (b+.3, .8), (a-.3, .8))], F)
    for s in (a-.2, b+.2): d.add([f(s+u, o, h) for h in (z-.1, z+.34) for u, o in ((-.1, 0), (.1, 0), (.1, .95), (-.1, .95))], F); part(g, 'Granite').add([f(s+u, o, h) for h in (z, -1.45) for u, o in ((-.18, -.1), (.18, -.1), (.18, .2), (-.18, .2))], F)
def build(): ground(); tower(); e = falls(); screen(); return e
