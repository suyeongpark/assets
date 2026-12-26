"""대조사전과 설법보전의 안. 상은 새로 디자인했다: 대조사전의 상은 얼굴을 새기지 않은 조사 모습이고, 설법보전의 세 불상은 불국사 모델(../bulguksa/figures.py)이 전통 좌불 양식으로 빚는 거리 함수 코드를 불러 쓴다"""
import os, sys
sys.path.append(os.path.dirname(os.path.abspath(__file__))+'/../bulguksa'); import figures as fig
import bpy
from yard import *
def shrink(V, F, tris):
    me = bpy.data.meshes.new('t'); me.from_pydata(np.asarray(V).tolist(), [], np.asarray(F).tolist()); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris/(len(F)*2)); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); W = np.array([v.co[:] for v in e.vertices]); T = [list(t.vertices) for t in e.loop_triangles]; bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return W, T
def sculpt(g, parts, at, s, k=1., flip=False):      # 빚은 것은 앞이 -y 이므로 돌려서 +y 를 보게 한다
    for n, V, F, c, tris, *u in parts:
        W, T = shrink(V, F, tris*k); W = W*[-1, -1, 1]; W = W*s+np.array(at); gold = n in ('Gold', 'Face'); g.add('Gilt' if gold else 'Deco', W, T, uvc('gold' if gold else 'dark' if c[0] < .1 else 'maroon'), True)
def josa(h=.0055):      # 조사상: 가사를 걸치고 앉은 모습. 얼굴은 매끈한 윤곽만 둔다(특정 인물을 닮지 않게)
    A_ = fig.A; ss, smin, smax, rc, ell = fig.ss, fig.smin, fig.smax, fig.rc, fig.ell
    def body(P):
        x, y, z = P.T; nz = fig.wob(P); d = fig.seated_body(P); Q = np.stack([np.abs(x), y, z], 1); d = smin(d, smin(rc(Q, (.216, .012, .54), (.275, -.05, .30), .068, .062), rc(Q, (.275, -.05, .30), (.06, -.235, .235), .064, .045), .03), .05); fan = np.arctan2(x-.17, .74-z); t = .014+.006*fig.ridge(fan/.13+.12*nz, 2.); lg = fig.legs(P)-.012-.006*fig.ridge(np.hypot(x*.62, z-.33)/.055+.15*nz, 1.8); r = smin(d-t, lg, .05); v = np.abs(x)-.30*(z-.50); r = np.where((y < -.02) & (z > .5) & (v < 0), r+.012, r); return smax(r, -z, .008)
    def head(P): x, y, z = P.T; Q = np.stack([np.abs(x), y, z], 1); d = ell(P, (0, -.012, .800), (.090, .102, .124)); d = smin(d, rc(P, (0, .01, .60), (0, 0, .72), .055, .05), .03); d = smin(d, ell(Q, (.091, .004, .790), (.012, .02, .038)), .01); d = smin(d, ell(P, (0, -.104, .782), (.011, .012, .020)), .02); return smin(d, ell(Q, (.034, -.088, .80), (.024, .012, .010)), .02)
    def hands(P): return smin(ell(P, (0, -.255, .225), (.075, .040, .030)), rc(P, (-.03, -.262, .245), (.03, -.262, .245), .012, .012), .02)
    B = lambda f, lo, hi, t: ('Gold', *fig.mesh(f, lo, hi, h if t > 4000 else h*.7), (1, 1, 1), t); return [B(body, (-.44, -.40, -.02), (.44, .24, .74), 15000), B(head, (-.12, -.14, .56), (.12, .12, .94), 3600), B(hands, (-.12, -.32, .16), (.12, -.18, .28), 1200)]
def altar(g, w, y0, y1, z, h, front='altar'):      # 불단: 앞판의 꽃 그림과 금빛 테
    n = max(1, round(w/3.4)); g.box((-w/2, y0, z), (w/2, y1, z+h), 'wine', '-z +y'); [g.quad('Deco', [(-w/2+w*(i+1)/n, y1+.01, z), (-w/2+w*i/n, y1+.01, z), (-w/2+w*i/n, y1+.01, z+h), (-w/2+w*(i+1)/n, y1+.01, z+h)], uvr(front)) for i in range(n)]; g.box((-w/2-.08, y0, z+h), (w/2+.08, y1+.08, z+h+.09), 'gold')
def tile(g, x0, x1, y0, y1, z, tex, s, up=True):
    nx, ny = max(1, round((x1-x0)/s)), max(1, round((y1-y0)/s)); X, Y = np.linspace(x0, x1, nx+1), np.linspace(y0, y1, ny+1)
    for a, b in zip(X, X[1:]):
        for c, d in zip(Y, Y[1:]): p = [(a, c, z), (b, c, z), (b, d, z), (a, d, z)]; g.quad('Deco', p if up else p[::-1], uvr(tex) if up else uvr(tex)[::-1])
def candle(g, x, y, z, s=1.): g.lathe([(.10*s, z), (.05*s, z+.05), (.03*s, z+.3*s), (.09*s, z+.34*s)], 8, (x, y), 'gold'); g.lathe([(.035*s, z+.34*s), (.03*s, z+.62*s), (0, z+.63*s)], 7, (x, y), 'paper'); g.lathe([(0, z+.63*s), (.022*s, z+.69*s), (0, z+.80*s)], 6, (x, y), 'cream', m='Lamp')
def flowers(g, x, y, z, s, seed):
    r = np.random.default_rng(seed); g.lathe([(.12*s, z), (.20*s, z+.16*s), (.13*s, z+.38*s), (.17*s, z+.44*s)], 9, (x, y), 'stone')
    for i in range(26): a, p = r.random()*6.28, r.random()**.5; q = (x+cos(a)*p*.42*s, y+sin(a)*p*.42*s, z+(.62+.55*(1-p*p)+.1*r.random())*s); t = .09*s; c = ('pink', 'white', 'lotus', 'ochre')[r.integers(4)]; g.c(c, [(q[0]-t, q[1], q[2]), (q[0], q[1]-t, q[2]), (q[0]+t, q[1], q[2]), (q[0], q[1]+t, q[2]), (q[0], q[1], q[2]+t*.7), (q[0], q[1], q[2]-t*.7)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [1, 0, 5], [2, 1, 5], [3, 2, 5], [0, 3, 5]]); i % 3 == 0 and g.bar((x, y, z+.4*s), q, .012, .012, 'leaf')
def canopy(g, x, y, z, w, d):      # 닫집: 겹처마의 작은 지붕과 늘어진 금빛 장식
    tile(g, x-w/2-.3, x+w/2+.3, y-d/2, y+d/2+.3, z-.01, 'gceil', .8, False)
    for k in range(3): q = k*.16; g.box((x-w/2-.35+q, y-d/2, z+k*.30), (x+w/2+.35-q, y+d/2+.35-q, z+k*.30+.12), 'gold'); g.box((x-w/2-.25+q, y-d/2, z+k*.30+.12), (x+w/2+.25-q, y+d/2+.25-q, z+k*.30+.30), 'wine'); n = round(w/.42); [g.lathe([(.0, 0), (.0, 0)], 3) if 0 else silhouette(g, [(0, 0), (.14, .02), (.20, .15), (.10, .22), (0, .22)], (x-w/2-.2+q+(w+.4-2*q)*(i+.5)/n, y+d/2+.22-q, z+k*.30+.10), (0, 1), .10, 'goldd', side='gold') for i in range(n)]
    n = round(w/.34); [g.c('gold' if i % 2 else 'verm', [(x-w/2+w*i/n, y+d/2+.33, z), (x-w/2+w*(i+1)/n, y+d/2+.33, z), (x-w/2+w*(i+.5)/n, y+d/2+.33, z-.42)], [[1, 0, 2], [0, 1, 2]]) for i in range(n)]
def cushion(c=0): g = Geo(); g.lathe([(.36, 0), (.40, .04), (.36, .09), (.0, .10)], 4, col=('gray', 'maroon')[c], smooth=False); return g
def room_walls(g, l, w, z0, zt, front, tex, dado='wallg'):      # 바깥벽의 안쪽 면. front: 앞면에서 비워 둘 구간
    for k, (L, D) in enumerate(((l, w/2), (w, l/2), (l, w/2), (w, l/2))):
        s = Geo(); n = round(L/2.3); U = np.linspace(-L/2, L/2, n+1)
        for i, (a, b) in enumerate(zip(U, U[1:])):
            m = (a+b)/2; hole = k == 0 and any(p < m < q for p, q in front); y = D-.24
            for tz, a0, a1 in ((dado, z0, z0+1.0), (tex[(i+k) % len(tex)], z0+1.0, 3.9), ('mural5', 3.9, zt)):
                if hole and a0 < 3.8: continue
                s.quad('Deco', [(a, y, a0), (b, y, a0), (b, y, a1), (a, y, a1)], uvr(tz))
        s.box((-L/2, D-.36, z0), (L/2, D-.22, z0+.12), 'wine', '-x +x +y -z') if k else None; s.box((-L/2, D-.34, 3.82), (L/2, D-.22, 3.98), 'goldd', '-x +x +y'); g.merge(s, rz=k*pi/2)
def daejo_in(S):
    c0 = S.b['daejo']; c = S.chunk('in_daejo', *c0['at'][:3], c0['at'][3]); c['r'] = 12; g = c['body']; id = 'in_daejo'; l, w, Fl = 18.6, 14.4, .4; l2, w2, l3, w3 = 14.0, 10.0, 10.8, 7.0
    tile(g, -l/2, l/2, -w/2, w/2, Fl+.02, 'maru', 1.6); room_walls(g, l, w, Fl, 6.4, [(-5.6, 5.6)], ('wallw', 'mural0', 'wallw', 'mural1'))
    [g.box((x-.06, w/2-.36, Fl), (x+.06, w/2-.2, 3.9), 'goldd') for x in (-5.58, -1.86, 1.86, 5.58)]; [g.quad('Deco', [(a, w/2-.24, Fl), (b, w/2-.24, Fl), (b, w/2-.24, 3.9), (a, w/2-.24, 3.9)], uvr('doorg')) for s in (-1, 1) for a, b in [(s*3.72-1.75+i*.875, s*3.72-1.75+(i+1)*.875) for i in range(4)]]
    P = [(x, y) for x in (-7.0, -3.5, 3.5, 7.0) for y in (-5.0, 5.0)]+[(s*7.0, y) for s in (-1, 1) for y in (-1.67, 1.67)]
    for x, y in P: g.lathe([(.40, Fl), (.40, 6.3)], 14, (x, y), uv='gcol'); g.lathe([(.40, 6.3), (.40, 11.4)], 14, (x, y), 'red'); g.lathe([(.62, Fl), (.62, Fl+.16), (.44, Fl+.30)], 14, (x, y), 'stone')
    for a, L, D in ((0, 14., 5.), (pi/2, 10., 7.), (pi, 14., 5.), (-pi/2, 10., 7.)):      # 고주 위의 보와 공포 띠, 위층 창
        s = Geo(); n = round(L/3.4); U = np.linspace(-L/2, L/2, n+1); [s.bar((p, D, 6.1), (q, D, 6.1), .5, .7, 'maroon', uv='gbeam') for p, q in zip(U, U[1:])]
        for p, q in zip(U, U[1:]): [s.quad('Deco', [(p, D-.05, z0), (q, D-.05, z0), (q, D-.05-o, z1), (p, D-.05-o, z1)], uvr(t)) for z0, z1, o, t in ((6.45, 7.6, .5, 'ggongpo'), (7.6, 8.4, 0, 'gbeam2'), (8.4, 9.8, 0, 'winl'), (9.8, 11.4, .7, 'ggongpo'))]
        g.merge(s, rz=a)
    for a, L, D in ((0, 11.2, 3.7), (pi/2, 7.4, 5.6), (pi, 11.2, 3.7), (-pi/2, 7.4, 5.6)):
        s = Geo(); [s.quad('Deco', [(-L/2+L*i/3, D, z0), (-L/2+L*(i+1)/3, D, z0), (-L/2+L*(i+1)/3, D-o, z1), (-L/2+L*i/3, D-o, z1)], uvr(t)) for i in range(3) for z0, z1, o, t in ((11.3, 12.1, 0, 'gbeam'), (12.1, 13.4, .5, 'ggongpo'), (13.4, 14.6, 0, 'winl'))]; s.quad('Deco', [(-L/2-1.4, D+1.3, 11.4), (L/2+1.4, D+1.3, 11.4), (L/2, D, 11.4), (-L/2, D, 11.4)][::-1], uvr('gbeam2')); g.merge(s, rz=a)
    tile(g, -5.6, 5.6, -3.7, 3.7, 14.6, 'gceil', 1.24, False)      # 가장 높은 천장
    for x0, x1, y0, y1 in ((-9.3, 9.3, 5., 7.2), (-9.3, 9.3, -7.2, -5.), (-9.3, -7., -5., 5.), (7., 9.3, -5., 5.)): tile(g, x0, x1, y0, y1, 6.42, 'gceil', 1.15, False)
    y = -3.2; altar(g, 12.6, -4.9, -.9, Fl, 1.25); altar(g, 7.6, -4.9, -1.9, Fl+1.34, .8); b = Fl+2.23; g.quad('Deco', [(2.9, -4.55, b), (-2.9, -4.55, b), (-2.9, -4.55, b+5.6), (2.9, -4.55, b+5.6)], uvr('tangka')); [g.box((s*3.0-.12, -4.7, b), (s*3.0+.12, -4.45, b+5.7), 'gold') for s in (-1, 1)]; g.box((-3.1, -4.7, b+5.6), (3.1, -4.45, b+5.8), 'gold'); [g.quad('Deco', [(s*5.0+1.6, -4.6, b-.9), (s*5.0-1.6, -4.6, b-.9), (s*5.0-1.6, -4.6, b+3.2), (s*5.0+1.6, -4.6, b+3.2)], uvr(f'mural{1 if s > 0 else 0}')) for s in (-1, 1)]
    q = Geo(); lotus(q, 0, 1.75, .32, 20, 'Gilt', up=False); lotus(q, .32, 1.8, .42, 22, 'Gilt'); g.merge(q, 0, y, b); sculpt(g, josa(), (0, y-.15, b+.74), 3.9); canopy(g, 0, -3.1, b+6.0, 6.2, 2.6)
    for s in (-1, 1): [candle(g, s*x, -1.25+.2*(i % 2), Fl+1.34, 1.2) for i, x in enumerate((1.0, 2.2, 4.4, 5.6))]; flowers(g, s*3.2, -1.35, Fl+1.34, 1.1, 3+s); flowers(g, s*3.0, -2.4, b, 1.2, 7+s); flowers(g, s*5.4, -2.6, Fl+1.34, 1.5, 11+s)
    g.box((-1.5, .3, Fl), (1.5, 1.1, Fl+.95), 'wine', '-z'); g.quad('Deco', [(1.45, 1.11, Fl+.1), (-1.45, 1.11, Fl+.1), (-1.45, 1.11, Fl+.85), (1.45, 1.11, Fl+.85)], uvr('altar', 0, 0, .75, 1)); g.box((-1.6, .22, Fl+.95), (1.6, 1.18, Fl+1.03), 'gold'); q = Geo(); q.lathe([(.12, 0), (.24, .08), (.26, .2), (.2, .26), (0, .24)], 12, col='brass'); g.merge(q, 0, .7, Fl+1.03); [candle(g, s*1.2, .7, Fl+1.03, 1.1) for s in (-1, 1)]
    for i in range(6): [S.put(id, 'cushion0' if (i+j) % 3 else 'cushion1', *place(c, ((i-2.5)*1.25, 2.4+j*1.1, Fl+.03), pi/4)[:4]) for j in range(3)]
    for i in range(12): [S.put(id, 'lantern', *place(c, (-6.6+i*1.2, y_, 5.85))[:4], .9) for y_ in (5.7, 6.5)]
    for s in (-1, 1): [S.put(id, 'lantern', *place(c, (s*x, -4.2+j*1.15, 5.85))[:4], .9) for j in range(8) for x in (7.8, 8.6)]
    S.solid += [('daejo', (-l/2-.5, -2.0), (w/2-.4, w/2+.5), -1, 5), ('daejo', (2.0, l/2+.5), (w/2-.4, w/2+.5), -1, 5), ('daejo', (-l/2-.5, l/2+.5), (-w/2-.5, -w/2+.4), -1, 9), ('daejo', (-l/2-.5, -l/2+.4), (-w/2, w/2), -1, 9), ('daejo', (l/2-.4, l/2+.5), (-w/2, w/2), -1, 9), ('daejo', (-6.4, 6.4), (-5, -.8), -1, 12), ('daejo', (-1.6, 1.6), (.2, 1.2), -1, 1.4)]
def seolbeop_in(S):
    c0 = S.b['seolbeop']; c = S.chunk('in_seolbeop', *c0['at'][:3], c0['at'][3]); c['r'] = 18; g = c['body']; id = 'in_seolbeop'; l, w, Fl, hc = 32.2, 16.2, .35, 5.3; b7 = l/7
    tile(g, -l/2, l/2, -w/2, w/2, Fl+.02, 'maru', 1.8); X = np.linspace(-l/2, l/2, 8); room_walls(g, l, w, Fl, hc, [(X[j], X[j+1]) for j in (1, 3, 5)], ('wallw', 'mural2', 'wallw', 'mural0'))
    zc = 7.2; IY = (-4.1, 4.1)
    for x in X[1:-1]:
        for y in IY: g.lathe([(.36, Fl), (.36, zc)], 12, (x, y), uv='gcol' if y < 0 else None, col='red'); g.lathe([(.55, Fl), (.55, Fl+.1), (.4, Fl+.24)], 12, (x, y), 'stone')
        g.bar((x, -4.1, 6.7), (x, 4.1, 6.7), .46, .7, 'turq', uv='beam'); [g.bar((x, s*4.1, 5.2), (x, s*w/2, 5.2), .38, .5, 'turq', uv='beam2') for s in (-1, 1)]
    for y in IY: [g.bar((p, y, 6.4), (q, y, 6.4), .4, .6, 'turq', uv='beam') for p, q in zip(X, X[1:])]; s = -1 if y > 0 else 1; [g.quad('Deco', [(p, y+s*.02, 6.7), (q, y+s*.02, 6.7), (q, y+s*.4, 7.6), (p, y+s*.4, 7.6)][::s], uvr('gongpo')[::1] if s > 0 else uvr('gongpo')[::-1]) for p, q in zip(X, X[1:])]
    tile(g, -l/2, l/2, -4.1, 4.1, 7.6, 'ceil', 1.02, False); [tile(g, -l/2, l/2, a, b, 5.75, 'ceil', 1.0, False) for a, b in ((-w/2, -4.1), (4.1, w/2))]; [g.box((-l/2, y-.05, 5.7), (l/2, y+.05, 6.2), 'verm') for y in IY]
    y1 = -4.3; altar(g, 20.5, -7.4, y1, Fl, 1.35); altar(g, 14.5, -7.4, y1-1.1, Fl+1.44, .55); b = Fl+2.08; B = fig.buddha('S', .0050); D = fig.buddha('A', .0050)
    for i, (x, s, F) in enumerate(((0, 3.0, B), (-4.4, 2.6, D), (4.4, 2.6, D))):
        q = Geo(); lotus(q, 0, 1.30*s/3, .22, 16, 'Gilt', up=False); lotus(q, .22, 1.34*s/3, .30, 18, 'Gilt'); g.merge(q, x, -6.3, b); sculpt(g, F, (x, -6.35, b+.5), s*.98, .42); ww = 1.7; g.quad('Deco', [(x+ww, -7.45, b), (x-ww, -7.45, b), (x-ww, -7.45, 6.9), (x+ww, -7.45, 6.9)], uvr('tangka'))
    [g.quad('Deco', [(s*8.8+1.9, -7.7, 1.6), (s*8.8-1.9, -7.7, 1.6), (s*8.8-1.9, -7.7, 5.2), (s*8.8+1.9, -7.7, 5.2)], uvr(f'mural{0 if s < 0 else 1}')) for s in (-1, 1)]; g.box((-7.6, -7.9, 6.9), (7.6, -4.4, 7.05), 'gold') if 0 else None; canopy(g, 0, -6.4, 5.95, 3.6, 2.0)
    for s in (-1, 1): [candle(g, s*x, y1-.35, Fl+1.44, 1.15) for x in (1.1, 2.6, 5.4, 7.2, 9.0)]; [flowers(g, s*x, y1-.45, Fl+1.44, t, int(x*7+s)) for x, t in ((1.9, .9), (6.3, 1.1), (8.2, 1.2))]
    g.box((-1.9, -2.6, Fl), (1.9, -1.6, Fl+.9), 'wine', '-z'); g.quad('Deco', [(1.85, -1.59, Fl+.08), (-1.85, -1.59, Fl+.08), (-1.85, -1.59, Fl+.82), (1.85, -1.59, Fl+.82)], uvr('altar')); g.box((-2.0, -2.7, Fl+.9), (2.0, -1.5, Fl+.98), 'gold'); [candle(g, s*1.5, -2.1, Fl+.98, 1.1) for s in (-1, 1)]; q = Geo(); q.lathe([(.14, 0), (.27, .09), (.29, .22), (.22, .3), (0, .27)], 12, col='brass'); g.merge(q, 0, -2.1, Fl+.98)
    for i in range(18): [S.put(id, 'cushion0' if (i*7+j*3) % 5 else 'cushion1', *place(c, ((i-8.5)*1.5, -.4+j*1.25, Fl+.03), pi/4)[:4]) for j in range(6) if abs(i-8.5) > .9 or j > 0]
    for i in range(26): [S.put(id, 'lantern', *place(c, (-14.4+i*1.15, y_, 5.5))[:4], .95) for y_ in (4.9, 5.8, 6.7)]; [S.put(id, 'lantern', *place(c, (-14.4+i*1.15, y_, 7.2))[:4], .95) for y_ in (-1.5, -.3, .9, 2.1, 3.3)]
    S.solid += [('seolbeop', (-l/2-.5, X[1]), (w/2-.4, w/2+.5), -1, 5), ('seolbeop', (X[2], X[3]), (w/2-.4, w/2+.5), -1, 5), ('seolbeop', (X[4], X[5]), (w/2-.4, w/2+.5), -1, 5), ('seolbeop', (X[6], l/2+.5), (w/2-.4, w/2+.5), -1, 5), ('seolbeop', (-l/2-.5, l/2+.5), (-w/2-.5, -w/2+.4), -1, 9), ('seolbeop', (-l/2-.5, -l/2+.4), (-w/2, w/2), -1, 9), ('seolbeop', (l/2-.4, l/2+.5), (-w/2, w/2), -1, 9), ('seolbeop', (-10.4, 10.4), (-8, y1+.1), -1, 9), ('seolbeop', (-2, 2), (-2.7, -1.5), -1, 1.4)]
