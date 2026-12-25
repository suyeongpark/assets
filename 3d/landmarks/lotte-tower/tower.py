"""롯데월드타워 모델. 단위 m, 땅이 z=0, 타워 중심이 원점. +x 동쪽, +y 북쪽(잠실역 사거리는 북서쪽, 석촌호수는 남쪽).
  python tower.py [출력 폴더]   -> lotte_tower.blend / .glb / .usdz, 미리보기 그림
빠른 확인: PREVIEW=day|night|lantern|base|all (한 장만), SCALE=50, SAMPLES=16, EXPORT=0
층마다의 평면 크기는 OpenStreetMap의 층별 외곽선에서, 높이에 따른 폭은 사진의 윤곽에서 쟀다. README 참고."""
import bpy, bmesh, sys, os, time, json, numpy as np
from math import pi, cos, sin, hypot, radians, sqrt
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else HERE)
ONLY, SCALE, SAMPLES, EXPORT = os.environ.get('PREVIEW', 'all'), int(os.environ.get('SCALE', 100)), int(os.environ.get('SAMPLES', 96)), os.environ.get('EXPORT', '1') == '1'
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
def col(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
TOWER, AROUND = col('Tower'), col('Surroundings'); MAT = {}
def mat(n, c, metal=0., rough=.6, emit=None):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0
    MAT[n] = m; return m
for a in [('Glass', (.30, .38, .45), .75, .12), ('SeamGlass', (.08, .11, .13), .6, .12), ('LobbyGlass', (.36, .37, .33), .55, .15), ('Fin', (.80, .81, .82), .25, .35), ('Spandrel', (.50, .55, .60), .4, .35), ('Panel', (.74, .75, .76), .25, .4), ('Louver', (.09, .10, .10), .2, .6),
          ('Filigree', (.82, .82, .80), .2, .45), ('Diagrid', (.86, .87, .88), .2, .4), ('SeamLED', (.9, .9, .9), 0, .4), ('Core', (.40, .41, .42), 0, .8), ('Deck', (.45, .45, .44), 0, .8), ('PodGlass', (.22, .32, .40), .6, .1), ('Beacon', (.7, .05, .03), 0, .4), ('Dark', (.05, .05, .055), .2, .6),
          ('Canopy', (.80, .79, .76), .1, .5), ('ShopGlass', (.20, .22, .22), .3, .15), ('MallWhite', (.78, .78, .77), .05, .5), ('MallRelief', (.80, .80, .79), .05, .5), ('MallGlass', (.07, .10, .11), .5, .12), ('MallTop', (.84, .84, .83), .05, .45), ('MallSilver', (.56, .57, .59), .45, .4),
          ('Shingle', (.76, .77, .77), .2, .45), ('MallGold', (.42, .32, .19), .3, .5), ('MallTeal', (.24, .36, .38), .45, .2), ('MallGrey', (.36, .37, .40), .2, .5), ('RoofGarden', (.14, .20, .08), 0, .95), ('Roof', (.42, .42, .40), 0, .9), ('Skylight', (.34, .46, .50), .4, .15), ('Rim', (.85, .85, .84), .1, .4)]: mat(*a)

class Part:
    """이름이 같은 부재를 재질별로 모아 메시 하나로 만든다."""
    def __init__(s, name): s.n, s.v, s.f, s.mi, s.sm, s.mats, s.k = name, [], [], [], [], [], 0
    def add(s, m, v, f, smooth=False):
        if m not in s.mats: s.mats.append(m)
        k = s.k; s.v.append(np.asarray(v, float).reshape(-1, 3)); s.k += len(s.v[-1]); s.f += [[i+k for i in q] for q in f]; s.mi += [s.mats.index(m)]*len(f); s.sm += [smooth]*len(f); return s
    def grid(s, m, P, smooth=True, flip=False):
        """P[i][j] 점 격자를 면으로 잇는다"""
        P = np.asarray(P, float); a, b = P.shape[:2]; F = [[i*b+j, i*b+j+1, (i+1)*b+j+1, (i+1)*b+j] for i in range(a-1) for j in range(b-1)]; return s.add(m, P.reshape(-1, 3), [f[::-1] for f in F] if flip else F, smooth)
    def beam(s, m, p, q, w, h=None):
        p, q = np.array(p, float), np.array(q, float); d = q-p; d /= np.linalg.norm(d); u = np.cross(d, (0, 0, 1) if abs(d[2]) < .98 else (1, 0, 0)); u /= np.linalg.norm(u); t = np.cross(u, d); h = h or w; r = [u*a*w/2+t*b*h/2 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        return s.add(m, [p+c for c in r]+[q+c for c in r], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [3, 2, 1, 0], [4, 5, 6, 7]])
    def prism(s, m, poly, z0, z1, top=None, wall=True):
        """평면 다각형(반시계)을 세운다. top: 지붕 재질"""
        P = [tuple(p) for p in poly]; A = sum(P[i][0]*P[(i+1) % len(P)][1]-P[(i+1) % len(P)][0]*P[i][1] for i in range(len(P))); P = P if A > 0 else P[::-1]; n = len(P); V = [(*p, z0) for p in P]+[(*p, z1) for p in P]
        if wall: s.add(m, V, [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)])
        return s.add(top or m, V, [list(range(n, 2*n)), list(range(n))[::-1]])
    def mesh(s, fix=False):
        m = bpy.data.meshes.new(s.n); m.from_pydata(np.concatenate(s.v).tolist(), [], s.f)
        for n in s.mats: m.materials.append(MAT[n])
        m.polygons.foreach_set('material_index', s.mi); m.polygons.foreach_set('use_smooth', s.sm)
        if fix: b = bmesh.new(); b.from_mesh(m); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); b.free()
        m.update(); return m
def place(name, mesh, c=TOWER): o = bpy.data.objects.new(name, mesh); c.objects.link(o); return o

# ── 외형 ─────────────────────────────────────────────────────────────
# 평면은 모서리 둘(서북서, 동남동)이 세로로 갈라지고 나머지 둘이 둥근 네모다. u: 틈이 있는 대각선, v: 둥근 모서리의 대각선
H = 555.; A = radians(-22.); CA, SA = cos(A), sin(A)                 # u축은 동쪽에서 남쪽으로 22도
def smooth_table(T):
    """높이별 값을 매끄럽게 잇는다(단조 3차 보간)"""
    x, y = np.array(T, float).T; h, d = np.diff(x), np.diff(y)/np.diff(x); m = np.concatenate([[d[0]], [0 if a*b <= 0 else 3*(h0+h1)/((2*h1+h0)/a+(h1+2*h0)/b) for a, b, h0, h1 in zip(d[:-1], d[1:], h[:-1], h[1:])], [d[-1]]])
    def f(z): i = int(np.clip(np.searchsorted(x, z)-1, 0, len(h)-1)); t = (z-x[i])/h[i]; return float(y[i]*(1+2*t)*(1-t)**2+m[i]*h[i]*t*(1-t)**2+y[i+1]*t*t*(3-2*t)+m[i+1]*h[i]*t*t*(t-1))
    return f
U = smooth_table([(0, 46.6), (60, 46.9), (120, 46.8), (178, 45.3), (209, 43.4), (263, 39.6), (318, 34.8), (358, 30.8), (409, 25.2), (438, 21.8), (478, 17.4), (500, 15.2), (528, 11.8), (555, 8.8)])      # 갈라진 모서리까지
V = smooth_table([(0, 41.4), (120, 41.5), (178, 40.9), (209, 39.9), (263, 37.4), (332, 32.7), (358, 30.7), (409, 25.9), (438, 22.9), (478, 18.9), (500, 17.0), (528, 15.3), (555, 14.0)])                    # 둥근 모서리까지
G = smooth_table([(0, .8), (100, 1.5), (178, 2.5), (209, 2.8), (332, 3.8), (438, 4.7), (500, 5.2), (555, 5.6)])                                                                                            # 틈의 반폭
REC = smooth_table([(0, 2.6), (100, 3.6), (178, 4.1), (438, 4.6), (555, 4.8)])                                                                                                                           # 틈의 깊이
CV = np.array([(0, 1), (.059, .931), (.160, .863), (.260, .799), (.350, .733), (.434, .671), (.510, .626), (.583, .5705), (.650, .491+.02), (.708, .450), (.760, .396), (.818, .341), (.874, .2825), (.927, .219), (.968, .150), (.992, .0765), (1, 0)])
def curve(z, n=240):
    """한쪽 껍질의 외곽선을 틈에서 틈까지 고르게 나눈 점들 (u, v)"""
    a = np.linspace(0, 1, 60); q = np.interp(a, np.linspace(0, 1, len(CV)), CV[:, 0]); x = np.interp(a, np.linspace(0, 1, len(CV)), CV[:, 1]); k = np.ones(9)/9; ex = lambda w, s: np.concatenate([2*w[0]-w[8:0:-1], w, s*w[-2:-10:-1]+(2*w[-1] if s < 0 else 0)])
    q, x = ex(q, 1), ex(x, -1); q, x = np.convolve(q, k, 'same')[8:-8], np.convolve(x, k, 'same')[8:-8]; q[0], x[0], x[-1] = 0, 1, 0; q /= q.max(); g = G(z); X, Y = x*U(z), g+q*(V(z)-g); X, Y = np.concatenate([X, -X[-2::-1]]), np.concatenate([Y, Y[-2::-1]])
    L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(X), np.diff(Y)))]); t = np.linspace(0, L[-1], n+1); return np.stack([np.interp(t, L, X), np.interp(t, L, Y)], 1)
def world(p, z, side=1): x, y = p[..., 0]*side, p[..., 1]*side; return np.stack([x*CA-y*SA, x*SA+y*CA, np.full(np.shape(x), z)], -1)     # 두 껍질은 180도 돌린 짝이다
NM = 40                                                                # 한쪽 껍질의 세로 핀 칸 수. 아래에서 약 3m
def shell(z, n, off=0., s=None):
    """높이 z의 외곽 점. off만큼 바깥으로 민다. s: 0~1 자리를 직접 줄 때"""
    P = curve(z); T = np.gradient(P, axis=0); T /= np.hypot(*T.T)[:, None]; P = P+np.stack([T[:, 1], -T[:, 0]], 1)*-off if False else P+np.stack([-T[:, 1], T[:, 0]], 1)*-off; t = (np.linspace(0, 1, n+1) if s is None else np.asarray(s))*240; i = np.minimum(t.astype(int), 239); f = (t-i)[:, None]; return P[i]*(1-f)+P[i+1]*f
# 층 높이: 로비와 상업층 8개 층(43m), 그 위로 일정, 117층 바닥 478m(공개값), 123층 약 500m
FL = list(np.linspace(0, 43, 9))+list(np.linspace(43, 478, 109)[1:])+[482.4, 486.8, 491.2, 495.6, 500., 506., 512.]; ZL = 512.; ZB = 6.4

# ── 유리와 핀 ──────────────────────────────────────────────────────────
ZS = [ZB, 14, 24, 34, 43]+list(np.linspace(43, 120, 7)[1:])+list(np.linspace(120, ZL, 46)[1:]); ZT = list(np.linspace(ZL, H, 8))
SK = Part('Skin')
for sd in (1, -1):
    for m, zz in (('LobbyGlass', [z for z in ZS if z <= 43]), ('Glass', [z for z in ZS if z >= 43])): SK.grid(m, [world(shell(z, NM*2), z, sd) for z in zz], flip=sd > 0)
SK.mesh_ = SK.mesh(); 
# 유리의 UV: u는 핀 칸(0~40, 뒤쪽 껍질은 100부터), v는 높이. 그림과 조명 무늬에 쓴다
def add_uv(me, sides):
    uv = me.uv_layers.new(name='UVMap'); k = 0
    for sd, zz in sides:
        for i in range(len(zz)-1):
            for j in range(NM*2):
                q = [(j/2, zz[i]), ((j+1)/2, zz[i]), ((j+1)/2, zz[i+1]), (j/2, zz[i+1])]; q = q[::-1] if sd > 0 else q
                for a, b in q: uv.data[k].uv = (a+(100 if sd < 0 else 0), b/H); k += 1
add_uv(SK.mesh_, [(sd, zz) for sd in (1, -1) for zz in ([z for z in ZS if z <= 43], [z for z in ZS if z >= 43])]); place('Skin', SK.mesh_)
FN = Part('Fins')
def fin(m, s, sd, zz, w, d, off=0.):
    """껍질을 따라 오르는 세로 막대. w 폭, d 튀어나온 길이"""
    A_, B_ = [], []
    for z in zz:
        L = curve(z); per = np.hypot(*np.diff(L, axis=0).T).sum(); o, e = shell(z, 0, off+d, [s])[0], shell(z, 0, off-.1, [s])[0]; n = (o-e)/np.hypot(*(o-e)); t = np.array((-n[1], n[0]))*w/2; A_.append([e-t, o-t, o+t, e+t]); B_.append(z)
    P = np.array([[world(p, z, sd) for p in r] for r, z in zip(A_, B_)]); return FN.grid(m, P, smooth=False, flip=False)
ZF = [ZB]+ZS[4:11:2]+list(np.linspace(120, ZL, 30)[1:])+ZT[1:]
for sd in (1, -1):
    for k in range(NM+1): fin('Fin', k/NM, sd, ZF, .30 if k % 2 else .36, .62 if 14 < k < 26 else .48)
place('Fins', FN.mesh(True))
SP = Part('Floors')                                                      # 층마다 두르는 띠와 기계실의 어두운 창살
for sd in (1, -1):
    for z in FL[2:-1]:
        h = .62 if z > 43 else .5; SP.grid('Spandrel', [world(shell(q, NM, .10), q, sd) for q in (z-h*.35, z+h*.65)], flip=sd > 0)
place('Floors', SP.mesh()); LV = Part('Louvers')
for zs, spans in (((181.5, 186, 190.5), ((5.5, 13.5), (26.5, 34.5))), ((99.5, 104, 108.5), ((5.5, 13.5), (26.5, 34.5))), ((61,), ((4.5, 11.5), (28.5, 35.5))), ((422, 427, 432), ((6.5, 13.5), (26.5, 33.5))), ((466, 471), ((7.5, 13.5), (26.5, 32.5))), ((212,), ((15.5, 24.5),)), ((320, 325), ((6.5, 13.5), (26.5, 33.5)))):
    for sd in (1, -1):
        for z in zs:
            for a, b in spans:
                for q in np.arange(a, b, 1.):
                    for r in (.18, .52): LV.grid('Louver', [world(shell(y, 0, .16, [(q+r)/NM, (q+r+.26)/NM]), y, sd) for y in (z-1.1, z+1.1)], flip=sd > 0)
place('Louvers', LV.mesh())

# ── 세로 틈: 안으로 접힌 금속 옆면과 어두운 유리, 117~118층의 둥근 전망대 ──────────────────
SM = Part('Seam'); ZM = [0, 6.4, 20, 43, 80, 120, 160, 200, 240, 280, 320, 360, 400, 438, 470, 490, ZL]; ZR = ZM+[526, 540, H]
for sd in (1, -1):
    for q in (1, -1):                                                     # q=1: 앞 껍질의 끝, q=-1: 뒤 껍질의 끝
        rows = []
        for z in ZR: g, u, d = G(z), U(z), REC(z); rows.append(world(np.array([(u-.4, q*(g+.9)), (u+.30, q*(g+.55)), (u+.34, q*g), (u-d*.5, q*(g+.12)), (u-d, q*(g+.25))]), z, sd))
        SM.grid('Panel', rows, smooth=False, flip=q > 0)
        SM.grid('SeamLED', [world(np.array([(U(z)+.37, q*(G(z)+.12)), (U(z)+.36, q*(G(z)+.48))]), z, sd) for z in ZR], smooth=False, flip=q > 0)
    SM.grid('SeamGlass', [world(np.array([(U(z)-REC(z), t*(G(z)+.25)) for t in np.linspace(-1, 1, 5)]), z, sd) for z in ZM], smooth=False)
    for z in FL[2:-1]: w = np.array([(U(z)-REC(z)+.10, t*(G(z)+.2)) for t in (-1, 1)]); SM.grid('Spandrel', [world(w, z-.18, sd), world(w, z+.18, sd)])
    for t in (-.5, 0, .5): SM.grid('Louver', [[world(np.array((U(z)-REC(z)+.09, t*(G(z)+.2)+a)), z, sd) for a in (-.09, .09)] for z in ZM[2:]])
    P0, P1 = 468.5, 485.; arc = np.linspace(-1, 1, 15)
    def pod(z, k=1.): g = G(z)+.2; e = U(468)-REC(468)-.2; o = U(z)+2.4*k; return np.array([(e+(o-e)*sqrt(max(0, 1-abs(t)**2.6)), t*g) for t in arc])
    SM.grid('PodGlass', [world(pod(z, k), z, sd) for z, k in ((P0, .55), (P0+3.5, .85), (P0+9.6, 1), (P1, 1.25))]); 
    for z, h, k in ((P0-.9, 1.1, .62), (P0+4.4, .5, .90), (P0+9.4, .9, 1.06), (P1-.1, .35, 1.32)): w = world(pod(z, k), z, sd); w2 = w+np.array((0, 0, h)); SM.grid('Panel', [w, w2], smooth=False); SM.add('Panel', np.concatenate([w, w2]), [list(range(len(w)))[::-1], list(range(len(w), 2*len(w)))])
place('Seam', SM.mesh())

# ── 랜턴: 유리 위로 열린 격자, 마름모꼴 철골, 두 껍질을 잇는 꼭대기 다리 ──────────────────────
LT = Part('Lantern')
for sd in (1, -1):
    for i, z in enumerate(np.arange(ZL+.6, H-.4, 1.15)):
        ring = abs(z-526) < .6 or abs(z-540) < .6; a = shell(z, NM, .05); b = shell(z, NM, .42 if ring else .26); c = shell(z, NM, -.10); h = .62 if ring else (.34 if z < 518 or z > 551 else .22); m = 'Louver' if ring else 'Filigree'
        LT.grid(m, [world(a, z, sd), world(b, z, sd), world(b, z+h, sd), world(a, z+h, sd)], smooth=False, flip=sd > 0)
    LT.grid('Filigree', [world(shell(H-1.6, NM, .30), H-1.6, sd), world(shell(H, NM, .30), H, sd), world(shell(H, NM, -.9), H, sd), world(shell(H-1.6, NM, -.9), H-1.6, sd)], smooth=False, flip=sd > 0)
    for z in (526, 540): LT.grid('Deck', [world(shell(z, NM, -.1), z, sd), world(shell(z, NM, -2.6), z, sd)], smooth=False, flip=True); LT.grid('Deck', [world(shell(z, NM, -2.6), z-.5, sd), world(shell(z, NM, -.1), z-.5, sd)], smooth=False)
    # 마름모 철골: 껍질마다 네 칸, 세로 40m 주기. 유리 바깥에 붙는다
    for dr in (1, -1):
        for k in range(-3, 5):
            pts = []
            for z in np.arange(435, H+.1, 2.):
                s = (k+dr*(z-435)/40.+(0 if dr > 0 else 0))/4.
                if -.0001 <= s <= 1.0001: pts.append((s, z))
                elif pts: break
            if len(pts) > 1:
                rows = [[shell(z, 0, o, [min(1, max(0, s+w))])[0] for w, o in ((-.0075, .02), (-.0075, .34), (.0075, .34), (.0075, .02))] for s, z in pts]; LT.grid('Diagrid', [[world(p, z, sd) for p in r] for r, (s, z) in zip(rows, pts)], smooth=False, flip=(dr > 0) == (sd > 0))
ell = lambda a, b, n=28: [(a*cos(t)*CA-b*sin(t)*SA, a*cos(t)*SA+b*sin(t)*CA) for t in np.arange(n)/n*2*pi]
LT.prism('Core', ell(6.4, 8.6), 505, 527, 'Roof'); LT.prism('Core', ell(3.4, 5.2), 527, 541, 'Roof')
roof = np.concatenate([shell(ZL, NM), -shell(ZL, NM)]); LT.add('Roof', world(roof, ZL-.1), [list(range(len(roof)))])
for q in (-2.2, 2.2): LT.beam('Fin', (*world(np.array((q, -13.6)), 541.)[:2], 541), (*world(np.array((q, 13.6)), 541.)[:2], 541), .35, .8)
for t in np.linspace(-13, 13, 14): LT.beam('Fin', world(np.array((-2.2, t)), 540.8), world(np.array((2.2, t)), 540.8), .3)
for q in (-2.2, 2.2): LT.beam('Fin', world(np.array((q, -13.6)), 542.4), world(np.array((q, 13.6)), 542.4), .08)
for sd in (1, -1):                                                       # 안쪽 기둥
    for s in np.linspace(.06, .94, 9): LT.beam('Core', world(shell(ZL, 0, -1.6, [s])[0], ZL, sd), world(shell(H-2, 0, -1.6, [s])[0], H-2, sd), .45)
place('Lantern', LT.mesh()); BC = Part('Beacons')
for z in (105, 187, 270, 325, 427, 505, 554.6):
    for sd in (1, -1):
        for s in (0, .5, 1): p = world(shell(z, 0, .75, [s])[0], z, sd); BC.add('Beacon', [p+np.array(q)*.42 for q in ((1, 0, 0), (0, 1, 0), (-1, 0, 0), (0, -1, 0), (0, 0, 1.3), (0, 0, -1.3))], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [1, 0, 5], [2, 1, 5], [3, 2, 5], [0, 3, 5]])
place('Beacons', BC.mesh())

# ── 1층: 안으로 물린 유리, 기둥, 흰 띠 차양, 남동쪽 입구 ────────────────────────────────────
BS = Part('Base')
for sd in (1, -1):
    BS.grid('ShopGlass', [world(shell(z, NM, -3.6), z, sd) for z in (0, ZB)], flip=sd > 0); BS.grid('Canopy', [world(shell(ZB, NM, o), z, sd) for o, z in ((-3.8, ZB-.5), (.9, ZB-.5), (1.5, ZB-.1), (1.5, ZB+.9), (.1, ZB+1.3))], smooth=False, flip=sd > 0)
    for k in range(1, NM, 3): p, n = shell(0, 0, -1.2, [k/NM])[0], None; q = world(p, 0, sd); BS.beam('Panel', q, q+np.array((0, 0, ZB)), 1.1)
    for k in np.arange(0, NM, .5): q = world(shell(0, 0, -3.5, [k/NM])[0], 0, sd); BS.beam('Fin', q, q+np.array((0, 0, ZB-.4)), .10)
    for k in (9, 10, 11, 20, 29, 30, 31): q = world(shell(0, 0, -3.3, [(k-.42)/NM, (k+.42)/NM]), 0, sd); BS.beam('Fin', q[0]+(0, 0, 3.1), q[1]+(0, 0, 3.1), .25); [BS.beam('Fin', p, p+np.array((0, 0, 3.1)), .2) for p in q]
ARC = [(36, -22), (39, -20), (40, -23), (38, -25), (34, -30), (28, -36), (24, -39), (19, -42), (14, -43), (8, -45), (3, -45), (-2, -45), (-7, -44), (-12, -44), (-16, -42), (-21, -40), (-25, -37), (-28, -34), (-30, -30)]
IN = [(30, -25.5), (25, -28.5), (20, -31), (14, -33.6), (8, -35.8), (2, -37.6), (-4, -39.2), (-10, -40.2), (-16, -38.4), (-21, -35.4), (-25, -31)]
w = [(a*1.12, b*1.12) for a, b in ARC[2:]]; BS.prism('Canopy', w+IN[::-1], ZB+.2, ZB+1.1)
for p in w[1::2]: BS.beam('Panel', (p[0]*.97, p[1]*.97, 0), (p[0]*.97, p[1]*.97, ZB+.3), .55)
place('Base', BS.mesh())

# ── 롯데월드몰 ───────────────────────────────────────────────────────
# 서쪽 동: 사거리를 향해 둥글게 돈 흰 건물. 가운데를 유리 지붕 통로가 가르고, 통로는 타워의 세로 틈과 한 줄이다
ML = Part('Mall')
SW = [(-108.5, 30.5), (-113, 25), (-112, 19), (-111, 13), (-110, 8), (-108, 3), (-107, -2), (-104, -7), (-101, -12), (-92, -26), (-84, -38.5), (-75, -52), (-66, -46), (-51, -36.5), (-37.5, -27.5), (-34.5, -17), (-37.5, -6), (-40, 1), (-43.5, 9), (-46.5, 12.2)]
NW = [(-100.5, 46), (-100, 54), (-106, 56), (-100, 68), (-92, 77), (-84, 84), (-76, 89), (-68, 92), (-50, 100), (-32, 108), (-15, 115), (-11, 117), (-6, 101), (-4, 91), (-1, 81), (-9, 76), (-18, 71), (-26, 64), (-34, 56), (-40, 48), (-45, 41), (-48, 36), (-44.5, 27)]
def inset(P, d): c = np.mean(P, 0); return [tuple(c+(np.array(p)-c)*(1-d/np.hypot(*(np.array(p)-c)))) for p in P]
ML.prism('MallWhite', SW, 0, 44, 'Roof'); ML.prism('MallTop', inset(SW, 6), 44, 61, 'Roof'); ML.prism('MallWhite', NW, 0, 38, 'Roof'); ML.prism('MallTop', inset(NW, 9), 38, 46, 'RoofGarden')
def wall(m, a, b, z0, z1, off): a, b = np.array(a, float), np.array(b, float); d = (b-a)/np.hypot(*(b-a)); n = np.array((d[1], -d[0]))*off; ML.add(m, [(*(a+n), z0), (*(b+n), z0), (*(b+n), z1), (*(a+n), z1)], [[0, 1, 2, 3]])
def relief(P, z0, z1, nz, w=4.6):
    """바깥벽의 부조: 칸마다 가로로 누운 볼록한 마름모"""
    for a, b in zip(P[:-1], P[1:]):
        a, b = np.array(a, float), np.array(b, float); L = np.hypot(*(b-a)); d = (b-a)/L; n = np.array((d[1], -d[0])); c = max(1, round(L/w)); h = (z1-z0)/nz
        for i in range(c):
            for j in range(nz):
                f = lambda t, o, z: (*(a+(b-a)*(i+t)/c+n*o), z0+(j+z)*h); V_ = [f(0, .1, 0), f(1, .1, 0), f(1, .1, 1), f(0, .1, 1), f(.5, .95, .5), f(0, .1, .5), f(1, .1, .5)] if (i+j) % 2 == 0 else [f(0, .1, 0), f(1, .1, 0), f(1, .1, 1), f(0, .1, 1), f(.5, .35, .5), f(0, .95, .5), f(1, .95, .5)]
                ML.add('MallRelief', V_, [[0, 1, 4], [1, 6, 4], [6, 2, 4], [2, 3, 4], [3, 5, 4], [5, 0, 4]])
WE = SW[1:12][::1]; relief(WE, 7, 43.4, 8); relief(NW[2:12], 7, 37.4, 7)
for P_ in (WE, NW[2:12]):
    for a, b in zip(P_[:-1], P_[1:]): wall('ShopGlass', a, b, .2, 6.2, .15)
S0, S1 = SW[11], SW[14]
f = lambda t: (S0[0]+(S1[0]-S0[0])*t, S0[1]+(S1[1]-S0[1])*t)
for k in range(6): wall('MallGlass', f(.02), f(.62), 1+k*7.1, 6.6+k*7.1, .35); wall('MallTeal', f(.02), f(.62), 6.7+k*7.1, 7.9+k*7.1, .30)
wall('ShopGlass', f(.66), f(.99), .5, 6, .2)
for t in np.linspace(.64, .995, 9): a = f(t); ML.beam('MallGrey', (a[0]+.2, a[1]-.3, 6.5), (a[0]+.2, a[1]-.3, 44), .12)
for a, b in zip(NW[13:-1], NW[14:]):
    for k in range(5): wall('MallGlass', a, b, 1+k*7.3, 6.8+k*7.3, .3)
for a, b in ((NW[11], NW[12]), (NW[12], NW[13])): wall('MallTeal', a, b, 7, 36, .3)
# 유리 지붕 통로
a0, b0 = np.array((-105.5, 40.)), np.array((-46., 20.2)); d = (b0-a0)/np.hypot(*(b0-a0)); n = np.array((-d[1], d[0])); W2 = 8.2
def vault(t, k, o=0.): p = a0+(b0-a0)*t+n*W2*cos(k)*(1 if o == 0 else 1.02); return (*p, 34+4.6*sin(k)+o)
ML.grid('Skylight', [[vault(t, k) for k in np.linspace(0, pi, 11)] for t in np.linspace(0, 1, 13)], smooth=True)
for t in np.linspace(0, 1, 13): [ML.beam('Rim', vault(t, k, .1), vault(t, k+pi/8, .1), .22) for k in np.arange(8)*pi/8]
for k in np.linspace(0, pi, 6): ML.beam('Rim', vault(0, k, .1), vault(1, k, .1), .16)
e0, e1 = a0+n*W2, a0-n*W2; ML.add('ShopGlass', [(*e0, 0), (*e1, 0), (*e1, 34), *[vault(0, k) for k in np.linspace(pi, 0, 9)[1:-1]], (*e0, 34)], [list(range(11))[::-1]])
for z in (6, 13, 20, 27, 34): ML.beam('Rim', (*e0, z), (*e1, z), .3)
for t in np.linspace(0, 1, 7): p = e0+(e1-e0)*t; ML.beam('Rim', (*p, 0), (*p, 34), .25)
ML.prism('RoofGarden', inset(SW, 14), 61, 61.3); 
# 동쪽 동: 앞뒤가 둥글게 넘어가는 지붕과 은빛 타원 건물
AX = radians(27.); eU, eN = np.array((cos(AX), sin(AX))), np.array((-sin(AX), cos(AX)))
prof = [(0, 0), (0, 38)]+[(36-36*cos(t), 38+36*sin(t)) for t in np.linspace(.08, pi/2, 14)]+[(62, 74.6)]+[(72+28*sin(t), 48+26.6*cos(t)) for t in np.linspace(0, pi/2, 9)]+[(100, 0)]
sx = lambda q: float(np.interp(q, (0, 24, 40, 52, 61, 69, 84, 100, 107), (124, 121.4, 114.8, 105.9, 94.8, 82, 74.5, 74, 74.6))); ex = lambda q: float(np.interp(q, (0, 90, 100), (222, 228, 212)))
P3 = lambda e, q, z: (*(eU*e+eN*q), z)
rows = [[P3(sx(q)+(ex(q)-sx(q))*t, q, z) for q, z in prof] for t in np.linspace(0, 1, 17)]
ML.grid('MallWhite', [r[:2] for r in rows], smooth=False, flip=True); ML.grid('Shingle', [r[1:-1] for r in rows], flip=True); ML.grid('MallGrey', [r[-2:] for r in rows], smooth=False, flip=True)
top = lambda q: float(np.interp(q, [p[0] for p in prof[1:-1]], [p[1] for p in prof[1:-1]])) if 0 < q < 100 else 38.
qs = np.concatenate([np.linspace(.01, 36, 14), np.linspace(36, 99.9, 20)[1:]])
ML.grid('MallTeal', [[P3(sx(q), q, 27) for q in qs], [P3(sx(q), q, top(q)) for q in qs]], flip=True); ML.grid('MallGrey', [[P3(sx(q), q, 0) for q in qs], [P3(sx(q), q, 27) for q in qs]], flip=True)
RIM = [P3(sx(q)-.3, q, z+.3) for q, z in prof[:-1]]
for a, b in zip(RIM[:-1], RIM[1:]): ML.beam('Rim', a, b, 1.5, 1.2)
for q in np.arange(3, 98, 3.4): ML.beam('Rim', P3(sx(q)-.12, q, 27), P3(sx(q)-.12, q, top(q)-.4), .16)
for z in range(32, 74, 5):
    c = [q for q in qs if top(q) > z+.5]
    for a, b in zip(c[:-1], c[1:]): ML.beam('Rim', P3(sx(a)-.1, a, z), P3(sx(b)-.1, b, z), .13)
for z, (q0, q1), m in ((3, (8, 90), 'ShopGlass'), (14, (12, 30), 'MallTeal'), (14, (36, 56), 'MallGold'), (14, (62, 84), 'MallTeal')):
    c = np.linspace(q0, q1, 8); ML.grid(m, [[P3(sx(q)-.3, q, z-2.7 if z < 5 else z-5) for q in c], [P3(sx(q)-.3, q, z+2.5 if z < 5 else z+8) for q in c]], flip=True)
def south(m, e0, e1, z0, z1, o): ML.add(m, [P3(e0, -o, z0), P3(e1, -o, z0), P3(e1, -o, z1), P3(e0, -o, z1)], [[0, 1, 2, 3]])
south('ShopGlass', 126, 218, .4, 6, .2); south('MallGold', 125, 218, 7, 26, .2); south('MallTeal', 125, 218, 26.6, 37.6, .2)
for e, w, z, h in ((128, 26, 16, 9), (168, 22, 16.5, 8.5), (146, 38, 7.4, 8), (193, 22, 8, 9)): south('MallGrey', e, e+w, z, z+h, .45)
for z in np.arange(8.4, 26, 1.5): ML.beam('Rim', P3(125, -.25, z), P3(218, -.25, z), .10)
for e in np.arange(126, 218, 3.1): ML.beam('Rim', P3(e, -.25, 26.6), P3(e, -.25, 37.6), .12)
LC, LR = 185, 13.; arcp = np.linspace(0, pi, 21); ML.add('MallTeal', [P3(LC+LR*cos(t), -.35, 41+LR*sin(t)) for t in arcp], [list(range(21))]); ML.grid('Rim', [[P3(LC+LR*k*cos(t), q, 41+LR*k*sin(t)) for t in arcp] for q, k in ((12, 1), (-.9, 1), (-.9, 1.09), (12, 1.09))], smooth=False)
for e in np.arange(-10.4, 11, 2.6): ML.beam('Rim', P3(LC+e, -.5, 41), P3(LC+e, -.5, 41+sqrt(LR**2-e*e)), .16)
for z in (45, 49): c = sqrt(LR**2-(z-41)**2); ML.beam('Rim', P3(LC-c, -.5, z), P3(LC+c, -.5, z), .14)
OV = [(163, 176), (165, 184), (173, 194), (187, 201), (202, 207), (211, 208), (220, 206), (228, 200), (232, 193), (236, 185), (241, 173), (251, 151), (254, 139), (255, 131), (252, 123), (245, 117), (237, 112), (229, 108), (219, 104), (210, 102), (202, 102), (196, 105), (192, 108)]
ML.prism('MallSilver', OV, 0, 78, 'Roof'); OS = OV[13:]
for a, b in zip(OS[:-1], OS[1:]): wall('ShopGlass', b, a, .3, 6, -.2); wall('MallGlass', b, a, 27, 32, -.2)
wall('MallTeal', OS[4], OS[2], 7, 26, .25); wall('MallTeal', OS[2], OS[4], 7, 26, .25)
place('Mall', ML.mesh())
# ── 석촌호수 서호의 섬: 성과 작은 집들, 자이로 탑, 하늘 열차. 건물 자리는 OpenStreetMap, 모양은 사진을 보고 단순화 ────────
CT = json.load(open(HERE+'/web/src/city.json')); pts = lambda a, o=0: np.array(a[o:], float).reshape(-1, 2)/10; rg = np.random.default_rng(3)
for a in [('IsleGround', (.36, .29, .23), 0, .95), ('IsleBank', (.26, .20, .13), 0, .95), ('IsleWall', (.76, .71, .64), 0, .75), ('IsleBlue', (.20, .46, .62), 0, .55), ('IslePink', (.55, .42, .62), 0, .6), ('IsleGreen', (.16, .34, .22), 0, .6), ('IsleDark', (.12, .09, .07), 0, .7), ('IsleBeam', (.45, .16, .10), 0, .7), ('IsleYellow', (.75, .50, .06), 0, .5), ('IsleRail', (.40, .60, .74), .2, .45)]: mat(*a)
IP = Part('MagicIsle'); IW, IR = 'IsleWall', ('IsleBlue', 'IsleBlue', 'IslePink', 'IsleGreen')
for q in CT['water']['isle']:
    P = pts(q); IP.prism('IsleGround', P, -.2, .6, wall=False); c = P.mean(0); O = [p+(c-p)/np.hypot(*(c-p))*-3.2 for p in P]; m = len(P); sg = sum(P[i][0]*P[(i+1) % m][1]-P[(i+1) % m][0]*P[i][1] for i in range(m)) > 0
    IP.add('IsleBank', [(*p, .6) for p in P]+[(*p, -5.) for p in O], [[i, i+m, (i+1) % m+m, (i+1) % m][::1 if sg else -1] for i in range(m)])
    for a, b in zip(P, np.roll(P, -1, 0)): IP.beam(IW, (*a, 1.6), (*b, 1.6), .25)
def turret(x, y, r, h, cone, roof='IsleBlue', base=.6, crown=True, n=14):
    a = np.arange(n)/n*2*pi; ring = lambda k, z: [(x+r*k*cos(t), y+r*k*sin(t), z) for t in a]; L = [ring(1, base), ring(1, h-1.6), ring(1.16, h-1), ring(1.16, h)] if crown else [ring(1, base), ring(1, h)]
    IP.grid(IW, [q+[q[0]] for q in L], smooth=True, flip=True); IP.add(roof, ring(1.30, h-.2)+[(x, y, h+cone)], [[i, (i+1) % n, n] for i in range(n)], True); IP.add(roof, ring(1.30, h-.2), [list(range(n))[::-1]]); IP.beam('IsleYellow', (x, y, h+cone-.3), (x, y, h+cone+1.6), .12)
    for z in np.arange(base+4, h-3, 5.5): t = rg.random()*6; IP.beam('IsleDark', (x+r*.96*cos(t), y+r*.96*sin(t), z), (x+r*.96*cos(t), y+r*.96*sin(t), z+1.7), .8 if r > 2 else .5)
def house(P, h, roof, k=.42):
    """발자국 위에 벽을 세우고 가장 작은 사각형에 맞춘 박공지붕을 얹는다"""
    best = min(((np.ptp(P@u)*np.ptp(P@v), i, u, v) for i in range(len(P)) for d in [P[(i+1) % len(P)]-P[i]] if np.hypot(*d) > 1 for u in [d/np.hypot(*d)] for v in [np.array((-u[1], u[0]))]), key=lambda t: t[0]); u, v = best[2], best[3]
    if np.ptp(P@u) < np.ptp(P@v): u, v = v, -u
    a0, a1, b0, b1 = (P@u).min()-.5, (P@u).max()+.5, (P@v).min()-.5, (P@v).max()+.5; w = b1-b0; rh = w*k; W_ = lambda a, b, z: (*(u*a+v*b), z); IP.prism(IW, P, .6, h, wall=True); hip = min(w*.3, (a1-a0)*.3); V_ = [W_(a0, b0, h), W_(a1, b0, h), W_(a1, b1, h), W_(a0, b1, h), W_(a0+hip, (b0+b1)/2, h+rh), W_(a1-hip, (b0+b1)/2, h+rh)]; IP.add(roof, V_, [[0, 1, 5, 4], [1, 2, 5], [2, 3, 4, 5], [3, 0, 4], [3, 2, 1, 0]])
    for a, b in zip(P, np.roll(P, -1, 0)):                               # 나무 뼈대와 창
        L = np.hypot(*(b-a)); d = (b-a)/max(L, .1); n = np.array((d[1], -d[0]))*.06
        if L < 3: continue
        for z in np.arange(1.4, h-1.6, 3.2):
            for t in np.arange(1.2, L-1.2, 2.7): q = a+d*t+n; IP.add('IsleDark', [(*q, z), (*(q+d*1.1), z), (*(q+d*1.1), z+1.5), (*q, z+1.5)], [[0, 1, 2, 3]])
            IP.beam('IsleBeam', (*(a+n), z-.5), (*(b+n), z-.5), .18)
for i, q in enumerate(CT['isleb']):
    P = pts(q)
    if np.hypot(*(P.mean(0)-(-300, -425))) < 16: continue                 # 성 자리
    if np.prod(np.ptp(P, 0)) > 480: house(P, 8.+(i % 3), IR[i % 4], .22)
    else: house(P, 5.+(i % 4)*1.5, IR[(i*3) % 4], .55 if min(np.ptp(P, 0)) < 13 else .35)
cx, cy = -298, -424                                                       # 성: 층층이 물러나는 몸채와 뾰족탑
for w_, d_, z0, z1 in ((17, 21, .6, 12), (13, 15, 12, 20), (8.5, 9.5, 20, 31)):
    P = [(cx-w_, cy-d_), (cx+w_, cy-d_), (cx+w_, cy+d_), (cx-w_, cy+d_)]; IP.prism(IW, P, z0, z1)
    for a, b in zip(P, P[1:]+P[:1]):
        L = hypot(b[0]-a[0], b[1]-a[1]); nx_, ny_ = (b[1]-a[1])/L*.06, -(b[0]-a[0])/L*.06
        for t in np.arange(.7, L, 1.7): x, y = a[0]+(b[0]-a[0])*t/L, a[1]+(b[1]-a[1])*t/L; IP.beam(IW, (x, y, z1), (x, y, z1+1.1), .8)
        for t in np.arange(3, L-2, 4.): x, y = a[0]+(b[0]-a[0])*t/L+nx_, a[1]+(b[1]-a[1])*t/L+ny_; IP.add('IsleDark', [(x, y, z0+(z1-z0)*.4), (x+(b[0]-a[0])/L*1.1, y+(b[1]-a[1])/L*1.1, z0+(z1-z0)*.4), (x+(b[0]-a[0])/L*1.1, y+(b[1]-a[1])/L*1.1, z0+(z1-z0)*.75), (x, y, z0+(z1-z0)*.75)], [[0, 1, 2, 3]])
for x, y, r_, h, k in ((0, 0, 4.2, 43, 17), (-7.5, 8.5, 2.4, 36, 11), (7.5, 8.5, 2.4, 35, 11), (-7.5, -8.5, 2.4, 33, 10), (7.5, -8.5, 2.6, 38, 12), (-13, 15, 2.6, 25, 10), (13, 15, 2.6, 26, 10), (13, -15, 2.8, 25, 10), (-13, -15, 2.6, 24, 10), (-17, -21, 3.2, 16, 9), (17, -21, 3.2, 17, 9), (17, 21, 3.2, 16, 9), (-17, 21, 3.2, 16, 9), (17, 0, 2.8, 19, 9), (0, -21, 2.6, 18, 8)): turret(cx+x, cy+y, r_, h, k)
IP.beam('IsleDark', (cx+17.3, cy+6, .6), (cx+17.3, cy+6, 7), 5.); GX, GY = -236.5, -405.5
for x, y, r_, h, k, m in ((-150, -418, 3.4, 13, 8, 'IsleBlue'), (-206, -432, 2.8, 12, 9, 'IsleBlue'), (-181, -398, 2.2, 9, 7, 'IslePink'), (-228, -474, 2.4, 11, 7, 'IsleBlue'), (-262, -466, 2.6, 12, 8, 'IsleBlue'), (-192, -340, 3.6, 18, 5, 'IsleGreen'), (-205, -328, 3., 14, 5, 'IsleGreen')): turret(x, y, r_, h, k, m)
a_ = np.arange(12)/12*2*pi; IP.grid('Rim', [[(GX+r_*cos(t), GY+r_*sin(t), z) for t in np.append(a_, 0)] for r_, z in ((3, .6), (3, 3), (1.9, 3.4), (1.9, 68), (3, 68.5), (3, 71), (.3, 73))], flip=True)     # 자이로 탑. 오르내리는 고리는 웹 화면에서 움직인다
for z in np.arange(6, 24, 1.8):
    for i in range(0, 12, 2): t = a_[(i+int(z/1.8) % 2) % 12]; t1 = t+pi/6; IP.add('IsleRail', [(GX+1.95*cos(t), GY+1.95*sin(t), z), (GX+1.95*cos(t1), GY+1.95*sin(t1), z), (GX+1.95*cos(t1), GY+1.95*sin(t1), z+1.8), (GX+1.95*cos(t), GY+1.95*sin(t), z+1.8)], [[0, 1, 2, 3]])
RAIL = [(-276, -441), (-262, -436), (-250, -429), (-232, -432), (-214, -424), (-203, -414), (-206, -396), (-214, -384), (-222, -374), (-240, -372), (-262, -378), (-277, -388), (-279, -404), (-275, -424)]; R3 = np.array(RAIL+RAIL[:1], float); T_ = np.linspace(0, len(RAIL), 97); RL = np.stack([np.interp(T_, np.arange(len(R3)), R3[:, i]) for i in (0, 1)], 1)
for _ in range(6): RL[:-1] = (np.roll(RL[:-1], 1, 0)+RL[:-1]*2+np.roll(RL[:-1], -1, 0))/4; RL[-1] = RL[0]
for a, b in zip(RL[:-1], RL[1:]): IP.beam('IsleRail', (*a, 8.2), (*b, 8.2), .9, .9)
for p in RL[::8]: IP.beam('IsleRail', (*p, .6), (*p, 8), .6)
for k in range(7): t = np.linspace(-1.1, 1.1, 14); [IP.beam('IsleYellow', (GX+24+16*a, GY+22+k%2*2.4, 14-12*cos(a*1.3)), (GX+24+16*b, GY+22+k%2*2.4, 14-12*cos(b*1.3)), .5) for a, b in zip(t[:-1], t[1:])] if k < 2 else None
place('MagicIsle', IP.mesh())
OBJ = [o for o in TOWER.objects]; print('면', {o.name: len(o.data.polygons) for o in OBJ}, flush=True)
if EXPORT:
    for o in OBJ: o.select_set(True)
    bpy.context.view_layer.objects.active = OBJ[0]
    bpy.ops.export_scene.gltf(filepath=OUT+'/lotte_tower.glb', use_selection=True, export_apply=True, export_animations=False); bpy.ops.wm.usd_export(filepath=OUT+'/lotte_tower.usdz', selected_objects_only=True, export_materials=True, export_animation=False)
if not EXPORT and ONLY == 'none': sys.exit()

# ── 주변: OpenStreetMap을 줄인 자료(web/src/city.json)로 만든 땅, 물, 길, 건물. .blend와 그림에만 쓴다 ────────────
for a in [('Land', (.20, .20, .185), 0, .95), ('Park', (.085, .12, .045), 0, .95), ('Water', (.012, .040, .042), 0, .05), ('Road', (.055, .056, .06), 0, .9), ('Line', (.7, .7, .66), 0, .7), ('Tree', (.045, .085, .025), 0, .95), ('Hill', (.05, .085, .035), 0, 1), ('CityLow', (.44, .35, .29), 0, .85), ('CityApt', (.60, .57, .52), 0, .8), ('CityTall', (.17, .23, .28), .3, .4), ('Street', (1, .8, .5), 0, .5, (1, .62, .28))]: mat(*a)
def windows(n, cu, cv, fill, uv=False, lit=.3, warm=(1, .72, .40)):
    """재질에 창문 격자와 밤의 불빛을 더한다. uv=False면 위치로, True면 UV로 칸을 나눈다"""
    nt = MAT[n].node_tree; N, K = nt.nodes, nt.links; b = N['Principled BSDF']
    def M(op, a, c=None): q = N.new('ShaderNodeMath'); q.operation = op; [K.new(v, q.inputs[i]) if hasattr(v, 'links') else setattr(q.inputs[i], 'default_value', v) for i, v in enumerate((a, c)) if v is not None]; return q.outputs[0]
    g = N.new('ShaderNodeNewGeometry'); s = N.new('ShaderNodeSeparateXYZ'); sn = N.new('ShaderNodeSeparateXYZ'); K.new(g.outputs['Normal'], sn.inputs[0])
    if uv: t = N.new('ShaderNodeUVMap'); K.new(t.outputs[0], s.inputs[0]); x, y = M('MULTIPLY', s.outputs[0], cu), M('MULTIPLY', s.outputs[1], cv)
    else: K.new(g.outputs['Position'], s.inputs[0]); x = M('DIVIDE', M('SUBTRACT', M('MULTIPLY', s.outputs[0], sn.outputs[1]), M('MULTIPLY', s.outputs[1], sn.outputs[0])), cu); y = M('DIVIDE', s.outputs[2], cv)
    w = M('MULTIPLY', M('GREATER_THAN', M('FRACT', x), .2), M('GREATER_THAN', M('FRACT', y), .38)); w = M('MULTIPLY', w, M('LESS_THAN', M('ABSOLUTE', sn.outputs[2]), .5))
    c = N.new('ShaderNodeCombineXYZ'); K.new(M('FLOOR', x), c.inputs[0]); K.new(M('FLOOR', y), c.inputs[1]); r = N.new('ShaderNodeTexWhiteNoise'); r.noise_dimensions = '2D'; K.new(c.outputs[0], r.inputs['Vector'])
    if fill: mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; K.new(M('MULTIPLY', w, .8), mx.inputs[0]); mx.inputs[6].default_value = b.inputs['Base Color'].default_value; mx.inputs[7].default_value = (*fill, 1); K.new(mx.outputs[2], b.inputs['Base Color'])
    k = N.new('ShaderNodeMath'); k.name = 'NightK'; k.operation = 'MULTIPLY'; k.inputs[1].default_value = 0; K.new(M('MULTIPLY', w, M('LESS_THAN', r.outputs[0], lit)), k.inputs[0]); K.new(k.outputs[0], b.inputs['Emission Strength']); b.inputs['Emission Color'].default_value = (*warm, 1)
for n, *a in (('CityLow', 3.4, 3., (.10, .11, .12)), ('CityApt', 3.6, 2.9, (.16, .18, .20)), ('CityTall', 2.6, 3.8, (.05, .07, .09))): windows(n, *a)
windows('Glass', 2, 555/4.03, None, True, .10); windows('LobbyGlass', 1, 555/5.375, None, True, .62, (1, .74, .42)); windows('SeamGlass', 1.4, 4.03, None, False, .10)
def flat(n, m, polys, z):
    q = Part(n); [q.add(m, [(*p, z) for p in P], [list(range(len(P)))]) for P in polys if len(P) > 2]; me = q.mesh(True)
    for p in me.polygons: p.flip() if p.normal.z < 0 else None
    return place(n, me, AROUND)
q = Part('Land'); q.box = None; q.add('Land', [(sx_*16000, sy_*16000, 0) for sx_, sy_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [[0, 1, 2, 3]]); place('Land', q.mesh(), AROUND)
flat('Parks', 'Park', [pts(p, 1) for p in CT['parks']], .10); Wt = CT['water']; LAKE = pts(Wt['lake']); flat('Water', 'Water', [LAKE, pts(Wt['tan']), pts(Wt['stream'])]+[pts(p) for p in Wt['han']+Wt['pond']], .20)
RD = Part('Roads')
def ribbon(m, L, w, z, off=0.):
    T = np.gradient(L, axis=0) if len(L) > 1 else L*0; T /= np.hypot(*T.T)[:, None]+1e-9; n_ = np.stack([-T[:, 1], T[:, 0]], 1); RD.grid(m, [[(*(p+k*(off-w/2)), z) for p, k in zip(L, n_)], [(*(p+k*(off+w/2)), z) for p, k in zip(L, n_)]], smooth=False, flip=True)
for i, r in enumerate(CT['roads']):
    L = pts(r, 2); w = r[1]/10
    if len(L) < 2 or (r[0] == 3 and np.hypot(*L.mean(0)) > 2500): continue
    ribbon('Road', L, w, .30+.02*(3-r[0])+.0015*(i % 50))     # 겹친 길이 같은 높이면 검게 그려진다
    if r[0] < 3 and np.hypot(*L.mean(0)) < 1500 and w > 8: k = max(2, round(w/3.3)); [ribbon('Line', L, .22, .46, -w/2+.4+(w-.8)*j/k) for j in range(k+1) if j in (0, k) or w > 0]
place('Roads', RD.mesh(), AROUND); CI = {k: Part(k) for k in ('CityLow', 'CityApt', 'CityTall')}; KN = ('CityLow', 'CityApt', 'CityTall')
for b_ in CT['near']: CI[KN[b_[0]]].prism(KN[b_[0]], pts(b_, 2), 0, b_[1]/10)
B = np.array(CT['box'], float).reshape(-1, 7)
for k, x, y, a, b_, an, h in B:
    c, s = cos(radians(an)), sin(radians(an)); CI[KN[int(k)]].prism(KN[int(k)], [(x+c*i*a/2-s*j*b_/2, y+s*i*a/2+c*j*b_/2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 0, h)
for k in CI: place(k, CI[k].mesh(), AROUND)
def inside(P, X, Y):
    r = np.zeros(X.shape, bool); x0, y0 = P[-1]
    for x1, y1 in P:
        if y0 != y1: r ^= ((y1 > Y) != (y0 > Y)) & (X < (x0-x1)*(Y-y1)/(y0-y1)+x1)
        x0, y0 = x1, y1
    return r
# 나무: 공원과 호숫가. 울퉁불퉁한 둥근 잎 뭉치
ico = bpy.data.meshes.new('Tree'); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1); [setattr(v, 'co', v.co*(.8+.4*rg.random())) for v in bm.verts]; bm.to_mesh(ico); bm.free(); ico.materials.append(MAT['Tree']); [setattr(p, 'use_smooth', True) for p in ico.polygons]; n_ = 0
for p in CT['parks']:
    P = pts(p, 1); lo, hi = P.min(0), P.max(0); A_ = np.prod(hi-lo)
    if p[0] == 1 or np.hypot(*P.mean(0)) > 1500: continue
    m = min(900, int(A_/95)); X = rg.uniform(lo[0], hi[0], m); Y = rg.uniform(lo[1], hi[1], m); ok = inside(P, X, Y) & ~inside(LAKE, X, Y)
    for x, y in zip(X[ok], Y[ok]): h = 3+rg.random()*2.6; o = bpy.data.objects.new('Tree', ico); o.location = (x, y, h*1.25); o.scale = (h*.95, h*.95, h*1.05); o.rotation_euler.z = rg.random()*6; AROUND.objects.link(o); n_ += 1
print('나무', n_, flush=True)
nt = MAT['Tree'].node_tree; oi, cr = nt.nodes.new('ShaderNodeObjectInfo'), nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(oi.outputs['Random'], cr.inputs[0]); nt.links.new(cr.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])      # 늦가을: 나무마다 다른 빛깔
for p, c in ((0., (.045, .085, .025)), (.35, (.10, .10, .025)), (.7, (.22, .085, .022)), (1., (.16, .05, .018))): e = cr.color_ramp.elements[0] if p == 0 else cr.color_ramp.elements[-1] if p == 1 else cr.color_ramp.elements.new(p); e.color = (*c, 1)
g = np.linspace(-15000, 15000, 220); X, Y = np.meshgrid(g, g, indexing='ij'); Z = np.zeros(X.shape)-25
for h, x, y in CT['peaks']: r = np.hypot(X-x, Y-y)/(h*2.1+220); Z = np.maximum(Z, (h+25)*np.exp(-r**1.4)*(1+.10*np.sin(X*.006+Y*.003)*np.cos(Y*.005))-25)
q = Part('Hills'); q.grid('Hill', np.stack([X, Y, Z], -1), flip=True); place('Hills', q.mesh(), AROUND)
CAR = Part('Cars'); CN = ['Spandrel', 'Dark', 'Fin', 'MallGrey']
for m in CT['main']:
    L = pts(m['p']); D_ = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(L, axis=0).T))]); s = 5.
    while s < D_[-1]:
        i = int(np.searchsorted(D_, s)) or 1; i = min(i, len(L)-1); t = (s-D_[i-1])/(D_[i]-D_[i-1]); p = L[i-1]+(L[i]-L[i-1])*t; d = (L[i]-L[i-1])/(D_[i]-D_[i-1]); n = np.array((d[1], -d[0])); s += 9+rg.exponential(24)
        if np.hypot(*p) > 1800: continue
        lane = rg.integers(m['k'])-(m['k']-1)/2; p = p+n*lane*3.2; big = rg.random() < .1; l, w, h = (5.4, 1.25, 3.1) if big else (2.3, .92, .95); R_ = lambda a, b, z: (*(p+d*a+n*b), z)
        for m_, a0_, a1_, w_, z0, z1 in ((CN[rg.integers(4)], -l, l, w, .5, h+.4), *([] if big else [('Dark', -1.5, .8, .74, 1.35, 1.95)]), ('Street', l, l+.05, w*.8, .9, 1.1), ('Beacon', -l-.05, -l, w*.8, .95, 1.15)): CAR.add(m_, [R_(a, b, z) for z in (z0, z1) for a, b in ((a0_, -w_), (a1_, -w_), (a1_, w_), (a0_, w_))], [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
        if rg.random() < .3: q = p+n*9; CAR.add('Street', [(q[0]+a*.5, q[1]+b*.5, 9+c_) for a, b, c_ in ((1, 0, 0), (0, 1, 0), (-1, 0, 0), (0, -1, 0), (0, 0, .4), (0, 0, -.4))], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [1, 0, 5], [2, 1, 5], [3, 2, 5], [0, 3, 5]])
place('Cars', CAR.mesh(True), AROUND)

# ── 하늘, 해, 카메라, 그림 ──────────────────────────────────────────────
w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
L_ = bpy.data.lights.new('Sun', 'SUN'); L_.angle = .01; so = bpy.data.objects.new('Sun', L_); AROUND.objects.link(so); cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_start = .5; cam.data.clip_end = 40000
r = SC.render; r.engine = 'CYCLES'; SC.cycles.samples = SAMPLES; SC.cycles.use_denoising = True; SC.cycles.max_bounces = 5; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'; r.resolution_percentage = SCALE
# 먼 곳은 공기에 옅게 묻힌다: 카메라와의 거리로 하늘빛을 섞는다
HZ = []
for m in [x for n, x in MAT.items() if n in ('Land', 'Park', 'Hill', 'CityLow', 'CityApt', 'CityTall', 'Tree', 'Road')]:
    N, K = m.node_tree.nodes, m.node_tree.links; o = N['Material Output']; cd = N.new('ShaderNodeCameraData'); a = N.new('ShaderNodeMath'); a.operation = 'MULTIPLY'; a.inputs[1].default_value = -1/15000; K.new(cd.outputs['View Distance'], a.inputs[0]); e = N.new('ShaderNodeMath'); e.operation = 'EXPONENT'; K.new(a.outputs[0], e.inputs[0]); em = N.new('ShaderNodeEmission'); mx = N.new('ShaderNodeMixShader'); K.new(e.outputs[0], mx.inputs[0]); K.new(em.outputs[0], mx.inputs[1]); K.new(N['Principled BSDF'].outputs[0], mx.inputs[2]); K.new(mx.outputs[0], o.inputs[0]); HZ.append(em)
try: cp = bpy.context.preferences.addons['cycles'].preferences; cp.compute_device_type = 'METAL'; cp.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in cp.devices]; SC.cycles.device = 'GPU'
except Exception as e: print('CPU render', e)
def mood(night):
    a, b = ((.028, .026, .050), (.004, .007, .022)) if night else ((.56, .70, .84), (.10, .26, .58)); el = ramp.color_ramp.elements; el[0].color = (*a, 1); el[1].color = (*b, 1); el[1].position = .5; bg.inputs[1].default_value = .6 if night else .9; L_.energy = .05 if night else 3.6; L_.color = (.5, .6, 1) if night else (1, .93, .82); so.rotation_euler = Vector((-.62, -.50, .55)).to_track_quat('Z', 'Y').to_euler()
    for h in HZ: h.inputs[0].default_value = (*a, 1); h.inputs[1].default_value = .5 if night else .8
    for n, c, e in (('SeamLED', (1, .95, .85), 14), ('Diagrid', (1, .95, .88), 5), ('Spandrel', (.10, .25, 1), 1.5), ('Beacon', (1, .04, .02), 25), ('Street', (1, .62, .28), 45), ('MallTop', (.95, .95, 1), 1.1), ('MallRelief', (.6, .55, 1), .35), ('ShopGlass', (1, .8, .52), 1.5), ('Filigree', (1, .30, .22), .55), ('Skylight', (1, .85, .6), .8), ('MallTeal', (1, .85, .6), .3), ('MallGold', (1, .7, .35), .4), ('Rim', (1, .9, .75), .15), ('IsleWall', (1, .72, .62), .45), ('IsleDark', (1, .75, .4), 1.6), ('PodGlass', (.9, .95, 1), .7)): b = MAT[n].node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = e if night else 0
    for n, e in (('CityLow', 1.6), ('CityApt', 1.6), ('CityTall', 1.7), ('Glass', 1.8), ('LobbyGlass', .9), ('SeamGlass', 1.)): MAT[n].node_tree.nodes['NightK'].inputs[1].default_value = e if night else 0
def shot(n, p, t, lens, w, h):
    if ONLY not in ('all', n): return
    t0 = time.time(); mood(n == 'night'); SC.view_settings.exposure = .35 if n == 'night' else .12; cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; r.resolution_x, r.resolution_y = w, h; r.filepath = f'{OUT}/preview_{n}.jpg'; r.image_settings.file_format = 'JPEG'; bpy.ops.render.render()
    for q in (88, 82, 76, 70, 64, 58, 52, 46):   # 150KB 아래로 들어갈 때까지 화질을 낮춘다
        r.image_settings.quality = q; bpy.data.images['Render Result'].save_render(r.filepath)
        if os.path.getsize(r.filepath) < 148e3: break
    print(n, round(time.time()-t0, 1), 's', flush=True)
shot('day', (-560, -900, 190), (30, -10, 235), 30, 1300, 1000); shot('night', (-560, -900, 190), (30, -10, 235), 30, 1300, 1000); shot('lantern', (-112, -148, 528), (0, 0, 505), 34, 1200, 1000); shot('base', (-215, -190, 52), (20, 12, 42), 28, 1300, 900)
bpy.context.preferences.filepaths.save_version = 0
r.filepath = '//'+'_'*1000; r.filepath = '//'   # 내 컴퓨터의 경로를 파일에 남기지 않는다
for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'   # 앞의 긴 값은 버퍼에 남은 글자를 덮는다
if EXPORT: mood(False); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/lotte_tower.blend', compress=True)
print('done', flush=True)
