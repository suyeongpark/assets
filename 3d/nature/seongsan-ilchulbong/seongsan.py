"""성산일출봉 3D 모델. 실행: python seongsan.py  (bpy 4.5, numpy)
환경 변수: VOX=3 (거친 시험), PREVIEW=day,crater (그 장면만, 내보내기 생략), OUT=폴더
자료: 표고 - produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
      해안선·길·건물·봉우리 - (c) OpenStreetMap contributors, ODbL 1.0
좌표: x 동쪽, y 북쪽, z 해발 [m], 원점 북위 33.4585도 동경 126.9415도. 높이를 과장하지 않는다."""
import os, sys, time, json, gzip
from math import pi, sin, cos, hypot, atan2, radians, degrees, tan
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
import terrain as T
from terrain import ss, noise, fbm, ridge
from mesher import nets
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.environ.get('OUT', HERE); PV = [s for s in os.environ.get('PREVIEW', '').split(',') if s]; VOX = float(os.environ.get('VOX', 1.5)); T0 = time.time()
def log(*a): print(f'[{time.time()-T0:5.0f}s]', *a, flush=True)
R = np.random.RandomState(5)

# ── 1. 응회구의 바위 결: 화구 바깥으로 약 30도 기울어 쌓인 층, 빗물이 판 골, 파도가 판 굴
def bed_of(x, y, z, dr): return z+.56*np.maximum(dr, 0)-.42*np.maximum(-dr, 0)+(fbm(x/75, y/75, o=2)-.5)*16
CAVES = [(-118, -270, 4, 30, 13, 27), (-40, -326, 4, 24, 13, 25), (22, -351, 24, 17, 6, 15), (92, -352, 5, 20, 9, 16), (-316, -84, 4, 12, 9, 15), (384, -60, 3, 14, 10, 16), (240, 280, 5, 16, 10, 16), (-100, 318, 4, 12, 9, 11)]      # x, y, z, 반지름 셋
def carve(p, H, dr, s, sd, steep):
    """바위면을 바깥(+)과 안(-)으로 미는 거리"""
    x, y, z = p.T; b = bed_of(x, y, z, dr); hi = ss(3, 12, z)
    lay = (noise(b/7.5, s/150.)-.5)*1.9+(noise(b/2.9, s/70.+9)-.5)*1.15; tilt = (noise(s/90., 4.)-.5)*1.1
    # 세로로 선 모서리와 골: 층보다 이 결이 절벽의 인상을 만든다
    u = s+tilt*z+9*noise(x/33, y/33, z/60.); a1, a2 = ss(.30, .62, noise(s/58., z/75.+1)), ss(.34, .66, noise(s/37.+7, z/38.+4)); ar = (ridge(u/47., z/420.)-.55)*13+(ridge(u/21.+.8*noise(s/50., 6.), z/110.+5)-.55)*8*(.25+.75*a1)+(ridge(u/8.3, z/34.+11)-.5)*3*(.15+.85*a2)+(fbm(s/13., z/16.+3, o=3)-.5)*5
    gul = -(1-ridge(u/61.+3, z/300.+2))**3*0-ridge(u/36.+8, z/200.+2)**5*8*ss(-4, 22, dr)
    lump = (fbm(x/30, y/30, z/34, 3)-.5)*9+(noise(x/6.2, y/6.2, z/7.)-.5)*1.6; slab = 0; top = ss(3, 16, np.abs(dr)); ar = ar*(.35+.65*top); lump = lump*(.4+.6*top)
    d = (lay+slab+gul+lump)*steep*(.35+.65*hi)
    return d
def solid(x0, x1, y0, y1, zmax, h):
    xs, ys, zs = np.arange(x0, x1, h), np.arange(y0, y1, h), np.arange(-7.5, zmax, h); X, Y = np.meshgrid(xs, ys, indexing='ij'); H, I = T.land(X, Y); gx, gy = np.gradient(H, h); g = np.hypot(gx, gy); cb = 1/np.sqrt(1+g*g)
    steep = np.maximum(ss(.85, 1.7, g), .55*ss(.52, .85, g)*ss(-2, 6, I['dr'])*ss(.42, .56, fbm(X/21, Y/21, o=3)))*ss(3, 9, I['path'])
    for _ in range(3): steep[1:-1, 1:-1] = np.maximum(steep[1:-1, 1:-1], .25*(steep[2:, 1:-1]+steep[:-2, 1:-1]+steep[1:-1, 2:]+steep[1:-1, :-2]))
    F = np.empty((len(xs), len(ys), len(zs)), np.float32); lim = 2.2*h+14*(steep > .02)
    for k, z in enumerate(zs):
        f = (H-z)*cb; m = np.abs(f) < lim
        if m.any():
            q = m & (steep > .02)
            if q.any(): f[q] += carve(np.c_[X[q], Y[q], np.full(q.sum(), z)], H[q], I['dr'][q], I['s'][q], I['sd'][q], steep[q])
        for cx, cy, cz, a, b_, c in CAVES:
            if abs(z-cz) < c+4:
                r0 = np.hypot(cx-T.C0[0], cy-T.C0[1]); ux, uy = (cx-T.C0[0])/r0, (cy-T.C0[1])/r0; i0, i1 = np.searchsorted(xs, [cx-45, cx+45]); j0, j1 = np.searchsorted(ys, [cy-45, cy+45]); w = (slice(i0, i1), slice(j0, j1)); u, v = (X[w]-cx)*ux+(Y[w]-cy)*uy, -(X[w]-cx)*uy+(Y[w]-cy)*ux; e = np.sqrt((v/a)**2+(u/b_)**2+((z-cz)/c)**2); f[w] = np.minimum(f[w], (e-1)*b_*(1+.25*noise(v/5, z/4.)))
        F[:, :, k] = f
    return nets(F, np.array([x0, y0, zs[0]]), h)
P, Q = solid(-655, 622, -374, 612, 196, VOX); log('land', len(P), len(Q))

# ── 2. 능선의 바위 봉우리: 층을 따라 갈라진 각진 바위. 정상에서 바다 쪽(동~남서)은 사진에서 센 위치
def crest_xy(th, dr=0): r = T.at_rim(np.array([th]), T.RIM_R)[0]+dr; return T.C0[0]+r*cos(th), T.C0[1]+r*sin(th)
def seen(px, f=1100, w=1280, yaw=-52, cam=T.DECK):     # 전망대에서 찍은 사진의 가로 위치 -> 능선 위의 방위
    a = radians(yaw)-np.arctan((px-w/2)/f); d = np.arange(200, 640, 1.); x, y = cam[0]+d*cos(a), cam[1]+d*sin(a); th = np.arctan2(y-T.C0[1], x-T.C0[0]); k = np.argmin(np.abs(np.hypot(x-T.C0[0], y-T.C0[1])-T.at_rim(th, T.RIM_R))+(d < 300)*50); return th[k] % (2*pi)
PIN = [(seen(px), h, w, 1) for px, h, w in [(20, 3, 6), (75, 4, 4), (100, 3, 4), (237, 6, 5), (268, 8, 5), (292, 6, 4), (320, 6, 7), (347, 9, 5), (366, 9, 4), (405, 4, 8), (460, 7, 4.5), (490, 5, 6), (535, 11, 7), (566, 9, 3.6), (600, 7, 9), (625, 5, 5), (690, 5, 4), (745, 5, 6), (800, 6, 10), (873, 6, 4), (935, 4, 6), (967, 6, 9), (1035, 6, 6), (1105, 7, 12), (1150, 5, 6), (1220, 6, 9)]]
NSEEN = len(PIN)
for th, h, w in [(-.10, 4, 5), (.02, 3, 4), (.10, 5, 4), (.22, 4, 5), (.31, 6, 5), (.40, 4, 4), (.50, 5, 6), (.58, 7, 4), (.67, 5, 5), (.76, 6, 6), (.86, 7, 5), (.96, 6, 7), (1.05, 8, 5), (1.15, 7, 6), (1.24, 9, 6), (1.34, 7, 5), (1.43, 10, 7), (1.53, 9, 6), (1.62, 11, 8),           # 북동~북: 바다에서 본 톱니 윤곽
        (1.72, 9, 6), (1.82, 7, 9), (1.93, 8, 8), (2.05, 6, 7), (2.17, 7, 7), (2.26, 7, 6), (2.33, 6, 7), (2.41, 5, 7), (2.50, 5, 7), (2.78, 6, 6), (2.88, 5, 8), (2.99, 7, 7), (3.09, 5, 6), (3.2, 6, 9), (3.32, 5, 6), (3.42, 7, 8), (3.53, 5, 6), (3.64, 6, 9), (3.76, 6, 6), (3.87, 5, 7)]: PIN.append((th % (2*pi), h, w, 0))
def rock(w, d, up, dn, seed, lean=(0, 0), h=.6, bed=(0, .5), cuts=9, tip=.2):
    """평면으로 잘린 각진 바위. 폭 w, 두께 d, 땅 위 up, 땅속 dn, tip: 꼭대기에 남는 폭의 비율"""
    r = np.random.RandomState(seed); zs = np.arange(-dn-2*h, up+3*h, h); m = max(w, d)*.8+2*h+abs(lean[1])*up*.6; xs = np.arange(-m, m+h, h); X, Y, Z = np.meshgrid(xs, xs, zs, indexing='ij'); t = np.clip(Z/up, -1, 1.2); x, y = X-lean[0]*t*up, Y-lean[1]*t*up; f = np.full(X.shape, 99., np.float32); a0 = r.rand()*6.28; ox, oy = r.uniform(-.22, .22)*w, r.uniform(-.2, .2)*d
    for k in range(cuts):
        a = a0+k/cuts*2*pi+r.uniform(-.3, .3); e = 1/np.hypot(cos(a)/(w/2), sin(a)/(d/2))*r.uniform(.82, 1.08); tp = tip*e+ox*cos(a)+oy*sin(a); sl = (e-tp)/up; f = np.minimum(f, (e-sl*np.maximum(Z, -min(dn*.6, 4.2))-.42*np.maximum(-Z-6, 0)-(x*cos(a)+y*sin(a)))/hypot(1, sl))
    for k in range(2): a = r.rand()*6.28; g = r.uniform(.5, 1.6); f = np.minimum(f, (up*r.uniform(.8, 1.05)-Z-g*((x-ox)*cos(a)+(y-oy)*sin(a)))/hypot(1, g))
    b = Z+bed[0]*x+bed[1]*y; f = f+(noise(b/1.7, seed*1.7)-.5)*w*.05+(noise(b/.7, seed*3.1+x/9)-.5)*.16+(fbm(x/2.8+seed, y/2.8, Z/2.6, 2)-.5)*w*.20
    f[0] = f[-1] = f[:, 0] = f[:, -1] = -1; f[:, :, -1] = -1; return nets(f, np.array([-m, -m, zs[0]]), h)
Hz = lambda x, y: T.land(np.atleast_1d(np.float64(x)), np.atleast_1d(np.float64(y)))[0]
RP, RQ, RN = [], [], 0
def put(p, q, x, y, z, rz):                         # 땅속 깊이 묻힌 면은 버린다
    global RN; c, s = cos(rz), sin(rz); p = np.c_[p[:, 0]*c-p[:, 1]*s+x, p[:, 0]*s+p[:, 1]*c+y, p[:, 2]+z]; q = q[~(p[:, 2] < Hz(p[:, 0], p[:, 1])-4.5)[q].all(1)]; u, k = np.unique(q, return_inverse=True); RP.append(p[u]); RQ.append(k.reshape(q.shape)+RN); RN += len(u)
def root(x, y, z, w): a = np.arange(8)*pi/4; return float(np.clip(z-Hz(x+w*.5*np.cos(a), y+w*.5*np.sin(a)).min()+4, 7, 34))   # 가파른 벽 위로 내민 바위는 벽까지 뿌리를 내린다
hr = .55 if VOX < 2 else .9
for i, (th, h, w, sn) in enumerate(PIN):
    x, y = crest_xy(th, R.uniform(-1.5, 1.5)); hh = np.concatenate([Hz(x+a, y+b) for a in (-2, 0, 2) for b in (-2, 0, 2)]); z = np.sort(hh)[4]; k = R.uniform(1.35, 1.7); w *= k; h *= .82 if sn else .46; p, q = rock(w, w*R.uniform(.5, .72), h, root(x, y, z, w), 100+i, (0, R.uniform(-.05, .3)), hr, (0, -.45), 6+i % 4, R.uniform(.08, .34)); put(p, q, x, y, z, th+pi/2)
# 비탈에 드러난 바위: 서쪽과 북서·남서 사면 (자리는 추정)
NOUT = 0
while NOUT < 60:
    th = R.uniform(1.7, 4.6); b = 8+82*R.rand()**1.3; x, y = crest_xy(th, b); H, I = T.land(np.array([x]), np.array([y])); z = H[0]
    if z < 62 or I['path'][0] < 6: continue
    w = R.uniform(7, 17); p, q = rock(w, w*R.uniform(.28, .5), w*R.uniform(.28, .62), root(x, y, z, w), 300+NOUT, (0, R.uniform(-.2, .2)), hr*1.25, (0, -.5), 6+NOUT % 4, R.uniform(.1, .5)); put(p, q, x, y, z-.8, th+R.uniform(-.35, .35)); NOUT += 1
# 탐방로 옆 바위: 등경돌(위로 갈수록 벌어지며 길 쪽으로 기운 선돌)과 계단이 지나는 바위들
def beside(name, frac, side, off): w = T.WAY[name]; k = int(frac*(len(w)-2)); d = w[k+1]-w[k]; n = np.array([-d[1], d[0]])/hypot(d[0], d[1]); return w[k, 0]+n[0]*side*off, w[k, 1]+n[1]*side*off, w[k, 2], atan2(d[1], d[0])
x, y, z, a = beside('up', .70, 1, 5.2); p, q = rock(6.0, 4.2, 9.5, 5, 7, (0, -.26), hr*.7, (.1, .55), 8, .55); put(p, q, x, y, z, a); DGD = (x, y, z, a)
for i, (n, f, sd_, o, w, h) in enumerate([('up', .80, 1, 4.6, 6, 6), ('up', .80, -1, 4.8, 7, 5.5), ('up', .62, -1, 5.5, 7, 6), ('up', .90, 1, 4.5, 5, 3.2), ('down', .22, 1, 5, 6, 6), ('down', .30, -1, 4.6, 5, 7), ('down', .42, 1, 5, 6, 5), ('up', .56, 1, 6, 5, 8)]): x, y, z, a = beside(n, f, sd_, o); p, q = rock(w, w*.75, h, 5, 40+i, (0, .1*sd_), hr*.8, (.05, .4), 8, .6); put(p, q, x, y, z, a)
RP, RQ = np.vstack(RP), np.vstack(RQ); log('rocks', len(PIN), len(RQ))

# ── 3. Blender 물체와 재질
import bpy
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; SC.unit_settings.system = 'METRIC'
def coll(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
MODEL, AROUND = coll('Ilchulbong'), coll('Surroundings'); MAT = {}
def mat(n, col, rough=.95, metal=0., emit=None, vcol=False, alpha=1., bump=0., bscale=1.):
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Specular IOR Level'].default_value = .25
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0
    if alpha < 1: b.inputs['Alpha'].default_value = alpha
    if vcol: a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; nt.links.new(a.outputs[0], b.inputs['Base Color'])
    MAT[n] = m; return m
mat('Land', (.2, .25, .1), vcol=True); mat('Rock', (.15, .14, .12), vcol=True); mat('Paving', (.17, .165, .16)); mat('Step', (.25, .235, .215)); mat('Timber', (.13, .075, .045)); mat('Pine', (.03, .06, .02), vcol=True); mat('Shrub', (.06, .11, .03), vcol=True); mat('Bark', (.09, .06, .045)); mat('SeaPlate', (.012, .06, .09), .12)
mat('Around', (.2, .25, .1), vcol=True); mat('House', (.6, .6, .58), vcol=True); mat('Concrete', (.42, .41, .39)); mat('White', (.8, .8, .78)); mat('RedPaint', (.5, .04, .03)); mat('Lamp', (1, .8, .5), emit=(1, .66, .34)); mat('Beam', (1, 1, 1), emit=(.85, 1, .92))
def mesh(name, V, F, m, col=None, smooth=True, to=MODEL, attrs=None):
    me = bpy.data.meshes.new(name); V = np.asarray(V, np.float32); F = np.asarray(F, np.int32); k = F.shape[1]; me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(len(F))*k); me.polygons.foreach_set('use_smooth', np.full(len(F), smooth)); me.update(); me.validate()
    if col is not None: a = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.clip(col, 0, 1), np.ones(len(col))].astype(np.float32).ravel())
    me.materials.append(MAT[m]); o = bpy.data.objects.new(name, me); to.objects.link(o); return o
def read(o):
    me = o.data; V = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', V); me.calc_loop_triangles(); F = np.empty(len(me.loop_triangles)*3, np.int32); me.loop_triangles.foreach_get('vertices', F); return V.reshape(-1, 3).astype(float), F.reshape(-1, 3)
def normals(V, F):
    n = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], n)
    return N/np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
def simplify(V, F, tris):
    o = mesh('tmp', V, F, 'Land'); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris/(len(F)*(F.shape[1]-2))); bpy.context.view_layer.update(); ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = bpy.data.objects.new('q', bpy.data.meshes.new_from_object(ev)); r = read(q); bpy.data.objects.remove(o); bpy.data.objects.remove(q); return r
keep = ~(P[Q][:, :, 2] < -4.5).all(1); Q = Q[keep]; u, inv = np.unique(Q, return_inverse=True); P, Q = P[u], inv.reshape(Q.shape); LV, LF = simplify(P, Q, 400000 if VOX < 2 else 200000); LN = normals(LV, LF); log('simplified', len(LV), len(LF)); RP, RF = simplify(RP, RQ, 230000); RNm = normals(RP, RF)

# ── 4. 빛 가려짐과 표면 구분: 바위, 덤불, 모래, 길
AS = 4.; ax, ay = np.arange(-700, 680, AS), np.arange(-460, 700, AS); AX, AY = np.meshgrid(ax, ay, indexing='ij'); AH = T.land(AX, AY)[0]; HOR = []
for k in range(12):
    a = k/12*2*pi; best = np.zeros_like(AH)
    for d in (1, 2, 3, 5, 8, 12, 18, 27): i, j = int(round(cos(a)*d)), int(round(sin(a)*d)); e = (np.roll(AH, (-i, -j), (0, 1))-AH)/(AS*hypot(i, j)+1e-9) if (i or j) else -9; best = np.maximum(best, e)
    HOR.append(best)
def occ(V, N):
    i, j = np.clip(np.round((V[:, 0]+3*N[:, 0]+700)/AS).astype(int), 0, len(ax)-1), np.clip(np.round((V[:, 1]+3*N[:, 1]+460)/AS).astype(int), 0, len(ay)-1); t = 0
    for k, h in enumerate(HOR): a = k/12*2*pi; hh = np.maximum(h[i, j]*AS-(V[:, 2]-AH[i, j]), 0)/AS; s = 1/np.sqrt(1+hh*hh); t = t+s*s
    return np.clip(t/12*(.62+.38*(.5+.5*N[:, 2])), 0, 1)
def surface(V, N, isrock=False):
    x, y, z = V.T; _, I = T.land(x, y); dr, s, sd, pd = I['dr'], I['s'], I['sd'], I['path']; n1, n2, n3 = fbm(x/34, y/34, z/34), fbm(x/9, y/9, z/9, 3), noise(x/3.1, y/3.1, z/3.1); field = I['west']*ss(74, 58, z)*ss(-215, -255, x)
    rk = 1-ss(.50, .74, N[:, 2]+(n1-.5)*.55+(n2-.5)*.35); rk = np.maximum(rk, ss(7, 2.5, np.abs(dr))*ss(.92, .75, N[:, 2])*(n2 > .38)); shelf = ss(9, 4.5, z)*ss(34, 12, sd)*(1-ss(-480, -700, x)*ss(300, 200, y)*.6); rk = np.maximum(rk, shelf)
    cove = ((x > -300) & (x < -196) & (y > 300) & (y < 466) & (z < 11)); wb = (x < -500) & (y < 330) & (z < 6); sand = np.where(cove | wb, ss(.62, .80, N[:, 2])*ss(9, 5, z)*(n2+.35*ss(-292, -270, x) < .78), 0.); rk = rk*(1-sand)
    if isrock: rk = np.maximum(1-ss(.62, .95, N[:, 2]+(n2-.5)*.5)*(n1 > .42)*.75, .25); sand = sand*0; field = field*0
    shr = np.clip(ss(.44, .60, n1*.55+n2*.45+.10*ss(0, 30, dr)*ss(120, 70, z)-.22*(dr < -45)), 0, 1)*(1-field); wood = ss(.40, .52, fbm(x/50+4, y/50, o=3)+.12*ss(70, 90, z))*ss(-196, -225, x+.12*y)*ss(46, 58, z)*ss(118, 100, z)*ss(-120, -60, y)*ss(230, 190, y)*(pd > 5); shr = np.maximum(shr, wood)*(1-rk*.8)*(1-sand); pa = ss(2.4, 1.5, pd)*(1-rk); inner = ss(-1, -7, dr); rk = rk*(1-.86*ss(-5, -13, dr+4*(n2-.5))*(1-ss(.60, .74, n1*.6+n2*.4))) if not isrock else rk; wall = inner*ss(-118, -46, dr)*ss(.985, .93, N[:, 2])*(.75+.5*n1); shr = np.maximum(shr, wall*ss(.36, .56, n2*.6+n1*.4)*(1-rk*.8)*.95)
    return dict(rock=np.clip(rk, 0, 1), shrub=np.clip(shr, 0, 1), sand=np.clip(sand, 0, 1), path=pa, field=np.clip(field, 0, 1), dr=dr, s=s, n1=n1, n2=n2, n3=n3, bed=bed_of(x, y, z, dr), wood=wood, inner=inner, wall=wall, ao=occ(V, N)*(1-.52*wall))
mix = lambda a, b, t: a+(b-a)*np.asarray(t)[:, None]
def paint(V, N, S):       # 여름 색
    z = V[:, 2]; b = S['bed']; C = lambda *c: np.array(c, float)[None]
    st = .5*noise(b/2.1, S['s']/90)+.3*noise(b/.8, S['s']/40)+.2*S['n3']; rock = mix(C(.075, .066, .060), C(.27, .235, .20), np.clip(st*1.15-.1+.25*(S['n1']-.5), 0, 1)); white = ss(-60, 30, V[:, 0])*ss(-255, -300, V[:, 1])*ss(8, 22, z)*ss(80, 55, z)*ss(.45, .70, noise(b/5., S['s']/70)+.25*(S['n2']-.5)); rock = mix(rock, C(.46, .43, .38), white*.8); rock = mix(rock, C(.045, .042, .040), ss(7, 2, z+3*(S['n2']-.5)))
    g = mix(C(.085, .135, .032), C(.17, .20, .06), np.clip(S['n2']*1.3-.2, 0, 1)); g = mix(g, C(.17, .215, .062), S['field']*.8); q = np.clip(.5*S['n3']+.5*noise(V[:, 0]/5.2, V[:, 1]/5.2)+.7*(S['n1']-.5), 0, 1); g = mix(g, mix(C(.045, .078, .022), C(.165, .19, .066), ss(.26, .72, q)), S['inner']); g = mix(g, C(.19, .115, .05), S['inner']*ss(.55, .66, fbm(V[:, 0]/38+9, V[:, 1]/38))*ss(-75, -100, S['dr'])*ss(-190, -140, S['dr'])*.55); g = mix(g, C(.034, .062, .019), S['shrub']*(.75+.25*S['n3'])); c = mix(g, rock, S['rock']); c = mix(c, C(.095, .075, .062), S['sand']); c = mix(c, C(.20, .175, .14), S['path']*.8); return c*(.45+.55*S['ao'])[:, None]
LS, RS_ = surface(LV, LN), surface(RP, RNm, True); LC, RC = paint(LV, LN, LS), paint(RP, RNm, RS_); mesh('Landform', LV, LF, 'Land', LC); mesh('Pinnacles', RP, RF, 'Rock', RC, False); log('painted')

# ── 5. 탐방로: 돌길, 계단, 나무 난간, 정상 전망대, 우뭇개
class Part:
    def __init__(s): s.v, s.f, s.n = [], [], 0
    def add(s, v, f): s.v.append(np.asarray(v, float)); s.f.append(np.asarray(f)+s.n); s.n += len(v)
    def box(s, c, d, a=0, tilt=0):
        q = np.array([(i, j, k) for k in (-.5, .5) for j in (-.5, .5) for i in (-.5, .5)])*d; x = q[:, 0]*cos(tilt)-q[:, 2]*sin(tilt); z = q[:, 0]*sin(tilt)+q[:, 2]*cos(tilt); y = q[:, 1]; s.add(np.c_[x*cos(a)-y*sin(a), x*sin(a)+y*cos(a), z]+c, [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]])
    def bar(s, a, b, w):
        a, b = np.array(a, float), np.array(b, float); d = b-a; L = np.linalg.norm(d); s.box((a+b)/2, (L, w, w), atan2(d[1], d[0]), np.arcsin(d[2]/L))
    def done(s, name, m, col=None, to=None): return mesh(name, np.vstack(s.v), np.vstack(s.f), m, col, False, to or MODEL)
STAIR, PAVE, WOOD = Part(), Part(), Part(); NSTEP = {}
for n, w in T.WAY.items():
    d = np.gradient(w, axis=0); L = np.hypot(d[:, 0], d[:, 1]); nrm = np.c_[-d[:, 1]/L, d[:, 0]/L]; sl = np.convolve(np.pad(np.abs(d[:, 2])/L, 4, mode='edge'), np.ones(9)/9, 'valid'); st = sl > .17; wid = {'up': 3.2, 'gate': 4.2}.get(n, 2.4); W2 = np.where(st, 1.25, wid/2)
    E1, E2 = w+np.c_[nrm*W2[:, None], np.zeros(len(w))], w-np.c_[nrm*W2[:, None], np.zeros(len(w))]; up = np.array([0, 0, .06]); k = len(w)
    PAVE.add(np.vstack([E1+up, E2+up, E1-[0, 0, .5], E2-[0, 0, .5]]), [q for i in range(k-1) if not (st[i] and st[i+1]) for q in ([i+k, i+k+1, i+1, i], [i, i+1, i+2*k+1, i+2*k], [i+k+1, i+k, i+3*k, i+3*k+1])])
    ln = np.r_[0, np.cumsum(np.hypot(*np.diff(w[:, :2], axis=0).T))]; c = 0
    for i in range(k-1):                   # 계단: 한 단 약 17cm
        if not (st[i] and st[i+1]): continue
        dz = w[i+1, 2]-w[i, 2]; m = max(1, int(round(abs(dz)/.17))); run = (ln[i+1]-ln[i])/m; a = atan2(w[i+1, 1]-w[i, 1], w[i+1, 0]-w[i, 0]); c += m
        for j in range(m): t = (j+.5)/m; STAIR.box(w[i]+(w[i+1]-w[i])*t+[0, 0, .02-.2+abs(dz)/m/2], (run*1.06, 2.5, .4), a)
    NSTEP[n] = c
    for side, E in ((1, E1), (-1, E2)):
        if n in ('gate',) and side < 0: continue
        pp = E[::1]+np.c_[nrm*.12*side, np.zeros(k)]; last = None
        for i in range(0, k, 1):
            q = pp[i]
            if np.hypot(*(q[:2]-T.DECK[:2])) < 7.5 or any(np.hypot(o[:, 0]-q[0], o[:, 1]-q[1]).min() < 2.6 for m_, o in T.WAY.items() if m_ != n): last = None; continue
            WOOD.box(q+[0, 0, .5], (.13, .13, 1.15), 0)
            if last is not None and np.linalg.norm(q-last) < 3.5:
                for h in (.52, .98): WOOD.bar(last+[0, 0, h], q+[0, 0, h], .09)
            last = q
dx, dy, dz = T.DECK; a0 = atan2(T.C0[1]-dy, T.C0[0]-dx); ux, uy = cos(a0), sin(a0)           # 정상 전망대: 화구를 보고 앉는 계단식 나무 마루
for k in range(6): r_ = -3+k*1.9; hh = dz+.55-k*.42; WOOD.box((dx+ux*r_, dy+uy*r_, hh-.55), (1.9, 15-k*.5, 1.1), a0)
WOOD.box((dx-ux*6.4, dy-uy*6.4, dz+.02), (5, 13, .3), a0); e = []
for r_, h_ in ((8.0, dz-1.55), (-9.0, dz+.15)):
    for j in range(9): t = (j-4)*1.6; q = np.array([dx+ux*r_-uy*t, dy+uy*r_+ux*t, h_]); WOOD.box(q+[0, 0, .6], (.13, .13, 1.2), a0); j and [WOOD.bar(l_+[0, 0, h], q+[0, 0, h], .09) for h in (.55, 1.1)]; l_ = q
STAIR.done('Steps', 'Step'); PAVE.done('Paving', 'Paving'); WOOD.done('Timber', 'Timber'); log('trail', NSTEP)
# 절벽 밑 너덜과 우뭇개의 검은 바위
def lump(seed, cuts=11):
    r = np.random.RandomState(seed); g = np.linspace(-1.2, 1.2, 12); X, Y, Z = np.meshgrid(g, g, g, indexing='ij'); f = np.full(X.shape, 9.)
    for k in range(cuts): v = r.randn(3); v[2] = abs(v[2])*.8 if k else -1; v /= np.linalg.norm(v); f = np.minimum(f, r.uniform(.62, .95)-(X*v[0]+Y*v[1]+Z*v[2]))
    f += (fbm(X*1.3+seed, Y*1.3, Z*1.3, 2)-.5)*.35; f[0] = f[-1] = f[:, 0] = f[:, -1] = f[:, :, 0] = f[:, :, -1] = -.1; p, q = nets(f, np.array([-1.2]*3), g[1]-g[0]); return simplify(p, q, 130)
LUMP = [lump(s) for s in range(3)]; BO = []; r = np.random.RandomState(3)
while len(BO) < 900:
    x, y = r.uniform(-320, 420, 400), r.uniform(-370, 480, 400); H, I = T.land(x, y); sd = I['sd']; ok = (sd > -9) & (sd < 26) & (H < 9) & ~((x < -205) & (y > 325) & (sd > 14)); cv = (x < -120) & (y > 300); ok &= r.rand(400) < np.where(cv, 1, .55)*np.exp(-np.abs(sd-4)/9)
    for q in np.flatnonzero(ok): s = r.uniform(.5, 1.5)+2.6*r.rand()**5; BO.append((x[q], y[q], max(H[q], -1.2)+s*.18, s, r.rand()*6.28, r.randint(3)))
BO = np.array(BO[:900]); g = Part()
for x, y, z, s, a, k in BO: p, q = LUMP[int(k)]; g.add(np.c_[(p[:, 0]*cos(a)-p[:, 1]*sin(a))*s+x, (p[:, 0]*sin(a)+p[:, 1]*cos(a))*s+y, p[:, 2]*s*.8+z], q)
BV, BF = np.vstack(g.v), np.vstack(g.f); BN = normals(BV, BF); c = .045+.10*noise(BV[:, 0]/1.7, BV[:, 1]/1.7, BV[:, 2])[:, None]*ss(.2, 4, BV[:, 2])[:, None]; mesh('Boulders', BV, BF, 'Rock', c*np.array([1.05, .97, .9]), False)

# ── 6. 나무와 덤불 (해송 숲은 서쪽 산허리와 정상 둘레, 덤불은 비탈과 화구 가장자리)
def pine(seed):
    r = np.random.RandomState(seed); V, F, n = [], [], 0; lean = r.uniform(-.12, .12, 2)
    for k in range(7):
        z = .40+.60*(k/6)**.9; a = k*2.4+r.rand(); q = .34*(1-(z-.4)/.75)*r.uniform(.75, 1.2); cx, cy = cos(a)*q*.75+lean[0]*z, sin(a)*q*.75+lean[1]*z; m = 6; R0 = .15+.17*(1-z)*r.uniform(.8, 1.3); a_ = np.arange(m)/m*2*pi+r.rand(); rr = R0*r.uniform(.75, 1.25, m)
        v = np.vstack([np.c_[cx+rr*np.cos(a_), cy+rr*np.sin(a_), np.full(m, z-.03)+r.uniform(-.02, .02, m)], np.c_[cx+rr*.6*np.cos(a_+.5), cy+rr*.6*np.sin(a_+.5), np.full(m, z+.055)], [[cx, cy, z+.09], [cx, cy, z-.045]]]); V.append(v); F += [[n+i, n+(i+1) % m, n+m+i] for i in range(m)]+[[n+(i+1) % m, n+m+(i+1) % m, n+m+i] for i in range(m)]+[[n+m+i, n+m+(i+1) % m, n+2*m] for i in range(m)]+[[n+(i+1) % m, n+i, n+2*m+1] for i in range(m)]; n += len(v)
    leaf = len(F); a = np.arange(5)/5*2*pi; tr = lambda q, z: np.c_[np.cos(a)*q+lean[0]*z, np.sin(a)*q+lean[1]*z, np.full(5, z)]; V.append(np.vstack([tr(.022, -.05), tr(.016, .5), tr(.006, .95)])); F += [f for l in (0, 5) for i in range(5) for f in ([n+l+i, n+l+(i+1) % 5, n+l+5+i], [n+l+(i+1) % 5, n+l+5+(i+1) % 5, n+l+5+i])]; return np.vstack(V), np.array(F), leaf
def bush(seed): p, q = lump(20+seed, 7); p = p*[.62, .62, .5]; return simplify(p, q, 46)
def pine2(seed, n, leaf):            # 가까이서 보는 해송: 가지 끝마다 바늘잎 뭉치
    p, q, lf = pine(seed); r = np.random.RandomState(seed+50); T_, FT = p[-15:], q[lf:]-(len(p)-15); V, F, m = [T_], [FT], 15; nc = 13
    for k in range(nc):
        z = .42+.54*(k/(nc-1))**.85; a = k*2.4+r.rand()*.7; q_ = .36*(1-(z-.42)/.68)*r.uniform(.6, 1.1); c = np.array([cos(a)*q_, sin(a)*q_, z]); b0 = np.array([0, 0, z-.10]); w = .008; V.append([b0+[0, 0, w], b0-[0, 0, w], c]); F.append([[m, m+1, m+2]]); m += 3
        d = r.randn(n, 3); d[:, 2] = np.abs(d[:, 2])*.9-.25; d /= np.linalg.norm(d, axis=1)[:, None]; e = c+d*[.15, .15, .075]*r.uniform(.55, 1.05, (n, 1))*(1.25-.5*z); u = np.cross(d, r.randn(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; s = leaf*r.uniform(.7, 1.3, (n, 1)); t = d*.75+[0, 0, .45]; V.append(np.stack([e-u*s*.34, e+u*s*.34, e+t*s*2.2], 1).reshape(-1, 3)); F.append(np.arange(3*n).reshape(-1, 3)+m); m += 3*n
    return np.vstack(V), np.vstack(F)
def puff(seed, n, leaf, core=0):      # 잎 무더기: 울퉁불퉁한 덩어리 겉에 잎 조각을 바깥을 보게 흩는다. 관목과 풀숲
    r = np.random.RandomState(seed); d = r.randn(n, 3); d[:, 2] = np.abs(d[:, 2])*1.1-.18; d /= np.linalg.norm(d, axis=1)[:, None]; R0 = .80+.42*(noise(d[:, 0]*2.1+seed*3.7+9, d[:, 1]*2.1+9, d[:, 2]*2.1+9)-.35); c = d*R0[:, None]*[.62, .62, .56]*r.uniform(.80, 1.04, (n, 1)); c[:, 2] = np.maximum(c[:, 2], .02); nn = d+r.randn(n, 3)*.42; nn /= np.linalg.norm(nn, axis=1)[:, None]; u = np.cross(nn, r.randn(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; v = np.cross(nn, u); s = leaf*r.uniform(.7, 1.35, (n, 1)); V = np.stack([c-u*s, c-v*s*.62, c+u*s, c+v*s*.62], 1).reshape(-1, 3); i = np.arange(n)[:, None]*4; F = np.vstack([i+[0, 1, 2], i+[0, 2, 3]])
    if core: p, q = bush(seed % 2); p = p*.70; V = np.vstack([V, p]); F = np.vstack([F, q+4*n])
    return V, F
PINES, BUSH = [pine(s) for s in range(3)], [bush(s) for s in range(2)]; PUFF, PUFFL = [puff(s, 260, .062, 1) for s in range(2)], [puff(s, 20, .20, 1) for s in range(2)]; CLUMP, CLUMPL = [puff(s+5, 96, .082) for s in range(2)], [puff(s+5, 17, .215) for s in range(2)]; PINE2 = [pine2(s, 96, .036) for s in range(3)]; TR, SH = [], []; r = np.random.RandomState(8)
while len(TR) < 2100 or len(SH) < 4200:
    x, y = r.uniform(-420, 380, 3000), r.uniform(-300, 330, 3000); H, I = T.land(x, y); e = 1.5; sx = (T.land(x+e, y)[0]-T.land(x-e, y)[0])/3; sy = (T.land(x, y+e)[0]-T.land(x, y-e)[0])/3; nz = 1/np.sqrt(1+sx*sx+sy*sy); N = np.c_[-sx*nz, -sy*nz, nz]; V = np.c_[x, y, H]; S = surface(V, N); free = (I['path'] > 3.4) & (H > 9) & (S['rock'] < .45) & (np.hypot(x-dx, y-dy) > 13) & ~((np.hypot(x-dx, y-dy) < 46) & (I['dr'] < 0)); rim = np.abs(I['dr'])
    pt = S['wood']*.95+.10*ss(26, 8, rim)*(H > 118)*(rim > 6)+.05*(S['shrub'] > .6)*(I['dr'] > 0)+.022*(I['dr'] < -16)*(I['dr'] > -62)*(S['rock'] < .3)
    for q in np.flatnonzero(free & (r.rand(3000) < pt)):
        if len(TR) < 2100: TR.append((x[q], y[q], H[q]-.2, r.uniform(3.6, 7.2)*(1 if S['wood'][q] > .4 else .62), r.rand()*6.28, r.randint(3)))
    ps = S['shrub']*(I['dr'] > -30)*.55*(nz > .55)+.045*(I['dr'] < -30)*(fbm(x/21, y/21) > .46)+.16*ss(-14, -30, I['dr'])*ss(-105, -60, I['dr'])+.22*ss(-60, -20, I['dr'])*(I['dr'] < 0)
    for q in np.flatnonzero(free & (r.rand(3000) < ps)):
        if len(SH) < 4200: SH.append((x[q], y[q], H[q]-.15, r.uniform(.9, 2.6), r.rand()*6.28, r.randint(2)))
# 전망대 아래 안쪽 비탈: 난간 너머로 내려다보이는 해송과 덤불 (사진 039, 113과 같은 구도. 한 그루씩의 자리는 추정)
for i in range(46):
    a, q = -.55+(1 if i % 2 else -1)*r.uniform(.30, .95), r.uniform(19, 52); x, y = T.DECK[0]+q*cos(a), T.DECK[1]+q*sin(a); z = float(T.land(np.array([x]), np.array([y]))[0][0]); big = i < 26; (TR if big else SH).append((x, y, z-.2, r.uniform(3.4, 5.6) if big else r.uniform(1.6, 3), r.rand()*6.28, i % 3 if big else i % 2))
x, y = r.uniform(-170, 340, 90000), r.uniform(-310, 260, 90000); H, I = T.land(x, y); e = np.hypot(x-T.DECK[0], y-T.DECK[1]); k = (I['dr'] < -5) & (H > 60) & (I['path'] > 3) & (e > 12) & (r.rand(90000) < .16+.62*ss(.40, .60, fbm(x/17+3, y/17))); x, y, H = x[k][:15000], y[k][:15000], H[k][:15000]
n = 14000; a, q = r.uniform(-1.75, .65, n), 9+70*np.sqrt(r.rand(n)); x2, y2 = T.DECK[0]+q*np.cos(a), T.DECK[1]+q*np.sin(a); H2, I = T.land(x2, y2); k = (I['dr'] < -4) & (I['path'] > 2.5) & (r.rand(n) < .25+.6*ss(.38, .58, fbm(x2/7+3, y2/7))); x, y, H = np.r_[x, x2[k][:5000]], np.r_[y, y2[k][:5000]], np.r_[H, H2[k][:5000]]; SC_ = np.c_[x, y, H-.12, r.uniform(.8, 1.9, len(x))*(.75+.6*ss(.35, .65, fbm(x/29, y/29))), r.rand(len(x))*6.28, r.randint(0, 2, len(x))]
TR, SH = np.array(TR), np.array(SH); log('scrub', len(SC_)); log('trees', len(TR), 'shrubs', len(SH))
def scatter(name, src, L, m, z=1., tone=(.034, .062, .019), to=MODEL):     # 원본 하나를 점마다 세우는 지오메트리 노드. 점에 크기, 방향, 색조가 들어 있다
    nt = MAT[m].node_tree; b = nt.nodes['Principled BSDF'].inputs['Base Color']; col = b.links[0].from_socket; at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_type = 'INSTANCER'; at.attribute_name = 'tone'; mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY'; nt.links.new(col, mx.inputs[0]); nt.links.new(at.outputs['Vector'], mx.inputs[1]); nt.links.new(mx.outputs[0], b)
    rr = np.random.RandomState(1)
    for k, s_ in enumerate(src):
        q = L[L[:, 5] == k]; p = np.asarray(s_[0]); one = mesh(f'{name}Source{k}', p*[1, 1, z], s_[1], m, np.repeat(.55+.75*np.clip(p[:, 2:3], 0, 1), 3, 1), False, SOURCE); me = bpy.data.meshes.new(f'{name}{k}'); me.vertices.add(len(q)); me.vertices.foreach_set('co', q[:, :3].astype(np.float32).ravel()); o = bpy.data.objects.new(f'{name}{k}', me); to.objects.link(o)
        for n, ty, v in (('size', 'FLOAT', q[:, 3]), ('turn', 'FLOAT', q[:, 4]), ('tone', 'FLOAT_VECTOR', np.array(tone)*rr.uniform(.75, 1.4, (len(q), 1))*rr.uniform([.85, .92, .8], [1.25, 1.1, 1.2], (len(q), 3)))): me.attributes.new(n, ty, 'POINT').data.foreach_set('vector' if v.ndim > 1 else 'value', v.astype(np.float32).ravel())
        ng = bpy.data.node_groups.new(f'{name}{k}', 'GeometryNodeTree'); ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry'); N = ng.nodes.new; gi, go, ins, ob, cx, a1, a2 = N('NodeGroupInput'), N('NodeGroupOutput'), N('GeometryNodeInstanceOnPoints'), N('GeometryNodeObjectInfo'), N('ShaderNodeCombineXYZ'), N('GeometryNodeInputNamedAttribute'), N('GeometryNodeInputNamedAttribute'); ob.inputs['Object'].default_value = one; a1.inputs[0].default_value = 'size'; a2.inputs[0].default_value = 'turn'
        for u, w in ((gi.outputs[0], ins.inputs['Points']), (ob.outputs['Geometry'], ins.inputs['Instance']), (a1.outputs[0], ins.inputs['Scale']), (a2.outputs[0], cx.inputs[2]), (cx.outputs[0], ins.inputs['Rotation']), (ins.outputs[0], go.inputs[0])): ng.links.new(u, w)
        o.modifiers.new('Scatter', 'NODES').node_group = ng
SOURCE = coll('Sources'); SOURCE.hide_render = SOURCE.hide_viewport = True
scatter('Pines', PINE2, TR, 'Pine', tone=(.026, .048, .018)); scatter('Shrubs', PUFF, SH, 'Shrub'); mat('Scrub', (.12, .16, .05), vcol=True); scatter('Scrub', CLUMP, SC_, 'Scrub', tone=(.092, .118, .036))

# ── 7. 주변: 해안선, 마을, 우도, 섭지코지, 오름, 한라산
def jfa(mask, h):       # 마스크까지의 거리 [m]
    ny, nx = mask.shape; iy, ix = np.where(mask, np.arange(ny)[:, None], -9999), np.where(mask, np.arange(nx)[None], -9999); Yy, Xx = np.mgrid[0:ny, 0:nx]; best = (iy-Yy)**2.+(ix-Xx)**2.; st = 1 << int(np.ceil(np.log2(max(nx, ny))))-1
    while st >= 1:
        for a in (-st, 0, st):
            for b in (-st, 0, st):
                if a == b == 0: continue
                y0, y1, x0, x1 = max(0, a), ny+min(0, a), max(0, b), nx+min(0, b); s = (slice(y0-a, y1-a), slice(x0-b, x1-b)); t = (slice(y0, y1), slice(x0, x1)); d = (iy[s]-Yy[t])**2.+(ix[s]-Xx[t])**2.; m = d < best[t]; best[t] = np.where(m, d, best[t]); iy[t] = np.where(m, iy[s], iy[t]); ix[t] = np.where(m, ix[s], ix[t])
        st //= 2
    return np.sqrt(best)*h
from PIL import Image, ImageDraw
COAST = T.lines('coast')
def rings():      # 끊긴 해안선을 이어 고리로. 제주 본섬은 서쪽 화면 밖으로 닫는다
    L = [l for l in COAST if len(l) > 1]; out = []
    while L:
        p = L.pop(0); go = True
        while go:
            go = False
            for i, q in enumerate(L):
                if np.hypot(*(p[-1]-q[0])) < 2: p = np.vstack([p, q[1:]]); L.pop(i); go = True; break
                if np.hypot(*(q[-1]-p[0])) < 2: p = np.vstack([q, p[1:]]); L.pop(i); go = True; break
        if np.hypot(*(p[0]-p[-1])) > 5: p = np.vstack([p, [(-60000, p[-1][1]), (-60000, p[0][1])]]) if np.ptp(p[:, 1]) > 4000 else p
        out.append(p)
    return out
RING = rings(); log('coast rings', [(len(p), int(np.ptp(p[:, 0]))) for p in RING if len(p) > 60])
def landmask(x0, x1, y0, y1, h):
    w, hh = int((x1-x0)/h), int((y1-y0)/h); im = Image.new('L', (w, hh), 0); d = ImageDraw.Draw(im); px = lambda p: [((a-x0)/h-.5, (b-y0)/h-.5) for a, b in p]
    for p in RING: d.polygon(px(p), fill=1)
    for p in T.lines('water'):
        if len(p) > 3 and np.ptp(p[:, 0]) > 60: d.polygon(px(p), fill=0)
    m = np.array(im) > 0; xs, ys = x0+(np.arange(w)+.5)*h, y0+(np.arange(hh)+.5)*h; X, Y = np.meshgrid(xs, ys); lag = (X < -1000) & (X > -3000) & (Y > -1200) & (Y < 1700) & (T.dem(X, Y) < .12); m &= ~lag        # 안쪽 바다(통밭알)
    for p in T.lines('piers'):
        im2 = Image.new('L', (w, hh), 0); (ImageDraw.Draw(im2).polygon if np.hypot(*(p[0]-p[-1])) < 3 else ImageDraw.Draw(im2).line)(px(p), fill=1); m |= np.array(im2) > 0
    return X, Y, m
MX, MY, MM = landmask(-2048, 1024, -1024, 1024, 2.); box = (MX > -790) & (MX < 640) & (MY > -400) & (MY < 640); MH = np.zeros(MX.shape); MH[box] = T.land(MX[box], MY[box])[0]; near = (MX > -640) & (MX < 640) & (MY > -400) & (MY < 640) & ~((MX < -420) & (MY > 560)); MM = np.where(near, MH > 0, MM)
SDF_A = np.where(MM, jfa(~MM, 2.), -jfa(MM, 2.)); WX, WY, WM = landmask(-8192, 8192, -8192, 8192, 16.); SDF_B = np.where(WM, jfa(~WM, 16.), -jfa(WM, 16.)); log('shore distance')
def bil(G, x, y, x0, y0, h): u, v = np.clip((x-x0)/h-.5, 0, G.shape[1]-1.01), np.clip((y-y0)/h-.5, 0, G.shape[0]-1.01); i, j = u.astype(int), v.astype(int); u, v = u-i, v-j; return (G[j, i]*(1-u)+G[j, i+1]*u)*(1-v)+(G[j+1, i]*(1-u)+G[j+1, i+1]*u)*v
def shore(x, y): x, y = np.asarray(x, float), np.asarray(y, float); a = (x > -2046) & (x < 1022) & (np.abs(y) < 1022); return np.where(a, bil(SDF_A, x, y, -2048, -1024, 2.), bil(SDF_B, x, y, -8192, -8192, 16.))
BEACH = np.array([(-1560, -560)]); SHELF = [(-1500, -800, 120, 105), (-1690, -960, 90, 110), (-1010, 235, 110, 34)]
def vor(x, y, c, seed=0):          # 금 간 바위판: 가장 가까운 조각의 중심, 금까지의 거리, 조각마다의 난수
    i, j = np.floor(x/c), np.floor(y/c); b1, b2 = np.full(x.shape, 9e9), np.full(x.shape, 9e9); cx, cy, rid = x*0, y*0, x*0; h = lambda a, b, k: np.modf(np.abs(np.sin(a*127.1+b*311.7+k*74.7+seed)*43758.5453))[0]
    for a in (-1, 0, 1):
        for b in (-1, 0, 1): px, py = (i+a+.12+.76*h(i+a, j+b, 1))*c, (j+b+.12+.76*h(i+a, j+b, 2))*c; q = np.hypot(x-px, y-py); m = q < b1; b2 = np.where(m, b1, np.minimum(b2, q)); b1 = np.where(m, q, b1); cx, cy, rid = np.where(m, px, cx), np.where(m, py, cy), np.where(m, h(i+a, j+b, 3), rid)
    return cx, cy, b2-b1, rid
LEVEL = np.array([-3., -.66, -.50, -.30, -.10])
def shelf(x, y, d):    # 썰물에 드러나는 너럭바위: 얇은 층이 켜켜이 부러져 나간 판. 드러남(0/1), 윗면 높이, 웅덩이
    x, y, d = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float), np.asarray(d, float)); env = lambda x, y: sum(np.exp(-((x-a)/w)**2-((y-b)/h)**2) for a, b, w, h in SHELF); q = (env(x, y) > .04) & (d < 7) & (d > -165); S_, Z_, P_ = np.zeros(x.shape), np.full(x.shape, -3.), np.zeros(x.shape)
    if not q.any(): return S_, Z_, P_
    x, y, d = x[q], y[q], d[q]; wx, wy = x+(noise(x/1.1, y/1.1)-.5)*.7, y+(noise(x/1.1+7, y/1.1)-.5)*.7; cx, cy, ed, rid = vor(wx, wy, 1.7); bx, by, eb, rb = vor(wx+(noise(x/6, y/6)-.5)*4, wy+(noise(x/5+3, y/5)-.5)*3, 11., 3); u, v = .42*cx+.33*bx+.25*x, .42*cy+.33*by+.25*y
    b = fbm(u/38+3, v/26, o=4)*.80+.24*np.clip(env(u, v), 0, 1)-.10*ss(-60, -130, d)+(rid-.5)*.014+(noise(x/.9, y/.9)-.5)*.010; n = np.searchsorted([.632, .645, .668, .700], b); z = LEVEL[n]+(rid-.5)*.025+(rb-.5)*.07+.10*(fbm(x/30, y/30)-.5); on = n > 0
    pn = fbm(x/5.5+2, y/5.5, o=3); pool = on & (pn > .585) & (n > 1); z = np.where(pool, z-.07, z); z = z-.05*ss(.20, .04, ed)*(rid > .55)*~pool-.16*ss(.34, .06, eb)*(rb > .3)*~pool+(noise(x/.7, y/.7)-.5)*.035*~pool
    S_[q], Z_[q], P_[q] = on, np.where(on, z, -3), pool; return S_, Z_, P_
def ground(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); d = shore(x, y); z = T.dem(x, y); bch = ss(-60, -200, y)*(x > -2100)*(x < -1100)*(y > -1300)+((y > 180) & (y < 260) & (x > -1180) & (x < -840)); ramp = np.where(bch > .5, .2+np.maximum(d, 0)*.075, .8+np.maximum(d, 0)*.22); zl = np.minimum(np.maximum(z, .6+(fbm(x/40, y/40)-.4)*2.5*ss(5, 40, d)), ramp); s, zr, _ = shelf(x, y, d); zs = np.maximum(d*.05, -5.); zs = np.where((s > 0) & (zr > zs), zr, zs); out = np.where(d > 0, zl, zs); q = (x > -790) & (x < 640) & (y > -390) & (y < 640)
    if q.any(): k = np.zeros(x.shape); k[q] = T.land(x[q], y[q])[0]; t = np.where(q, ss(-770, -690, x)*ss(638, 600, y)*(1-ss(-600, -640, x)*0), 0); out = np.where(q & (x > -700), out*(1-t)+k*t, out)
    return out
FID = Image.new('I', (1400, 1500), 0); fd = ImageDraw.Draw(FID); CANOLA = []          # 밭: 필지마다 색을 달리한다
for i, p in enumerate(T.lines('fields')): fd.polygon([((a+9000)/10, (b+7500)/10) for a, b in p], fill=i+1)
FID = np.array(FID); fr = np.random.RandomState(4).rand(4000, 3)
for i, p in enumerate(T.lines('fields')):
    c = p.mean(0)
    if -1900 < c[0] < -600 and -800 < c[1] < 700: CANOLA.append(i+1)
def patch_mesh(x0, x1, y0, y1, h, hole=None, sink=0):
    xs, ys = np.arange(x0, x1+.1, h), np.arange(y0, y1+.1, h); X, Y = np.meshgrid(xs, ys); Z = ground(X, Y); nx = len(xs); I_ = np.arange(X.size).reshape(X.shape); F = np.stack([I_[:-1, :-1], I_[:-1, 1:], I_[1:, 1:], I_[1:, :-1]], -1).reshape(-1, 4); ok = (Z.ravel()[F] > (-1.05 if h < 1 else -1.6)).any(1) if h < 5 else (Z.ravel()[F] > -.7).any(1)
    if hole:
        for a, b, c, d in hole: ok &= ~((X.ravel()[F] >= a) & (X.ravel()[F] <= b) & (Y.ravel()[F] >= c) & (Y.ravel()[F] <= d)).all(1)
        for a, b, c, d in hole: ins = (X > a) & (X < b) & (Y > c) & (Y < d); Z = np.where(ins, Z-sink, Z)
    F = F[ok]; u, inv = np.unique(F, return_inverse=True); V = np.c_[X.ravel(), Y.ravel(), Z.ravel()][u]; F = inv.reshape(-1, 4); return V, np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
GW = (-1880, -1180, -1140, -260); FG, FG2 = (-1612, -1420, -866, -706), (-1580, -1500, -852, -782); PATCH = [patch_mesh(*GW, 2.0, [FG], 1.2), patch_mesh(-2400, -648, -1200, 2300, 10, [GW], 2.5), patch_mesh(-9000, 3960, -7500, 8000, 40, [(-2400, -648, -1200, 2300), (-660, 640, -420, 640)], 3), patch_mesh(*FG, .42, [FG2], .5), patch_mesh(*FG2, .22)]
def ground_attr(V, N):
    x, y, z = V.T; d = shore(x, y); i, j = np.clip(((x+9000)/10).astype(int), 0, 1399), np.clip(((y+7500)/10).astype(int), 0, 1499); fid = FID[j, i]; n1 = fbm(x/260, y/260); s, _, pool = shelf(x, y, d); bch = (x > -2100) & (x < -800) & (y < 330) & (y > -1300); cano = (d > 52) & (d < 175) & (x > -1760) & (x < -1380) & (y > -640) & (y < -250); sand = ss(30, 12, d)*(d > -4)*np.where(bch, 1, .45)*(s < .3); rock = np.maximum(s*(d < 8), ss(12, 2, d)*(~bch)*.8); forest = (~cano)*np.clip(ss(.80, .55, N[:, 2])*0+ss(.965, .93, N[:, 2])*(z > 14)+ss(.44, .54, n1)*(fid == 0)*(z > 6), 0, 1)
    return dict(rock=np.clip(rock, 0, 1), shrub=forest*(1-sand), sand=np.clip(sand, 0, 1), path=np.where(fid > 0, .15+.85*fr[fid % 4000, 0], 0)*(1-np.clip(sand+rock, 0, 1)), flower=np.maximum(cano*1., pool), n1=n1)
def ground_paint(V, S):
    n = noise(V[:, 0]/9, V[:, 1]/9); C = lambda *c: np.array(c, float)[None]; f = S['path']; c = mix(C(.13, .17, .06), C(.18, .20, .09), n); c = mix(c, mix(C(.09, .15, .035), C(.24, .22, .11), f), (f > 0)*.9); c = mix(c, C(.032, .058, .022), S['shrub']); c = mix(c, C(.13, .10, .08), S['sand']); return mix(mix(c, mix(C(.050, .040, .030), C(.135, .078, .030), noise(V[:, 0]/3.1, V[:, 1]/3.1)), S['rock']*.9), C(.018, .026, .030), S['flower']*(S['rock'] > .4))
GA = []
for k, (V, F) in enumerate(PATCH): N = normals(V, F); S = ground_attr(V, N); GA.append((V, F, N, S)); mesh(f'Ground{k}', V, F, 'Around', ground_paint(V, S), to=AROUND)
# 먼 땅: 한라산과 오름들. 40km 떨어진 산은 지구가 둥글어 낮게 보이므로 그만큼 낮춘다(대기 굴절 포함)
g = T.D['far']/2.; fx, fy = np.meshgrid(-62000+np.arange(g.shape[1])*250., -30000+np.arange(g.shape[0])*250.); dd = np.hypot(fx, fy); drop = dd**2/(2*6371000*7/6)*ss(9000, 16000, dd); zf = g-drop; zf = np.where(g < .5, -60, zf); zf -= 40*((fx > -9000+260) & (fy > -7500) & (fy < 8000)); I_ = np.arange(g.size).reshape(g.shape); F = np.stack([I_[:-1, :-1], I_[:-1, 1:], I_[1:, 1:], I_[1:, :-1]], -1).reshape(-1, 4); ok = (g.ravel()[F] > .5).any(1) & ((fx < -8900) | (fy < -7400) | (fy > 8100)).ravel()[F].any(1); F = F[ok]; u, inv = np.unique(F, return_inverse=True); FV = np.c_[fx.ravel(), fy.ravel(), zf.ravel()][u]; F = inv.reshape(-1, 4); FF = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); FN = normals(FV, FF); mesh('FarLand', np.c_[FV[:, :2], np.where(g.ravel()[u] < .5, -4-drop.ravel()[u], FV[:, 2])], FF, 'Around', np.repeat([[.07, .10, .05]], len(FV), 0), to=AROUND); log('ground', [len(p[1]) for p in PATCH], len(FF))
# 건물: 마을은 지도의 외곽선, 나머지는 상자. 층수 표기가 없는 건물의 층수와 모든 색은 추정
HV, HF, HC, HA, hn = [], [], [], [], 0; BLD = []; r = np.random.RandomState(12); ROOF = [(.05, .13, .30), (.33, .07, .04), (.10, .26, .16), (.28, .27, .25), (.40, .37, .32), (.09, .25, .30), (.36, .17, .06)]; WALL = [(.62, .60, .56), (.55, .50, .42), (.66, .64, .62), (.44, .30, .22), (.58, .57, .50)]
def house(p, z0, h, wall, roof, lit):
    global hn; m = len(p); a = np.sum(p[:, 0]*np.roll(p[:, 1], -1)-np.roll(p[:, 0], -1)*p[:, 1]); p = p if a > 0 else p[::-1]; V = np.vstack([np.c_[p, np.full(m, z0-2)], np.c_[p, np.full(m, z0+h)], np.c_[p, np.full(m, z0+h)]]); i = np.arange(m); j = (i+1) % m; F = np.vstack([np.c_[i, j, j+m], np.c_[i, j+m, i+m]]); HV.append(np.vstack([V, [[*p.mean(0), z0+h+(.9 if h < 7 else .05)]]])); HF.append(np.vstack([F, np.c_[i+2*m, j+2*m, np.full(m, 3*m)]])+hn); HC.append(np.vstack([np.repeat([wall], 2*m, 0), np.repeat([roof], m+1, 0)])); HA.append(np.r_[np.full(2*m, lit), np.zeros(m+1)]); hn += 3*m+1
for p, lv in zip(T.lines('foot'), T.D['foot_lev']):
    p = p[:-1] if np.hypot(*(p[0]-p[-1])) < .5 else p; c = p.mean(0); A = np.ptp(p[:, 0])*np.ptp(p[:, 1])
    if len(p) < 3 or A < 12 or np.hypot(c[0]-T.DECK[0], c[1]-T.DECK[1]) < 25: continue
    z0 = float(np.min(ground(p[:, 0], p[:, 1]))); teal = np.hypot(c[0]+480, c[1]-410) < 45; hae = np.hypot(c[0]+252, c[1]-492) < 22; L = lv or (1 if teal or hae or A < 70 else r.choice([1, 2, 2, 3, 3, 4]) if A < 420 else r.choice([2, 3, 4, 5])); house(p, z0, 1+L*3.0, WALL[r.randint(5)], (.10, .33, .27) if teal else (.33, .05, .03) if hae else ROOF[r.randint(7)], 1.); BLD.append((*c, z0+2.2, L))
nv = len(BLD)
for x, y, w, h, lv in T.D['bld']:
    if (-975 < x < -230 and 230 < y < 1560) or x < -9000 or w*h < 40: continue
    if x > -648 and abs(y) < 700 and x < 640: continue
    p = np.array([(x-w/2, y-h/2), (x+w/2, y-h/2), (x+w/2, y+h/2), (x-w/2, y+h/2)])*1.; p = (p-[x, y])*.82@np.array([[cos(t := r.uniform(-.4, .4)), sin(t)], [-sin(t), cos(t)]])+[x, y]; z0 = float(ground(np.array([x]), np.array([y]))[0])
    if z0 < .4: continue
    L = lv or (r.choice([1, 1, 2, 2, 3]) if w*h < 600 else r.choice([1, 2, 3])); house(p, z0, 1+L*3.0, WALL[r.randint(5)], ROOF[r.randint(7)], 1.); BLD.append((x, y, z0+2.2, L))
HV_L, HL_ = HV, HF; HV, HF, HC, HA = np.vstack(HV), np.vstack(HF), np.vstack(HC), np.concatenate(HA); mesh('Buildings', HV, HF, 'House', HC, False, AROUND); log('buildings', nv, len(BLD), len(HF))
# 방파제와 등대, 가로등
PIER = Part()
for p in T.lines('piers')+[np.array([(-660, 1690), (-560, 1800), (-550, 2240)]) if 0 else np.zeros((0, 2))]:
    if len(p) < 3: continue
    q = p[:-1] if np.hypot(*(p[0]-p[-1])) < 3 else np.vstack([p+[0, 4], p[::-1]-[0, 4]]); m = len(q); a = np.sum(q[:, 0]*np.roll(q[:, 1], -1)-np.roll(q[:, 0], -1)*q[:, 1]); q = q if a > 0 else q[::-1]; i = np.arange(m); j = (i+1) % m; V = np.vstack([np.c_[q, np.full(m, -3)], np.c_[q, np.full(m, 3.2)], [[*q.mean(0), 3.2]]]); PIER.v.append(V); PIER.f.append(np.vstack([np.c_[i, j, j+m], np.c_[i, j+m, i+m], np.c_[i+m, j+m, np.full(m, 2*m)]])+PIER.n); PIER.n += len(V)
PIER.done('Piers', 'Concrete', to=AROUND)
WIN = Part(); r = np.random.RandomState(31)          # 밤에 불 켜진 창 (Blender 장면용)
for V, F_ in zip(HV_L, HL_):
    m = (len(V)-1)//3; z0, z1 = V[0, 2]+2, V[m, 2]
    for i in range(m):
        a, b = V[i], V[(i+1) % m]; L = hypot(*(b-a)[:2])
        if L < 4: continue
        d = (b-a)/L; n_ = np.array([d[1], -d[0], 0])
        for fl in range(int((z1-z0)/3)):
            for k in range(int(L/3.2)):
                if r.rand() < .16: q = a+d*(k*3.2+1.7)+n_*.07; q = np.array([q[0], q[1], z0+1.4+fl*3]); WIN.add([q-d*.7-[0, 0, .6], q+d*.7-[0, 0, .6], q+d*.7+[0, 0, .6], q-d*.7+[0, 0, .6]], [[0, 1, 2, 3]])
WIN.done('Windows', 'Lamp', to=AROUND)
LIGHTH = [(-584, 2262, 3, 0), (-835, 2052, 3, 1), (761, 3657, 3, 1), (2258, 3785, float(ground(np.array([2258.]), np.array([3785.]))[0]), 0)]      # 성산항 방파제 끝의 흰 등대·붉은 등대, 우도 천진항, 우도 등대
for x, y, z, c in LIGHTH:
    a = np.arange(12)/12*2*pi; pr = [(2.2, 0), (1.5, 9), (2.1, 9.2), (2.1, 9.8), (1.1, 9.9), (1.1, 12), (.1, 13.2)]; V = np.vstack([np.c_[x+q*np.cos(a), y+q*np.sin(a), np.full(12, z+h)] for q, h in pr]); mesh('Lighthouse', V, [[k*12+i, k*12+(i+1) % 12, k*12+12+(i+1) % 12, k*12+12+i] for k in range(6) for i in range(12)], 'RedPaint' if c else 'White', smooth=False, to=AROUND)
LAMP = []; r = np.random.RandomState(6)
for p in T.lines('roads'):
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; far = np.hypot(*p.mean(0)); st = 34 if far < 2300 else 95
    for t in np.arange(st*.4, L[-1], st): LAMP.append((np.interp(t, L, p[:, 0]), np.interp(t, L, p[:, 1])))
LAMP = np.array(LAMP); LAMP = LAMP[(LAMP[:, 0] > -8900) & (np.abs(LAMP[:, 1]) < 7400)]; lz = ground(LAMP[:, 0], LAMP[:, 1]); k = (lz > .3) & ~((LAMP[:, 0] > -470) & (LAMP[:, 0] < 500) & (np.abs(LAMP[:, 1]) < 420)); LAMP = np.c_[LAMP, lz+6][k]; log('lamps', len(LAMP))
# 유채꽃(봄)과 억새(가을) 포기: 가까이서 보는 자리에만 세운다. 심긴 자리는 추정
r = np.random.RandomState(9); n = 400000; q = 230*r.rand(n)**1.0+.6; a = r.rand(n)*2*pi; x, y = -1622+q*np.cos(a), -512+q*np.sin(a); d = shore(x, y); front = np.abs((a-.327+pi) % (2*pi)-pi) < .82; den = 13*np.minimum(1, (9/q)**1.45)*np.where(front | (q < 10), 1, .2); k = (d > 53) & (d < 174) & (x > -1758) & (x < -1382) & (y > -638) & (y < -252) & (q > 1.5) & (r.rand(n) < den*2*pi*q*230/n); x, y = x[k], y[k]; CAN = np.c_[x, y, ground(x, y), r.uniform(.80, 1.22, len(x))*(.9+.25*fbm(x/6, y/6)), r.rand(len(x))*6.28]
x, y = r.uniform(-660, -180, 60000), r.uniform(60, 600, 60000); H, I = T.land(x, y); k = (H > 13) & (H < 64) & (I['path'] > 2.6) & (I['path'] < 200) & (r.rand(60000) < .75*ss(46, 26, I['sd'])*(fbm(x/14, y/14) > .47)+.10*ss(9, 3, I['path'])); a = np.c_[x, y, H][k][:5200]
x, y = r.uniform(-1640, -1330, 30000), r.uniform(-760, -420, 30000); d = shore(x, y); k = (d > 34) & (d < 62) & (fbm(x/12, y/12) > .45); b = np.c_[x, y, ground(x, y)][k][:2600]; a = np.vstack([a, b]); SIL = np.c_[a, r.uniform(.8, 1.35, len(a)), r.rand(len(a))*6.28]; log('canola', len(CAN), 'silvergrass', len(SIL))
SEAPLATE = [(-655, -520, -.02), (700, -520, -.02), (700, 640, -.02), (-655, 640, -.02)]

# ── 8. 화면(web/)이 읽는 자료: 정수로 줄여 하나로 묶는다
def pack(path):
    blobs, head, off = [], {}, 0
    def put(n, a):
        nonlocal off; a = np.ascontiguousarray(a); b = a.tobytes(); b += b'\0'*(-len(b) % 4); head[n] = [a.dtype.str[1:], off, a.size]; blobs.append(b); off += len(b)
    q8 = lambda v: np.clip(np.round(np.asarray(v)*255), 0, 255).astype(np.uint8)
    def surf(n, V, F, N, S, o, sc):
        F = F.astype(np.int64); fc = F.min(1); F = F[np.argsort(fc, kind='stable')]; _, first = np.unique(F.ravel(), return_index=True); order = F.ravel()[np.sort(first)]; inv = np.empty(len(V), np.int64); inv[order] = np.arange(len(order)); F = inv[F]; V, N = V[order], N[order]; q = np.round((V-o)/sc).astype(np.int64); q = np.clip(q, 0, 65535); d = np.diff(q, axis=0, prepend=q[:1]*0); head[n] = dict(o=list(o), s=list(sc), nv=len(V))
        for k in range(3): put(f'{n}.p{k}', (d[:, k] & 65535).astype(np.uint16))
        put(n+'.i', (np.diff(F.ravel(), prepend=0)).astype(np.int32)); put(n+'.n', np.round(N*127).astype(np.int8)); return order
    m = lambda S, *k: np.stack([q8(S[a]) if a in S else np.zeros(len(S['rock']), np.uint8) for a in k], 1)
    V, F, N = np.vstack([LV, RP]), np.vstack([LF, RF+len(LV)]), np.vstack([LN, RNm]); S = {k: np.concatenate([LS[k], RS_[k]]) for k in LS}; S['isrock'] = np.r_[np.zeros(len(LV)), np.ones(len(RP))]
    od = surf('land', V, F, N, S, (-700., -420., -12.), (1360/65535, 1100/65535, 220/65535)); put('land.m', m(S, 'rock', 'shrub', 'sand', 'path')[od]); S['field'] = np.maximum(S['field'], S['inner']*(V[:, 0] > -190)*(S['isrock'] < .5)); put('land.e', m(S, 'ao', 'field', 'isrock', 'n1')[od]); put('land.b', np.stack([np.clip(np.round(S['bed']*50), -32768, 32767), np.clip(np.round(S['s']*20), -32768, 32767)], 1).astype(np.int16)[od])
    for k, (V, F, N, S) in enumerate(GA): od = surf(f'g{k}', V, F, N, S, *(((-9100., -7600., -12.), (13200/65535, 15800/65535, 220/65535)) if k < 3 else ((FG[0]-1., FG[2]-1., -12.), (.004, .004, .002)))); put(f'g{k}.m', m(S, 'rock', 'shrub', 'sand', 'path')[od]); put(f'g{k}.f', q8(S['flower'])[od])
    surf('far', FV, FF, FN, None, (-62500., -30500., -100.), (90000/65535, 60000/65535, 2100/65535))
    for n, o in (('steps', 'Steps'), ('pave', 'Paving'), ('wood', 'Timber'), ('pier', 'Piers')): v, f = read(bpy.data.objects[o]); put(n+'.p', np.round((v-[-600, 0, 0])*[60, 60, 60] if n != 'pier' else (v-[-3200, -2800, -3])*[6, 6, 100]).astype(np.uint16)); put(n+'.i', f.astype(np.uint32 if len(v) > 65535 else np.uint16)); head[n] = dict(o=[-600, 0, 0] if n != 'pier' else [-3200, -2800, -3], s=[1/60]*3 if n != 'pier' else [1/6, 1/6, .01])
    put('house.p', HV.astype(np.float32)); put('house.i', HF.astype(np.uint32)); put('house.c', np.c_[q8(np.sqrt(HC)), q8(HA)])
    for k, (p, q, lf) in enumerate(PINES): put(f'pine{k}.p', p.astype(np.float32)); put(f'pine{k}.i', q.astype(np.uint16)); head[f'pine{k}'] = lf
    for nm, src in (('bush', PUFF), ('bushL', PUFFL), ('clump', CLUMP), ('clumpL', CLUMPL), ('pineH', PINE2)):
        for k, (p, q) in enumerate(src): put(f'{nm}{k}.p', p.astype(np.float32)); put(f'{nm}{k}.i', q.astype(np.uint16))
    for k, (p, q) in enumerate(LUMP): put(f'lump{k}.p', p.astype(np.float32)); put(f'lump{k}.i', q.astype(np.uint16))
    for n, a in dict(trees=TR, shrubs=SH, scrub=SC_, boulders=BO, lamps=LAMP, canola=CAN, silver=SIL, lighth=np.array(LIGHTH)).items(): put(n, a.astype(np.float32))
    for n, w in T.WAY.items(): put('way.'+n, w.astype(np.float32))
    put('sdfA', np.clip(np.round(128+SDF_A*1.5), 0, 255).astype(np.uint8)); put('sdfB', np.clip(np.round(128+SDF_B/2), 0, 255).astype(np.uint8)); hx, hy = np.meshgrid(np.arange(-2400, 800, 10.), np.arange(-1200, 1200, 10.)); hz = np.where(hx > -660, np.where(np.abs(hy-120) < 520, T.land(hx, hy)[0], ground(hx, hy)), ground(hx, hy)); put('height', np.round(hz*20).astype(np.int16)); head['deck'] = list(T.DECK); head['rim'] = np.round(np.c_[T.C0[0]+T.RIM_R*np.cos(T._t), T.C0[1]+T.RIM_R*np.sin(T._t), T.RIM_Z+T.RIM_J][::40], 1).tolist()
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' '*(-len(h) % 4); raw = np.uint32(len(h)).tobytes()+h+b''.join(blobs); open(path, 'wb').write(gzip.compress(raw, 9, mtime=0)); log('web data', len(raw)//1024, 'KB ->', os.path.getsize(path)//1024, 'KB')
if not PV or os.environ.get('PACK'): os.makedirs(HERE+'/web/src', exist_ok=True); pack(HERE+'/web/src/scene.bin.gz')

# ── 9. 내보내기와 미리보기
def noisy(m, bump, scale=(1, 1, 1), dist=1.):       # 가까이서 보이는 거친 결: 색 얼룩과 요철
    nt = MAT[m].node_tree; b = nt.nodes['Principled BSDF']; tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .68; nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], n.inputs['Vector'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = dist; nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal']); l = [k for k in nt.links if k.to_socket == b.inputs['Base Color']]
    if l: src = l[0].from_socket; r = nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = .32; r.inputs[2].default_value = .68; r.inputs[3].default_value = .55; r.inputs[4].default_value = 1.45; nt.links.new(n.outputs[0], r.inputs[0]); mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'SCALE'; nt.links.new(src, mx.inputs[0]); nt.links.new(r.outputs[0], mx.inputs['Scale']); nt.links.new(mx.outputs[0], b.inputs['Base Color'])
def export():                                     # 내보내기용: 같은 모양을 면 수만 줄이고, 나무와 덤불은 단순한 꼴로 바꾼다
    L = []; tmp = coll('Export')
    def light(name, tris):
        o = bpy.data.objects[name]; c = o.copy(); c.data = o.data.copy(); tmp.objects.link(c); m = c.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris/len(o.data.polygons)); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(c.evaluated_get(bpy.context.evaluated_depsgraph_get())); q = bpy.data.objects.new(name+'_', me); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); tmp.objects.link(q); bpy.data.objects.remove(c); L.append(q)
    light('Landform', 140000); light('Pinnacles', 58000); light('Boulders', 30000)
    def few(name, src, A, m, tris):
        g = Part(); lo = [simplify(np.asarray(s[0]), np.asarray(s[1]), tris) for s in src]
        for x, y, zz, s, a, k in A: p, q = lo[int(k)]; g.add(np.c_[(p[:, 0]*cos(a)-p[:, 1]*sin(a))*s+x, (p[:, 0]*sin(a)+p[:, 1]*cos(a))*s+y, p[:, 2]*s+zz], q)
        o = g.done(name+'_', m, to=tmp); o.data.polygons.foreach_set('use_smooth', np.ones(len(o.data.polygons), bool)); L.append(o)
    for n, c in (('PineX', (.026, .048, .018)), ('ShrubX', (.034, .062, .019))): mat(n, c)
    few('Pines', PINES, TR, 'PineX', 48); few('Shrubs', BUSH, SH, 'ShrubX', 12)
    L += [bpy.data.objects[n] for n in ('Steps', 'Paving', 'Timber')]
    L.append(mesh('SeaPlate', SEAPLATE, [[0, 1, 2, 3]], 'SeaPlate', smooth=False, to=tmp)); bpy.ops.object.select_all(action='DESELECT')
    for o in L: o.select_set(True)
    tri = {o.name.strip('_'): sum(len(p.vertices)-2 for p in o.data.polygons) for o in L}
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT+'/seongsan_ilchulbong.glb', use_selection=True, export_texcoords=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_draco_mesh_compression_enable=False)
    # 맥의 바로 보기는 꼭짓점 색을 읽지 않는다. 색의 두 주성분을 UV로 삼아 64x64 색상표에서 찾게 한다
    for o in L[:3]:
        me = o.data; ca = me.color_attributes.active_color; n = len(ca.data); c = np.empty(n*4, np.float32); ca.data.foreach_get('color', c); c = np.sqrt(c.reshape(-1, 4)[:, :3]); mu = c.mean(0); ax = np.linalg.svd((c-mu)[::7], full_matrices=False)[2][:2]; w = (c-mu)@ax.T; lo, hi = w.min(0), w.max(0); uv = .5/64+(w-lo)/np.maximum(hi-lo, 1e-6)*63/64
        if ca.domain == 'POINT': li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); uv = uv[li]
        me.uv_layers.new(name='st').data.foreach_set('uv', uv.astype(np.float32).ravel()); g = np.arange(64)/63; a, b = np.meshgrid(lo[0]+g*(hi[0]-lo[0]), lo[1]+g*(hi[1]-lo[1])); lin = np.clip(mu+a[..., None]*ax[0]+b[..., None]*ax[1], 0, 1)**2; srgb = np.where(lin < .0031308, lin*12.92, 1.055*lin**(1/2.4)-.055)
        nm = 'palette_'+o.name.strip('_').lower(); im = bpy.data.images.new(nm, 64, 64); im.pixels.foreach_set(np.dstack([srgb, np.ones((64, 64))]).astype(np.float32).ravel()); im.update(); im.pack(); M_ = mat(nm, (1, 1, 1)); nt = M_.node_tree; tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = im; um = nt.nodes.new('ShaderNodeUVMap'); um.uv_map = 'st'; nt.links.new(um.outputs[0], tx.inputs[0]); nt.links.new(tx.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); me.materials[0] = M_
    outward.fix(); bpy.ops.wm.usd_export(filepath=OUT+'/seongsan_ilchulbong.usdz', selected_objects_only=True, export_uvmaps=True, export_textures_mode='NEW')
    for o in list(tmp.objects): bpy.data.objects.remove(o)
    bpy.data.collections.remove(tmp)
    for me in [m for m in bpy.data.meshes if not m.users]: bpy.data.meshes.remove(me)
    for m_ in [m for m in bpy.data.materials if m.name.startswith(('palette_', 'PineX', 'ShrubX'))]: MAT.pop(m_.name, None); bpy.data.materials.remove(m_)
    for im in [i for i in bpy.data.images if i.name.startswith('palette_')]: bpy.data.images.remove(im)
    log('export', {f: os.path.getsize(f'{OUT}/seongsan_ilchulbong.{f}')//1024 for f in ('glb', 'usdz')}, 'triangles', sum(tri.values()), tri, 'blend', sum(len(p.vertices)-2 for o in MODEL.objects for p in o.data.polygons))
if not PV: export()
noisy('Land', .8, (.22, .22, .5), 1.2); noisy('Rock', .8, (.3, .3, .8), .8); noisy('Around', .15, (.03, .03, .03), 1)
mat('Sea', (.004, .030, .055), .09); nt = MAT['Sea'].node_tree; bs = nt.nodes['Principled BSDF']; bs.inputs['Specular IOR Level'].default_value = .5; tc = nt.nodes.new('ShaderNodeTexCoord'); prev = None
for sc, st, dt in ((.018, .55, 5.), (.11, .45, .9), (.7, .25, .12)): n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = 5; bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = st; bp.inputs['Distance'].default_value = dt; nt.links.new(tc.outputs['Object'], n.inputs['Vector']); nt.links.new(n.outputs[0], bp.inputs['Height']); prev and nt.links.new(prev.outputs[0], bp.inputs['Normal']); prev = bp
nt.links.new(prev.outputs[0], bs.inputs['Normal']); a = np.arange(96)/96*2*pi; mesh('Sea', np.vstack([[[0, 0, -.1]], np.c_[55000*np.cos(a), 55000*np.sin(a), np.full(96, -.1)]]), [[0, i+1, (i+1) % 96+1] for i in range(96)], 'Sea', to=AROUND)
mat('Foam', (.75, .78, .78), .6); nt = MAT['Foam'].node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; nt.links.new(a.outputs[0], nt.nodes['Principled BSDF'].inputs['Alpha'])
gx, gy = np.meshgrid(np.arange(-700, 640, 1.8), np.arange(-460, 700, 1.8)); d = shore(gx, gy); w = d+9*(fbm(gx/16, gy/16)-.5)*2; A_ = (ss(1.5, -1, w)*ss(-11, -5, w)*ss(.40, .56, fbm(gx/5, gy/5, o=5))).ravel(); I_ = np.arange(gx.size).reshape(gx.shape); F = np.stack([I_[:-1, :-1], I_[:-1, 1:], I_[1:, 1:], I_[1:, :-1]], -1).reshape(-1, 4); k = (A_[F] > .03).any(1); u, inv = np.unique(F[k], return_inverse=True); mesh('Foam', np.c_[gx.ravel(), gy.ravel(), np.full(gx.size, .02)][u], inv.reshape(-1, 4), 'Foam', np.repeat(A_[u, None]*.9, 3, 1), to=AROUND)
g = Part(); beam = Part(); post = Part()
for x, y, z in LAMP[np.hypot(LAMP[:, 0], LAMP[:, 1]) < 6000]: g.box((x, y, z), (.7, .7, .3)); post.box((x, y, z-3), (.16, .16, 6))
r = np.random.RandomState(2)
for i in range(16): a = radians(38-i*5.2+r.uniform(-2, 2)); q = r.uniform(7000, 13000); beam.box((q*cos(a), q*sin(a), 9), (26, 10, 3))
g.done('Lamps', 'Lamp', to=AROUND); post.done('LampPosts', 'Concrete', to=AROUND); beam.done('SquidBoats', 'Beam', to=AROUND)
W = bpy.data.worlds.new('Sky'); SC.world = W; W.use_nodes = True; nt = W.node_tree; bg = nt.nodes['Background']; tx = nt.nodes.new('ShaderNodeTexSky'); tx.sky_type = 'NISHITA'; tx.sun_disc = False; nt.links.new(tx.outputs[0], bg.inputs[0]); nt.nodes['Background'].name = 'Sky'
L_ = bpy.data.lights.new('Sun', 'SUN'); L_.angle = radians(.53); so = bpy.data.objects.new('Sun', L_); AROUND.objects.link(so); cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 90000; cam.data.clip_start = 1
def mood(k):          # 낮, 해돋이(4월 초, 방위 82도), 밤
    el, az, e, c, s = {'day': (42, 235, 4.2, (1, .94, .86), .20), 'dawn': (2.6, 84, 2.2, (1, .48, .20), .13), 'night': (38, 160, .55, (.55, .68, 1), .0)}[k]; v = Vector((cos(radians(el))*sin(radians(az)), cos(radians(el))*cos(radians(az)), sin(radians(el)))); so.rotation_euler = v.to_track_quat('Z', 'Y').to_euler(); L_.energy = e; L_.color = c; tx.sun_elevation = radians(max(el, .5) if k != 'night' else -5.5); tx.sun_rotation = radians(az if k != 'night' else 285); tx.air_density = 1; tx.dust_density = 1.2 if k == 'day' else 3; tx.altitude = 0; bg.inputs[1].default_value = s if s else 9.
    for n, p in (('Lamp', 9), ('Beam', 60)): MAT[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = p if k == 'night' else 0
R_ = SC.render; R_.engine = 'CYCLES'; SC.cycles.samples = 14 if PV else 96; SC.cycles.use_denoising = True; SC.cycles.max_bounces = 5; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'
try: cp = bpy.context.preferences.addons['cycles'].preferences; cp.compute_device_type = 'METAL'; cp.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in cp.devices]; SC.cycles.device = 'GPU'
except Exception: pass
def shot(n, m, p, t, lens, ex=0., w=1500, h=850):
    if PV and n not in PV: return
    mood(m); SC.view_settings.exposure = ex; cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; k = .6 if PV else 1; R_.resolution_x, R_.resolution_y = int(w*k), int(h*k); R_.image_settings.file_format = 'JPEG'; R_.image_settings.quality = 60 if n == 'crater' else 72; R_.filepath = f'{OUT}/preview_{n}.jpg'; bpy.ops.render.render(write_still=True); log(n)
shot('day', 'day', (1250, 640, 560), (-190, -130, 130), 34); shot('sunrise', 'dawn', (-1440, -560, 4), (60, -120, 175), 40); shot('night', 'night', (380, -760, 420), (-420, 260, -22), 32, 1.25); shot('crater', 'day', (-172, 150, 206), (110, -60, 82), 26); shot('cliff', 'day', (-290, 520, 34), (-50, 250, 72), 30, .1)
SC.render.filepath = '//'          # 내 컴퓨터의 경로를 파일에 남기지 않는다
for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'
if not PV: mood('day'); SC.view_settings.exposure = 0; bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/seongsan_ilchulbong.blend', compress=True); log('saved')
