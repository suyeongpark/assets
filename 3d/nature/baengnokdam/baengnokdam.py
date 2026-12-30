"""한라산 백록담 3D 모델. 실행: python baengnokdam.py  (bpy 4.5, numpy)
환경 변수: VOX=3 (거친 시험), PREVIEW=day,crater (그 장면만, 내보내기 생략), PACK=1 (화면 자료도 만들기), OUT=폴더
자료: 표고 - produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
      길·호수·암벽 범위·해안선·주거지 - (c) OpenStreetMap contributors, ODbL 1.0
좌표: x 동쪽, y 북쪽, z 해발 [m], 원점 북위 33.3620도 동경 126.5334도(분화구 안). 높이를 과장하지 않는다."""
import os, sys, time, json, gzip
from math import pi, sin, cos, hypot, atan2, radians, tan
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
import terrain as T
from terrain import ss, noise, fbm, ridge
from mesher import nets
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.environ.get('OUT', HERE); PV = [s for s in os.environ.get('PREVIEW', '').split(',') if s]; VOX = float(os.environ.get('VOX', 1.7)); T0 = time.time()
def log(*a): print(f'[{time.time()-T0:5.0f}s]', *a, flush=True)
R = np.random.RandomState(5); land = T.land; Hz = lambda x, y: land(np.atleast_1d(np.float64(x)), np.atleast_1d(np.float64(y)))[0]

# ── 1. 정상부: 서쪽과 남쪽의 조면암 돔은 세로로 갈라진 벽, 동쪽 현무암은 완만한 비탈
def trach(x, y, n=.5): return ss(30, -50, np.asarray(x, float)+60*(np.asarray(n)-.5)+.12*np.asarray(y, float))       # 1 조면암, 0 현무암. 정상의 서쪽 절반과 동쪽 절반
def carve(p, I, q, steep):
    """바위면을 바깥(+)과 안(-)으로 미는 거리. 큰 버팀벽, 그 사이의 골, 주상절리, 가로로 끊긴 턱"""
    x, y, z = p.T; s, dr = I['s'][q], I['dr'][q]; u = s+(noise(s/80., 4.)-.5)*1.2*(z-1840)/4+10*noise(x/41, y/41, z/70.)
    big = (ridge(u/58., z/520.)-.52)*17+(ridge(u/25.+.7*noise(s/50., 6.), z/150.+5)-.52)*8; c = u/6.3+.5*noise(u/21., z/60.); k = np.floor(c); f = np.abs(c-k-.5)*2; h = T._T[(k.astype(np.int64)*7919) & 65535]; col = (h-.5)*3.4-1.5*f**5          # 기둥 하나하나: 튀어나온 정도가 다르고 사이가 파인다
    lv = np.floor(z/11.+h*5); br = (T._T[((k.astype(np.int64)*7919)+(lv.astype(np.int64)*104729)) & 65535]-.5)*2.6; gul = -ridge(u/44.+8, z/260.+2)**7*11*ss(2, 24, dr); lump = (fbm(x/27, y/27, z/34, 3)-.5)*8; cw = I['cw'][q]*ss(0, 5, dr)
    bas = (fbm(x/9, y/9, z/7, 3)-.5)*5+(noise(z/3.1, s/40.)-.5)*1.2; return ((big+col+br+gul+lump)*cw+bas*(1-cw))*steep
def solid(x0, x1, y0, y1, z0, z1, h):
    xs, ys, zs = np.arange(x0, x1, h), np.arange(y0, y1, h), np.arange(z0, z1, h); X, Y = np.meshgrid(xs, ys, indexing='ij'); H, I = land(X, Y); gx, gy = np.gradient(H, h); g = np.hypot(gx, gy); cb = 1/np.sqrt(1+g*g)
    steep = np.maximum(ss(.95, 1.75, g), ss(.62, 1.1, g)*ss(.15, .6, I['cw'])*ss(1, 6, I['dr'])*.8)*ss(3, 9, I['path'])*ss(-6, 14, np.minimum(np.minimum(X-x0, x1-X), np.minimum(Y-y0, y1-Y))-12)*(I['lake'] < -6)
    for _ in range(3): steep[1:-1, 1:-1] = np.maximum(steep[1:-1, 1:-1], .25*(steep[2:, 1:-1]+steep[:-2, 1:-1]+steep[1:-1, 2:]+steep[1:-1, :-2]))
    F = np.empty((len(xs), len(ys), len(zs)), np.float32); lim = 2.2*h+17*(steep > .02)
    for k, z in enumerate(zs):
        f = (H-z)*cb; m = np.abs(f) < lim
        if m.any():
            q = m & (steep > .02)
            if q.any(): f[q] += carve(np.c_[X[q], Y[q], np.full(q.sum(), z)], I, q, steep[q])
        F[:, :, k] = f
    return nets(F, np.array([x0, y0, zs[0]]), h)
CORE = (-600, 440, -560, 330); P, Q = solid(*CORE, 1640, 1957, VOX); log('core', len(P), len(Q))
# 능선 위의 바위: 북쪽 능선의 탑바위와 남동 능선의 톱니는 사진에 보이는 것, 나머지는 추정
def rock(w, d, up, dn, seed, lean=(0, 0), h=.6, bed=(0, .5), cuts=9, tip=.2):
    """평면으로 잘린 각진 바위. 폭 w, 두께 d, 땅 위 up, 땅속 dn, tip: 꼭대기에 남는 폭의 비율"""
    r = np.random.RandomState(seed); zs = np.arange(-dn-2*h, up+3*h, h); m = max(w, d)*.8+2*h+abs(lean[1])*up*.6; xs = np.arange(-m, m+h, h); X, Y, Z = np.meshgrid(xs, xs, zs, indexing='ij'); t = np.clip(Z/up, -1, 1.2); x, y = X-lean[0]*t*up, Y-lean[1]*t*up; f = np.full(X.shape, 99., np.float32); a0 = r.rand()*6.28; ox, oy = r.uniform(-.22, .22)*w, r.uniform(-.2, .2)*d
    for k in range(cuts):
        a = a0+k/cuts*2*pi+r.uniform(-.3, .3); e = 1/np.hypot(cos(a)/(w/2), sin(a)/(d/2))*r.uniform(.82, 1.08); tp = tip*e+ox*cos(a)+oy*sin(a); sl = (e-tp)/up; f = np.minimum(f, (e-sl*np.maximum(Z, -min(dn*.6, 4.2))-.42*np.maximum(-Z-6, 0)-(x*cos(a)+y*sin(a)))/hypot(1, sl))
    for k in range(2): a = r.rand()*6.28; g = r.uniform(.5, 1.6); f = np.minimum(f, (up*r.uniform(.8, 1.05)-Z-g*((x-ox)*cos(a)+(y-oy)*sin(a)))/hypot(1, g))
    b = Z+bed[0]*x+bed[1]*y; f = f+(noise(b/1.7, seed*1.7)-.5)*w*.05+(fbm(x/2.8+seed, y/2.8, Z/2.6, 2)-.5)*w*.20; f[0] = f[-1] = f[:, 0] = f[:, -1] = -1; f[:, :, -1] = -1; return nets(f, np.array([-m, -m, zs[0]]), h)
RP, RQ, RN = [], [], 0
def put(p, q, x, y, z, rz):                         # 땅속 깊이 묻힌 면은 버린다
    global RN; c, s = cos(rz), sin(rz); p = np.c_[p[:, 0]*c-p[:, 1]*s+x, p[:, 0]*s+p[:, 1]*c+y, p[:, 2]+z]; q = q[~(p[:, 2] < Hz(p[:, 0], p[:, 1])-4)[q].all(1)]; u, k = np.unique(q, return_inverse=True); RP.append(p[u]); RQ.append(k.reshape(q.shape)+RN); RN += len(u)
def root(x, y, z, w): a = np.arange(8)*pi/4; return float(np.clip(z-Hz(x+w*.5*np.cos(a), y+w*.5*np.sin(a)).min()+4, 6, 30))
def crest(th, dr=0): r = T.at_rim(np.array([th]), T.RIM_R)[0]+dr; return T.C0[0]+r*cos(th), T.C0[1]+r*sin(th)
r = np.random.RandomState(17); PIN = [(radians(a), h, w, o) for a, h, w, o in [(58, 6, 9, 1), (61, 8, 8, 3), (64, 5, 10, -2), (67, 7, 7, 2), (73, 4, 8, 4), (80, 7, 11, 5), (84, 9, 8, 7), (88, 6, 10, 9), (92, 5, 7, 6), (103, 4, 8, 6), (116, 4, 7, 4)]]+[(radians(a), 2.5+4*r.rand(), 4+4*r.rand(), r.uniform(-2, 4)) for a in np.r_[np.arange(133, 262, 4.3)+r.uniform(-1.5, 1.5, 30)]]+[(radians(a), 3+3*r.rand(), 3+2.5*r.rand(), r.uniform(-1, 2)) for a in np.r_[np.arange(268, 318, 4.)]]+[(radians(a), 1.5+2*r.rand(), 3+3*r.rand(), r.uniform(-6, 6)) for a in (325, 333, 342, 352, 14, 25, 36, 47)]
hr = .6 if VOX < 2 else 1.
for i, (th, h, w, o) in enumerate(PIN):
    x, y = crest(th, o)
    I_ = land(np.array([x]), np.array([y]))[1]
    if I_['path'][0] < w*.7+2.5 or I_['deck'][0] < 24: continue
    z = float(np.sort(np.concatenate([Hz(x+a, y+b) for a in (-2, 0, 2) for b in (-2, 0, 2)]))[4]); w *= 1.25; p, q = rock(w, w*R.uniform(.55, .8), h, root(x, y, z, w), 100+i, (0, R.uniform(-.05, .25)), hr, (0, -.3), 6+i % 4, R.uniform(.12, .42)); put(p, q, x, y, z, th+pi/2)
n = 0
while n < 46:         # 서쪽 안벽 위와 북쪽 바깥 비탈에 드러난 바위
    inn = n < 26; th = radians(R.uniform(118, 215) if inn else R.uniform(70, 170)); b = -R.uniform(6, 48) if inn else R.uniform(12, 90); x, y = crest(th, b); H, I = land(np.array([x]), np.array([y])); w = R.uniform(5, 12)
    if I['path'][0] < 8 or H[0] < 1845: continue
    p, q = rock(w, w*R.uniform(.4, .7), w*R.uniform(.3, .65), root(x, y, H[0], w), 300+n, (0, R.uniform(-.2, .2)), hr*1.2, (0, -.4), 6+n % 4, R.uniform(.1, .5)); put(p, q, x, y, H[0]-.6, th+R.uniform(-.5, .5)); n += 1
RP, RQ = np.vstack(RP), np.vstack(RQ); log('rocks', len(PIN), len(RQ))

# ── 2. Blender 물체와 재질
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; SC.unit_settings.system = 'METRIC'
def coll(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
MODEL, AROUND = coll('Baengnokdam'), coll('Surroundings'); MAT = {}
def mat(n, col, rough=.95, metal=0., emit=None, vcol=False, alpha=1.):
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Specular IOR Level'].default_value = .25
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0
    if alpha < 1: b.inputs['Alpha'].default_value = alpha
    if vcol: a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; nt.links.new(a.outputs[0], b.inputs['Base Color'])
    MAT[n] = m; return m
for n in ('Land', 'Rock', 'Around', 'Fir', 'Snag', 'Shrub', 'Life'): mat(n, (.2, .22, .12), vcol=True)
mat('Timber', (.21, .175, .14)); mat('Rope', (.20, .10, .05)); mat('Lake', (.02, .055, .05), .08); mat('Hut', (.52, .53, .52), .6); mat('Stone', (.23, .225, .21)); mat('Carving', (.012, .012, .012)); mat('Sign', (.13, .075, .04)); mat('White', (.8, .8, .78)); mat('Lamp', (1, .8, .5), emit=(1, .66, .34))
def mesh(name, V, F, m, col=None, smooth=True, to=MODEL):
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
quad = lambda n, m: (lambda i: np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4))(np.arange(n*m).reshape(n, m))
def compact(V, F): u, k = np.unique(F, return_inverse=True); return V[u], k.reshape(F.shape)
P, Q = compact(P, Q[~(P[Q][:, :, 2] < 1644).all(1)]); inn = lambda V, m: (V[:, 0] > CORE[0]+m) & (V[:, 0] < CORE[1]-m) & (V[:, 1] > CORE[2]+m) & (V[:, 1] < CORE[3]-m); LV, LF = simplify(P, Q, 300000 if VOX < 2 else 200000); LN = normals(LV, LF); log('simplified', len(LV), len(LF)); RP, RF = simplify(RP, RQ, 50000); RNm = normals(RP, RF)
g = np.arange(-2700, 2701, 6.); X, Y = np.meshgrid(g, g); Z = land(X, Y)[0]; e = np.minimum(np.minimum(X-CORE[0], CORE[1]-X), np.minimum(Y-CORE[2], CORE[3]-Y)); Z = np.where(e > 8, Z-3, Z); F = quad(len(g), len(g)); F = F[~(e.ravel()[F] > 20).all(1)]; MV, MF = simplify(*compact(np.c_[X.ravel(), Y.ravel(), Z.ravel()], F), 160000); MN_ = normals(MV, MF); log('slopes', len(MF))

# ── 3. 빛 가려짐과 표면 구분
def horizon(x0, y0, h, nx, ny):
    ax, ay = x0+h*np.arange(nx), y0+h*np.arange(ny); AH = land(*np.meshgrid(ax, ay, indexing='ij'))[0]; L = []
    for k in range(12):
        a = k/12*2*pi; best = np.zeros_like(AH)
        for d in (1, 2, 3, 5, 8, 12, 18, 27):
            i, j = int(round(cos(a)*d)), int(round(sin(a)*d)); best = np.maximum(best, (np.roll(AH, (-i, -j), (0, 1))-AH)/(h*hypot(i, j)))
        L.append(best)
    return AH, L
HC = (-640, -600, 4., 280, 240); HM = (-2750, -2750, 12., 459, 459); HORC, HORM = horizon(*HC), horizon(*HM)
def occ(V, N, g, A):
    AH, L = A; h = g[2]; i, j = np.clip(np.round((V[:, 0]+3*N[:, 0]-g[0])/h).astype(int), 0, g[3]-1), np.clip(np.round((V[:, 1]+3*N[:, 1]-g[1])/h).astype(int), 0, g[4]-1); t = 0
    for b in L: hh = np.maximum(b[i, j]*h-(V[:, 2]-AH[i, j]), 0)/h; t = t+1/(1+hh*hh)
    return np.clip(t/12*(.62+.38*(.5+.5*N[:, 2])), 0, 1)
def surface(V, N, isrock=False, core=True):
    x, y, z = V.T; _, I = land(x, y); dr, s, pd, ld, th = I['dr'], I['s'], I['path'], I['lake'], np.degrees(I['th']) % 360; n1, n2, n3 = fbm(x/34, y/34, z/34), fbm(x/9, y/9, z/9, 3), noise(x/3.1, y/3.1, z/3.1); inner = ss(-1, -8, dr); up = N[:, 2]; far = np.maximum(np.abs(x), np.abs(y)); tr = trach(x, y, n1); tr = np.where(far > 700, .75, tr)
    rk = 1-ss(.55, .78, up+(n1-.5)*.4+(n2-.5)*.3); rk = np.maximum(rk, ss(9, 2.5, np.abs(dr))*ss(.95, .80, up)*(n2 > .45)); rk = np.maximum(rk, ss(-4, 10, I['cl']+22*(n1-.5))*ss(.93, .80, up+.12*(n2-.5))*core)
    if isrock: rk = np.maximum(1-ss(.70, .97, up+(n2-.5)*.5)*(n1 > .45)*.7, .3)
    # 맨땅: 빗물 골, 서쪽·북쪽 안벽의 무너진 자리, 능선의 닳은 길, 물이 빠진 호숫가
    slip = inner*ss(70, 105, th)*ss(232, 205, th)*ss(-150, -90, dr)*ss(.58, .66, fbm(s/16., dr/42.+3, o=3)+.10*ss(-60, -12, dr))*ss(.975, .93, up); crest_ = ss(4.5, 1., np.abs(dr+1.5))*(n2 > .36)*(np.abs(dr) < 8)
    red = ss(-30, -4, ld+9*(n2-.5)+7*(n1-.5)-9*ss(0, -60, x)*ss(10, 40, y)); bare = np.clip(np.maximum.reduce([.95*ss(.35, .75, I['rill']), .8*ss(.45, .8, I['rill2']), slip, crest_*.9, red]), 0, 1); worn = ss(2.3, 1.1, pd)
    # 구상나무와 진달래 덤불: 남쪽 안벽(북향)은 짙게 덮이고 서쪽·북쪽 안벽은 풀밭이다
    south = inner*ss(196, 226, th)*ss(352, 322, th); dark = south*ss(-155, -110, dr+34*(n1-.5)); east = inner*(ss(318, 340, th)+ss(48, 20, th)*(th < 90))*ss(-150, -40, dr); w0 = fbm(x/140+7, y/140, o=4); out = ss(3, 26, dr)
    forest = out*np.clip(ss(.44, .58, w0+.10*ss(1800, 1550, z)+.05*np.sin(np.radians(th))), 0, 1); plain = ss(-200, -900, x)*ss(1620, 1680, z)*(far > 480); forest = forest*(1-.80*plain); shr = np.clip(np.maximum.reduce([dark*ss(.30, .46, n1*.5+n2*.5+.14*south), east*ss(.47, .60, n1*.55+n2*.45)*.9, inner*(1-south)*ss(.60, .70, n1*.6+n2*.4)*.6, forest*ss(.28, .50, n2*.6+n1*.4)]), 0, 1)*(1-.85*rk)*(1-red)*ss(1.5, 4, pd)
    talus = core*out*ss(.12, .5, I['cw'])*ss(-60, 0, I['cl']+30*(n1-.5))*(1-rk)*ss(.30, .55, n2)*ss(1880, 1800, z); bf = field(x, y, I)
    return dict(rock=np.clip(rk, 0, 1), shrub=shr*(1-.6*bf), bare=np.clip(np.maximum(bare, talus*.85)*(1-rk), 0, 1), path=worn, tra=tr, red=red, scree=np.clip(np.maximum(bf, talus), 0, 1), wood=forest*ss(1800, 1500, z), dr=dr, s=s, n1=n1, n2=n2, n3=n3, ao=occ(V, N, HC, HORC) if core else occ(V, N, HM, HORM))
def field(x, y, I):           # 동쪽 안벽의 현무암 너덜: 데크 아래에서 호수 남쪽 꼬리까지 띠를 이룬다(사진)
    d = lambda ax, ay, bx, by: (lambda t: np.hypot(x-ax-t*(bx-ax), y-ay-t*(by-ay)))(np.clip(((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2), 0, 1)); q = np.minimum(d(30, -62, 150, -30), d(150, -30, 196, 30)+10)+26*(fbm(x/23, y/23, o=3)-.5); return ss(44, 14, q)*ss(-6, -14, I['dr'])*ss(6, -4, I['lake'])
mix = lambda a, b, t: a+(b-a)*np.asarray(t)[:, None]
def paint(V, N, S):       # 여름 색
    x, y, z = V.T; C = lambda *c: np.array(c, float)[None]; st = np.clip(.45*noise(S['s']/3.2, z/26.)+.35*noise(S['s']/9., z/60.+4)+.35*S['n3']-.05, 0, 1); tra = mix(C(.105, .10, .095), C(.37, .355, .325), st); tra = mix(tra, C(.50, .47, .42), ss(.62, .74, fbm(S['s']/22., z/38., o=3))*.7); bas = mix(C(.030, .028, .028), C(.125, .112, .105), np.clip(.6*S['n3']+.4*S['n2'], 0, 1)); rock = mix(bas, tra, S['tra'])
    gr = mix(C(.075, .125, .030), C(.185, .215, .065), np.clip(S['n2']*1.3-.25+.5*(S['n1']-.5), 0, 1)); gr = mix(gr, C(.026, .050, .017), S['shrub']*(.72+.28*S['n3'])); gr = mix(gr, C(.040, .075, .022), S['wood']*.7); soil = mix(C(.27, .215, .155), C(.095, .045, .036), S['red']*ss(.35, .6, S['n2']+.25*S['n3']))
    c = mix(gr, soil, S['bare']); c = mix(c, mix(bas, tra, S['tra']*.8), np.maximum(S['rock'], S['scree']*.45)); c = mix(c, C(.17, .145, .115), S['path']*.75); return c*(.42+.58*S['ao'])[:, None]
LS, RS_, MS_ = surface(LV, LN), surface(RP, RNm, True), surface(MV, MN_, False, False); mesh('Crater', LV, LF, 'Land', paint(LV, LN, LS)); mesh('Pinnacles', RP, RF, 'Rock', paint(RP, RNm, RS_), False); mesh('Slopes', MV, MF, 'Around', paint(MV, MN_, MS_), to=AROUND); log('painted')
TREE = BVHTree.FromPolygons([tuple(v) for v in np.vstack([LV, MV-[0, 0, .02]])], [tuple(map(int, f)) for f in np.vstack([LF, MF+len(LV)])]); down = Vector((0, 0, -1))
def drop(x, y): h = TREE.ray_cast(Vector((float(x), float(y), 2100)), down); return (h[0].z, h[1].z) if h[0] is not None else (float(Hz(x, y)[0]), 1.)       # 실제로 그려지는 면 위의 높이와 기울기. 여기에 놓으면 뜨지 않는다

# ── 4. 부재: 상자, 관, 덩어리
class Part:
    def __init__(s): s.v, s.f, s.c, s.n = [], [], [], 0
    def add(s, v, f, c=(1, 1, 1, 0)): f = np.asarray(f); f = f if f.shape[1] == 3 else np.vstack([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); s.v.append(np.asarray(v, float)); s.f.append(f+s.n); s.c.append(np.repeat([c if len(c) == 4 else (*c, 0)], len(v), 0)); s.n += len(v)
    def box(s, c, d, a=0, tilt=0, col=(1, 1, 1, 0)):
        q = np.array([(i, j, k) for k in (-.5, .5) for j in (-.5, .5) for i in (-.5, .5)])*d; x = q[:, 0]*cos(tilt)-q[:, 2]*sin(tilt); z = q[:, 0]*sin(tilt)+q[:, 2]*cos(tilt); y = q[:, 1]; s.add(np.c_[x*cos(a)-y*sin(a), x*sin(a)+y*cos(a), z]+c, [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]], col)
    def bar(s, a, b, w, col=(1, 1, 1, 0)): a, b = np.array(a, float), np.array(b, float); d = b-a; L = np.linalg.norm(d); s.box((a+b)/2, (L, w, w), atan2(d[1], d[0]), np.arcsin(d[2]/L), col)
    def tube(s, p, r, m=6, col=(1, 1, 1, 0)):      # 굵기가 변하는 관
        p = np.asarray(p, float); r = np.broadcast_to(r, len(p)); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]+1e-9; ref = np.array([0, 0, 1.]) if abs(d[0, 2]) < .8 else np.array([1., 0, 0]); u = np.cross(d, ref); u /= np.linalg.norm(u, axis=1)[:, None]+1e-9; w = np.cross(d, u); a = np.arange(m)/m*2*pi
        V = (p[:, None]+r[:, None, None]*(np.cos(a)[None, :, None]*u[:, None]+np.sin(a)[None, :, None]*w[:, None])).reshape(-1, 3); i = np.arange(m); j = (i+1) % m; F = np.vstack([np.c_[i+k*m, j+k*m, j+k*m+m, i+k*m+m] for k in range(len(p)-1)]); n = len(V); V = np.vstack([V, p[:1], p[-1:]]); s.add(V, np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]], np.c_[j, i, np.full(m, n)], np.c_[i+n-m, j+n-m, np.full(m, n+1)]]), col)
    def ball(s, c, r, col=(1, 1, 1, 0), m=8, k=5):
        t = np.linspace(0, pi, k+1); s.tube_raw(np.asarray(c, float), np.asarray(r, float)*np.ones(3), t, m, col)
    def tube_raw(s, c, r, t, m, col):
        a = np.arange(m)/m*2*pi; V = np.vstack([np.c_[np.sin(q)*np.cos(a), np.sin(q)*np.sin(a), np.full(m, np.cos(q))] for q in t[1:-1]]+[[[0, 0, 1], [0, 0, -1]]])*r+c; i = np.arange(m); j = (i+1) % m; h = len(t)-2; s.add(V, np.vstack([np.vstack([np.c_[i+k*m, i+k*m+m, j+k*m+m], np.c_[i+k*m, j+k*m+m, j+k*m]]) for k in range(h-1)]+[np.c_[i, j, np.full(m, h*m)], np.c_[j+(h-1)*m, i+(h-1)*m, np.full(m, h*m+1)]]), col)
    def get(s): return np.vstack(s.v), np.vstack(s.f), np.vstack(s.c)
    def done(s, name, m, vc=False, to=None): v, f, c = s.get(); return mesh(name, v, f, m, c[:, :3] if vc else None, False, to or MODEL)

# ── 5. 탐방로와 정상: 나무 데크길, 밧줄 난간, 전망 데크, 표지석, 표지목, 둥근 초소
SPOT = [(T.DECK[0], T.DECK[1], 170), (-1020, -470, 260), (760, 180, 150), (75, 180, 90)]; near = lambda q: any(hypot(q[0]-a, q[1]-b) < c for a, b, c in SPOT); WOOD, ROPE = Part(), Part()
for n, w in T.WAY.items():
    d = np.gradient(w, axis=0); L = np.hypot(d[:, 0], d[:, 1]); nr = np.c_[-d[:, 1]/L, d[:, 0]/L, L*0]; half = 1.05
    for i in range(len(w)-1):
        a = atan2(w[i+1, 1]-w[i, 1], w[i+1, 0]-w[i, 0])
        if hypot(w[i, 0]-T.DECK[0], w[i, 1]-T.DECK[1]) < 6.5: continue
        if near(w[i]):
            m = 5 if abs(w[i+1, 2]-w[i, 2]) < .55 else 6
            for j in range(m): t = (j+.5)/m; WOOD.box(w[i]+(w[i+1]-w[i])*t+[0, 0, .0], (1.5/m*.90, 2*half+.12*((i*5+j)*37 % 7-3)/7, .06), a)
            for sd in (-.8, .8): WOOD.bar(w[i]+nr[i]*sd-[0, 0, .10], w[i+1]+nr[i+1]*sd-[0, 0, .10], .13)
        else: v = np.vstack([w[i]+nr[i]*half, w[i]-nr[i]*half, w[i+1]-nr[i+1]*half, w[i+1]+nr[i+1]*half]); WOOD.add(np.vstack([v, v-[0, 0, .4]]), [[0, 1, 2, 3], [1, 0, 4, 5], [3, 2, 6, 7], [2, 1, 5, 6], [0, 3, 7, 4]])
    for sd in (-1, 1):
        last = None
        for i in range(0, len(w), 2):
            q = w[i]+nr[i]*sd*(half+.12); far = min(hypot(q[0]-a, q[1]-b)-c for a, b, c in SPOT)
            if far > 420 or hypot(q[0]-T.DECK[0], q[1]-T.DECK[1]) < 8.5 or any(np.hypot(o[:, 0]-q[0], o[:, 1]-q[1]).min() < 1.1 for k, o in T.WAY.items() if k != n): last = None; continue
            WOOD.box(q+[0, 0, .38], (.13, .13, 1.45), atan2(d[i, 1], d[i, 0]))
            if last is not None:
                for h in (.55, .98): m = (last+q)/2+[0, 0, h-.07]; ROPE.bar(last+[0, 0, h], m, .035); ROPE.bar(m, q+[0, 0, h], .035)
            last = q
DX, DY, DZ = T.DECK; A0 = atan2(T.C0[1]-DY, T.C0[0]-DX); ex, ey = np.array([cos(A0), sin(A0), 0]), np.array([-sin(A0), cos(A0), 0]); at = lambda a, b, c: np.array([DX, DY, DZ])+ex*a+ey*b+[0, 0, c]
for k in range(3):              # 분화구를 보고 앉는 넓은 나무 단
    for j in range(17): WOOD.box(at(-4.6+k*3.2+(j-8)*.19, 0, .30-k*.36), (.17, 17-k*1.6, .07), A0)
    WOOD.box(at(-4.6+k*3.2, 0, .30-k*.36-.45), (3.1, 16.6-k*1.6, .82), A0)
for a, b0, b1, z in ((3.45, -6.7, 6.7, -.45), (-6.2, -8.4, -2.4, .3), (-6.2, 2.4, 8.4, .3)):
    m = int((b1-b0)/1.9)+1; q = [at(a, b0+(b1-b0)*i/(m-1), z) for i in range(m)]
    for i in range(m): WOOD.box(q[i]+[0, 0, .5], (.13, .13, 1.2), A0)
    for i in range(m-1): [WOOD.bar(q[i]+[0, 0, h], q[i+1]+[0, 0, h], .08) for h in (.42, .75, 1.08)]
WOOD.done('Boardwalk', 'Timber'); ROPE.done('Ropes', 'Rope')
SX, SY = 2.4, 11.4; sz = drop(*at(SX, SY, 0)[:2])[0]; SA = A0+atan2(SY-7.2, SX+2.4)-pi/2; STONE_AT = (*at(SX, SY, 0)[:2], sz-.1, SA)
p, q = rock(1.35, .55, 1.85, .7, 77, (0, .03), .085, (0, .2), 9, .62); p, q = simplify(p, q, 1500); STONE = (p, q); mesh('SummitStone', np.c_[p[:, 0]*cos(SA)-p[:, 1]*sin(SA)+STONE_AT[0], p[:, 0]*sin(SA)+p[:, 1]*cos(SA)+STONE_AT[1], p[:, 2]+STONE_AT[2]], q, 'Stone', smooth=False)
# 표지석의 세 글자 白鹿潭: 글꼴을 쓰지 않고 획을 선으로 적었다 (칸 0~10, 왼쪽 위가 원점)
GLYPH = ['5 0 4 2;2 2 8 2;2 2 2 10;8 2 8 10;2 6 8 6;2 10 8 10', '5 0 5 1.2;1 1.4 9.4 1.4;1 1.4 1 6 0 10;2.4 3 8.6 3;2.4 3 2.4 5;8.6 3 8.6 5;4.4 1.4 4.4 5;6.6 1.4 6.6 5;2.4 5 8.6 5;2.6 6 2.6 10 4.6 9.2;2.6 7.8 4.6 7.6;8.8 6 6 7.6;6 6 6 9.8 9.4 9.8 9.4 8.8', '.8 .8 1.8 1.8;.3 3.6 1.4 4.5;.4 9.6 2 6.4;3 1 9.8 1;5 0 5 3.4;7.8 0 7.8 3.4;3.4 2.2 9.4 2.2;3.4 2.2 3.4 4.4;9.4 2.2 9.4 4.4;3.4 4.4 9.4 4.4;4.2 5.4 8.6 5.4;4.2 5.4 4.2 7.8;8.6 5.4 8.6 7.8;4.2 6.6 8.6 6.6;4.2 7.8 8.6 7.8;2.8 8.9 9.9 8.9;6.4 7.8 6.4 10']
STONE_TREE = BVHTree.FromPolygons([tuple(v) for v in p], [tuple(map(int, f)) for f in q]); INK = Part()       # 바위 앞면(-y)에 획을 붙인다
def ink(u, z): h = STONE_TREE.ray_cast(Vector((u, -3, z)), Vector((0, 1, 0))); return None if h[0] is None else np.array([u, h[0].y-.004, z])
for k, g_ in enumerate(GLYPH):
    for st in g_.split(';'):
        v = np.array(st.split(), float).reshape(-1, 2)*.036; pts = np.vstack([np.linspace(a, b, 5) for a, b in zip(v[:-1], v[1:])]); l_ = None
        for a, b in pts:
            c = ink(a-.18, 1.46-k*.43-b)
            if c is not None and l_ is not None and np.linalg.norm(c-l_) > 1e-4: INK.bar(l_, c, .024)
            l_ = c
v, f, _ = INK.get(); INKP = (v, f); c, s = cos(SA), sin(SA); mesh('Inscription', np.c_[v[:, 0]*c-v[:, 1]*s+STONE_AT[0], v[:, 0]*s+v[:, 1]*c+STONE_AT[1], v[:, 2]+STONE_AT[2]], f, 'Carving', smooth=False)
SIGN = Part(); SIGNS = []       # 표지목: 자리와 크기는 추정
for a, b, h, w_ in ((6.4, -3.2, 2.5, .30), (-9.4, 11.5, 2.3, .16)): q = at(a, b, 0); q[2] = drop(q[0], q[1])[0]; SIGN.box(q+[0, 0, h/2-.3], (w_*.8, w_, h+.6), A0); SIGNS.append([*q.tolist(), A0, h, w_])
q = at(-9.4, 11.5, 0); q[2] = SIGNS[1][2]; [SIGN.box(q+[0, 0, z]+ey*o, (.05, 1.05, .26), A0+t) for z, o, t in ((2.0, .5, .1), (1.62, -.5, -.2))]; SIGN.done('Signposts', 'Sign')
q = at(-15.5, 13, 0); hz = min(drop(q[0]+a, q[1]+b)[0] for a in (-2.4, 2.4) for b in (-2.4, 2.4)); HUTP = Part(); t = np.linspace(0, pi/2, 7); m = 20; a = np.arange(m)/m*2*pi; pr = [(2.7, -1.), (2.7, 1.1)]+[(2.7*cos(u), 1.1+2.0*sin(u)) for u in t[1:]]; V = np.vstack([np.c_[r_*np.cos(a), r_*np.sin(a), np.full(m, z)] for r_, z in pr]); i = np.arange(m); j = (i+1) % m; HUTP.add(V+[q[0], q[1], hz+.4], np.vstack([np.c_[i+k*m, j+k*m, j+k*m+m, i+k*m+m] for k in range(len(pr)-1)]))
ha = A0+2.3; hd = np.array([cos(ha), sin(ha), 0]); HUTP.box(q*[1, 1, 0]+hd*2.5+[0, 0, hz+1.25], (1.3, 1.9, 2.4), ha); HUTP.box(q*[1, 1, 0]+[0, 0, hz+.25], (6.4, 6.4, .3), ha); HUTP.done('GuardHut', 'Hut'); HUT_AT = (float(q[0]), float(q[1]), float(hz), ha)
hs = Part()
for p_ in T.lines('hut'):      # 윗세오름과 진달래밭 등의 대피소: 지도의 외곽선, 높이는 추정
    p_ = p_[:-1]; a = np.sum(p_[:, 0]*np.roll(p_[:, 1], -1)-np.roll(p_[:, 0], -1)*p_[:, 1]); p_ = p_ if a > 0 else p_[::-1]; m = len(p_); z0 = Hz(p_[:, 0], p_[:, 1]); i = np.arange(m); j = (i+1) % m; hs.add(np.vstack([np.c_[p_, np.full(m, z0.min()-1)], np.c_[p_, np.full(m, z0.max()+3.2)], [[*p_.mean(0), z0.max()+4.6]]]), np.vstack([np.c_[i, j, j+m], np.c_[i, j+m, i+m], np.c_[i+m, j+m, np.full(m, 2*m)]]))
hs.done('Shelters', 'Hut', to=AROUND); log('summit')

# ── 6. 구상나무, 고사목, 덤불, 너덜
def fir(seed, hi=True):        # 키 1. 층층이 돌려난 가지. 색의 넷째 값: 0 줄기, 1 잎
    r = np.random.RandomState(seed); g = Part(); lean = r.uniform(-.05, .05, 2); ax = lambda z: np.array([lean[0]*z*z, lean[1]*z*z, z]); g.tube([ax(-.12), ax(.4), ax(.97)], [.026, .017, .004], 5 if hi else 3, (.10, .085, .07, 0)); K = 19 if hi else 5; flat = r.uniform(.85, 1.1)
    for k in range(K):
        t = k/(K-1); z = .10+.84*t**.92; L = (.31*(1-z)**.66+.035)*flat; o = ax(z)
        if not hi:
            m = 8; a = np.arange(m)/m*2*pi+k*1.1; q = L*1.18*np.where(np.arange(m) % 2, .55, 1.08)*r.uniform(.85, 1.15, m); v = np.vstack([[o+[0, 0, .20*(1-t)+.075]], np.c_[o[0]+q*np.cos(a), o[1]+q*np.sin(a), o[2]-.015-.10*q]]); g.add(v, [[0, 1+i, 1+(i+1) % m] for i in range(m)], (1, 1, 1, 1)); continue
        m = 8 if t < .4 else 6
        for i in range(m):
            l = L*r.uniform(.72, 1.15); a = i/m*2*pi+k*1.9+r.uniform(-.2, .2); u, n = np.array([cos(a), sin(a), 0]), np.array([-sin(a), cos(a), 0]); up = .16*(t-.15); P0, P1, P2 = o, o+u*l*.55+[0, 0, l*(.10+up)], o+u*l+[0, 0, l*(.02+up)]; w = l*.21
            v = [P0+n*w*.35, P0-n*w*.35, P1-n*w, P1+n*w, P2]; f = [[0, 1, 2], [0, 2, 3], [3, 2, 4]]
            for c, sg in ((.30, 1), (.30, -1), (.52, 1), (.52, -1), (.74, 1), (.74, -1)): b = P0+(P2-P0)*c+[0, 0, l*.08*(1-abs(c-.55))]; e = b+u*l*.22+n*sg*l*(.46-.34*c); b2 = b+u*l*.13; v += [b, b2, e]; h = len(v); f.append([h-3, h-2, h-1])
            g.add(v, f, (1, 1, 1, 1))
    if hi: g.add([ax(.90)+[.02, 0, 0], ax(.90)-[.02, 0, 0], ax(1.02)], [[0, 1, 2]], (1, 1, 1, 1))
    return g.get()
def firnear(seed):             # 바로 앞에서 볼 구상나무(화면용): 가지마다 잔가지를 빗살처럼 달고 바늘잎은 셰이더가 도려낸다. 색 자리: 폭 방향, 길이 방향, 종류(.3 잔가지, .7 원가지)
    r = np.random.RandomState(seed); g = Part(); lean = np.random.RandomState(seed).uniform(-.05, .05, 2); ax = lambda z: np.array([lean[0]*z*z, lean[1]*z*z, z]); g.tube([ax(-.12), ax(.4), ax(.99)], [.024, .015, .003], 7, (.10, .085, .07, 0)); K = 21
    def rib(a, b, n, w, k): w0 = w; g.add([a-n*w0, a+n*w0, b+n*w0*.75, b-n*w0*.75], [[0, 1, 2], [0, 2, 3]]); g.c[-1] = np.array([(0, 0, k, 1), (1, 0, k, 1), (1, 1, k, 1), (0, 1, k, 1)], float)
    for k in range(K):
        t = k/(K-1); z = .09+.87*t**.92; L = (.31*(1-z)**.66+.035)*.98; m = 7 if t < .6 else 5
        for i in range(m):
            l = L*r.uniform(.75, 1.12); a = i/m*2*pi+k*1.9+r.uniform(-.2, .2); u, n = np.array([cos(a), sin(a), 0]), np.array([-sin(a), cos(a), 0]); up = .20*(t-.12); p = lambda c: ax(z)+u*l*c+[0, 0, l*(.34*c*(1-c)+up*c+.10*max(c-.7, 0))]; q = [p(c) for c in (.0, .5, 1.)]; tw = np.array([0, 0, 1.])
            g.tube([q[0], q[1], p(.92)], [.0065*(1-t*.6), .004*(1-t*.5), .0012], 3, (.10, .085, .07, 0)); rib(p(.30), p(.66), n, .013, .49); rib(p(.64), p(1.04), n, .013, .49)
            N = 7 if t < .6 else 4
            for j in range(N):
                c = .20+.72*(j+.5*r.rand())/N; bl = l*(.52-.34*c)*r.uniform(.8, 1.15)
                for sg in (1, -1): d = u*.62+n*sg*.78+[0, 0, r.uniform(-.10, .22)]; d /= np.linalg.norm(d); b = p(c); s_ = np.cross(d, tw); s_ /= np.linalg.norm(s_); s_ = s_*cos(.5)+np.cross(d, s_)*sin(.5)*r.choice([-1, 1]); s_ /= np.linalg.norm(s_); rib(b, b+d*bl+[0, 0, -bl*.08], s_, .0125, .25)
    for i in range(3): a = i*pi/3; rib(ax(.94), ax(1.03), np.array([cos(a), sin(a), 0]), .010, .25)
    return g.get()
def snag(seed):                # 고사목: 잎이 지고 하얗게 바랜 줄기와 가지
    r = np.random.RandomState(seed); g = Part(); b = r.uniform(-.16, .16, 2); ax = lambda z: np.array([b[0]*z**2+.02*sin(z*7+seed), b[1]*z**2+.02*cos(z*6+seed), z]); top = r.uniform(.8, 1.); g.tube([ax(z) for z in np.linspace(-.1, top, 6)], np.linspace(.040, .006, 6), 5)
    for k in range(17):
        z = r.uniform(.20, top*.95); a = k*2.4+r.rand(); l = .30*(1.12-z)*r.uniform(.5, 1.2); u = np.array([cos(a), sin(a), 0]); p0 = ax(z); p1 = p0+u*l*.55+[0, 0, l*r.uniform(-.05, .25)]; p2 = p1+u*l*.5+[0, 0, l*r.uniform(-.15, .4)]+[*r.uniform(-.05, .05, 2), 0]; g.tube([p0, p1, p2], [.011, .007, .002], 3)
        if l > .13: e = p1+np.array([-u[1], u[0], .3])*l*.38*(1 if k % 2 else -1); g.tube([p1, (p1+e)/2+[0, 0, .01], e], [.005, .004, .001], 3)
    return g.get()
def lump(seed, cuts=11, tris=130, flat=.8):
    r = np.random.RandomState(seed); g = np.linspace(-1.2, 1.2, 14); X, Y, Z = np.meshgrid(g, g, g, indexing='ij'); f = np.full(X.shape, 9.)
    for k in range(cuts): v = r.randn(3); v[2] = abs(v[2])*flat if k else -1; v /= np.linalg.norm(v); f = np.minimum(f, r.uniform(.58, .95)-(X*v[0]+Y*v[1]+Z*v[2]))
    f += (fbm(X*1.3+seed, Y*1.3, Z*1.3, 2)-.5)*.25; f[0] = f[-1] = f[:, 0] = f[:, -1] = f[:, :, 0] = f[:, :, -1] = -.1; p, q = nets(f, np.array([-1.2]*3), g[1]-g[0]); return simplify(p, q, tris)
def puff(seed, n, leaf, core=0):      # 잎 무더기: 울퉁불퉁한 덩어리 겉에 잎 조각을 바깥을 보게 흩는다
    r = np.random.RandomState(seed); d = r.randn(n, 3); d[:, 2] = np.abs(d[:, 2])*1.1-.18; d /= np.linalg.norm(d, axis=1)[:, None]; R0 = .80+.42*(noise(d[:, 0]*2.1+seed*3.7+9, d[:, 1]*2.1+9, d[:, 2]*2.1+9)-.35); c = d*R0[:, None]*[.68, .68, .50]*r.uniform(.80, 1.04, (n, 1)); c[:, 2] = np.maximum(c[:, 2], .02); nn = d+r.randn(n, 3)*.42; nn /= np.linalg.norm(nn, axis=1)[:, None]; u = np.cross(nn, r.randn(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; v = np.cross(nn, u); s = leaf*r.uniform(.7, 1.35, (n, 1)); V = np.stack([c-u*s, c-v*s*.62, c+u*s, c+v*s*.62], 1).reshape(-1, 3); i = np.arange(n)[:, None]*4; F = np.vstack([i+[0, 1, 2], i+[0, 2, 3]])
    if core: p, q = lump(20+seed % 2, 7, 46 if n > 99 else 14); V = np.vstack([V, p*[.40, .40, .30]*(.62 if n > 99 else 1)]); F = np.vstack([F, q+4*n])
    return V, F
FIR, FIRL, SNAG = [fir(s) for s in range(3)], [fir(s, False) for s in range(3)], [snag(s) for s in range(3)]; PUFF, PUFFL = [puff(s, 280, .056, 1) for s in range(2)], [puff(s, 56, .115, 1) for s in range(2)]; LUMP, LUMPL = [lump(s) for s in range(4)], [lump(s, tris=26) for s in range(4)]
WE = T.WAY['east']; F0 = WE[np.argmin(np.abs(WE[:, 0]-760)), :2]; AZ = np.array([-1010., -470.]); r = np.random.RandomState(8)
def cand(n, x0, x1, y0, y1):
    x, y = r.uniform(x0, x1, n), r.uniform(y0, y1, n); H, I = land(x, y); e = 1.5; gx = (land(x+e, y)[0]-land(x-e, y)[0])/3; gy = (land(x, y+e)[0]-land(x, y-e)[0])/3; nz = 1/np.sqrt(1+gx*gx+gy*gy); N = np.c_[-gx*nz, -gy*nz, nz]; return x, y, H, I, N, surface(np.c_[x, y, H], N)
def plant(L, x, y, ok, size, ks, extra, lim, deep=.1):
    for q in np.flatnonzero(ok):
        if len(L) >= lim: return
        z, up = drop(x[q], y[q]); s = size[q]; L.append((x[q], y[q], z-deep*s-.25*(1-up)*s, s, r.rand()*6.28, r.randint(ks), extra[q] if np.ndim(extra) else extra))
TR, SN, SH, BO = [], [], [], []
while len(TR) < 3300:                       # 분화구 안: 남쪽 안벽의 낮게 누운 구상나무
    x, y, H, I, N, S = cand(6000, -380, 230, -310, 150); ok = (I['dr'] < -4) & (I['path'] > 3) & (S['rock'] < .5) & (I['deck'] > 14) & (I['lake'] < -20); plant(TR, x, y, ok & (r.rand(6000) < S['shrub']**1.5*.75), r.uniform(1.3, 3.0, 6000)*(.75+.4*ss(0, -90, I['dr'])), 3, 0., 3300)
while len(TR) < 13500:                      # 바깥 비탈
    x, y, H, I, N, S = cand(8000, -1300, 1500, -1150, 1200); q = np.hypot(x, y); ok = (I['dr'] > 5) & (I['path'] > 3.2) & (S['rock'] < .5) & (I['deck'] > 20); u = r.rand(8000); sz = r.uniform(2.2, 4.6, 8000)*(1+.35*ss(1850, 1650, H)); p_ = S['shrub']*np.where(q < 650, .85, .5)*ss(1700, 1000, q); plant(TR, x, y, ok & (u < p_), sz, 3, 0., 13500); plant(SN, x, y, ok & (u > .965) & (S['shrub'] > .25), sz*.95, 3, 0., 520)
x, y, H, I, N, S = cand(5000, F0[0]-130, F0[0]+130, F0[1]-130, F0[1]+130); q = np.hypot(x-F0[0], y-F0[1]); ok = (I['path'] > 3) & (S['rock'] < .6) & (q < 125); u = r.rand(5000); plant(TR, x, y, ok & (u < .26), r.uniform(2.6, 5.4, 5000), 3, 0., 14900); plant(SN, x, y, ok & (u > .95), r.uniform(3, 5.4, 5000), 3, 0., 760)
x, y, H, I, N, S = cand(26000, AZ[0]-190, AZ[0]+330, AZ[1]-230, AZ[1]+230); q = np.hypot(x-AZ[0], y-AZ[1]); ok = (I['path'] > 1.9) & (S['rock'] < .5) & (r.rand(len(x)) < .60*ss(300, 60, q)*ss(.40, .56, fbm(x/19, y/19, o=3))); plant(SH, x, y, ok, r.uniform(1.0, 2.3, len(x)), 2, r.uniform(.75, 1., len(x)), 5200, .06)      # 철쭉 평원
while len(SH) < 11500:
    x, y, H, I, N, S = cand(9000, -900, 1100, -800, 800); ok = (I['path'] > 1.9) & (S['rock'] < .5) & (I['deck'] > 12) & (I['lake'] < -14); plant(SH, x, y, ok & (r.rand(9000) < np.where(I['dr'] < 0, .5, .28)*np.maximum(S['shrub'], .30*S['scree']+.10*(S['n1'] > .5))*ss(1000, 500, np.hypot(x, y))), r.uniform(.8, 2.2, 9000), 2, (S['n1'] > .52)*.75, 11500, .06)
def stones(n, x0, x1, y0, y1, den, size, lim):
    while len(BO) < lim: x, y, H, I, N, S = cand(n, x0, x1, y0, y1); plant(BO, x, y, (r.rand(n) < den(x, y, I, S)) & (I['path'] > 2.2) & (I['deck'] > 10), size(n), 4, S['tra'], lim, .12)
stones(9000, 0, 210, -140, 110, lambda x, y, I, S: field(x, y, I)*.75, lambda n: .40+1.0*r.rand(n)**1.7+1.7*r.rand(n)**11, 6200)       # 현무암 너덜
stones(3000, -95, 70, -90, 110, lambda x, y, I, S: ss(-26, -3, I['lake'])*ss(30, 4, I['lake'])*np.where((y < 10) | (x > 25), .8, .10), lambda n: .25+.9*r.rand(n)**2.2, 6900)        # 물가와 물속의 돌
stones(4000, -40, 210, -240, 170, lambda x, y, I, S: ss(-34, -10, I['dr'])*ss(1, -5, I['dr'])*(x > 60)*.10, lambda n: .8+1.9*r.rand(n)**2, 7150)          # 동릉 아래 큰 바위
stones(9000, -560, 120, -520, 260, lambda x, y, I, S: (I['dr'] > 10)*S['scree']*(1-S['rock'])*.5, lambda n: .4+1.4*r.rand(n)**2+2.2*r.rand(n)**12, 9000)      # 절벽 밑의 낙석
stones(9000, -1200, 1100, -900, 800, lambda x, y, I, S: (I['dr'] > 6)*.04*(S['n2'] > .5), lambda n: .3+1.1*r.rand(n)**3, 9600)
TR, SN, SH, BO = (np.array(a) for a in (TR, SN, SH, BO)); GR = []
LK = np.array([82., 14.]); STAND = [(T.DECK[0], T.DECK[1], 60), (*AZ, 60), (*F0, 48), (*LK, 60), (75, 185, 45)]
for a, b, c in STAND:           # 서서 보는 자리 둘레의 풀포기
    n = 15000; q, u = c*r.rand(n)**.8, r.rand(n)*2*pi; x, y = a+q*np.cos(u), b+q*np.sin(u); H, I = land(x, y); e = 1.; g_ = np.hypot(land(x+e, y)[0]-H, land(x, y+e)[0]-H); ok = (I['path'] > 1.6) & (I['deck'] > 11) & (I['lake'] < -7) & (g_ < 1) & (r.rand(n) < .25+.75*ss(.42, .56, fbm(x/6, y/6, o=3)))*(field(x, y, I) < .4); x, y = x[ok][:4200], y[ok][:4200]; GR += [(p_, q_, drop(p_, q_)[0]-.04, r.uniform(.6, 1.15), r.rand()*6.28, 0, 0) for p_, q_ in zip(x, y)]
GR = np.array(GR); GR = GR[~((np.hypot(GR[:, 0]-STONE_AT[0], GR[:, 1]-STONE_AT[1]) < 2.6))];      # 표지석의 글씨를 가리지 않게
log('firs', len(TR), 'snags', len(SN), 'shrubs', len(SH), 'boulders', len(BO), 'grass', len(GR))
def scatter(name, src, L, m, tone, to=MODEL):     # 원본 하나를 점마다 세우는 지오메트리 노드. 점에 크기, 방향, 색조가 들어 있다
    nt = MAT[m].node_tree; b = nt.nodes['Principled BSDF'].inputs['Base Color']; col = b.links[0].from_socket; at_ = nt.nodes.new('ShaderNodeAttribute'); at_.attribute_type = 'INSTANCER'; at_.attribute_name = 'tone'; mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY'; nt.links.new(col, mx.inputs[0]); nt.links.new(at_.outputs['Vector'], mx.inputs[1]); nt.links.new(mx.outputs[0], b); rr = np.random.RandomState(1)
    for k, s_ in enumerate(src):
        q = L[L[:, 5] == k]; p = np.asarray(s_[0]); one = mesh(f'{name}Source{k}', p, s_[1], m, np.repeat(.55+.75*np.clip(p[:, 2:3], 0, 1), 3, 1), False, SOURCE); me = bpy.data.meshes.new(f'{name}{k}'); me.vertices.add(len(q)); me.vertices.foreach_set('co', q[:, :3].astype(np.float32).ravel()); o = bpy.data.objects.new(f'{name}{k}', me); to.objects.link(o); tn = tone(q) if callable(tone) else np.array(tone)
        for n, ty, v in (('size', 'FLOAT', q[:, 3]), ('turn', 'FLOAT', q[:, 4]), ('tone', 'FLOAT_VECTOR', tn*rr.uniform(.75, 1.4, (len(q), 1))*rr.uniform([.85, .92, .8], [1.25, 1.1, 1.2], (len(q), 3)))): me.attributes.new(n, ty, 'POINT').data.foreach_set('vector' if v.ndim > 1 else 'value', v.astype(np.float32).ravel())
        ng = bpy.data.node_groups.new(f'{name}{k}', 'GeometryNodeTree'); ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry'); N = ng.nodes.new; gi, go, ins, ob, cx, a1, a2 = N('NodeGroupInput'), N('NodeGroupOutput'), N('GeometryNodeInstanceOnPoints'), N('GeometryNodeObjectInfo'), N('ShaderNodeCombineXYZ'), N('GeometryNodeInputNamedAttribute'), N('GeometryNodeInputNamedAttribute'); ob.inputs['Object'].default_value = one; a1.inputs[0].default_value = 'size'; a2.inputs[0].default_value = 'turn'
        for u, w in ((gi.outputs[0], ins.inputs['Points']), (ob.outputs['Geometry'], ins.inputs['Instance']), (a1.outputs[0], ins.inputs['Scale']), (a2.outputs[0], cx.inputs[2]), (cx.outputs[0], ins.inputs['Rotation']), (ins.outputs[0], go.inputs[0])): ng.links.new(u, w)
        o.modifiers.new('Scatter', 'NODES').node_group = ng
SOURCE = coll('Sources'); SOURCE.hide_render = SOURCE.hide_viewport = True; mat('Boulder', (.1, .1, .1), vcol=True); rockc = lambda q: np.array([.075, .068, .066])+(np.array([.27, .26, .24])-[.075, .068, .066])*q[:, 6:7]
scatter('Firs', FIR, TR, 'Fir', (.030, .054, .022)); scatter('Snags', SNAG, SN, 'Snag', (.30, .285, .26)); scatter('Shrubs', PUFF, SH, 'Shrub', (.055, .085, .026)); scatter('Boulders', LUMP, BO, 'Boulder', rockc)

# ── 7. 탐방객, 노루, 까마귀: 앞은 +x. 색의 넷째 값은 움직이는 부위 번호
def person():
    g = Part(); W, D_, S_, H_ = (1, 1, 1), (.055, .06, .08), (.46, .30, .21), (.05, .04, .035)
    for sd, k in ((1, 1), (-1, 2)): g.tube([(0, sd*.09, .90), (.01, sd*.095, .48), (0, sd*.095, .08)], [.095, .070, .055], 7, (*D_, k)); g.ball((.045, sd*.095, .055), (.15, .06, .06), (.09, .06, .045, k), 7, 4)
    g.tube([(0, 0, .84), (0, 0, 1.05), (.01, 0, 1.36), (0, 0, 1.50)], [.155, .16, .19, .075], 9, W+(0,))
    for sd, k in ((1, 3), (-1, 4)): g.tube([(0, sd*.20, 1.41), (.02, sd*.255, 1.16), (.17, sd*.25, .98)], [.062, .052, .040], 6, W+(k,)); g.ball((.19, sd*.25, .965), .045, (*S_, k), 6, 4); g.tube([(.21, sd*.25, 1.06), (.26, sd*.25, .04)], .011, 4, (.55, .56, .58, k))
    g.box((-.21, 0, 1.22), (.20, .30, .46), 0, 0, (.10, .13, .20, 0)); g.box((-.21, 0, 1.47), (.18, .27, .06), 0, 0, (.45, .12, .05, 0)); g.ball((.015, 0, 1.63), (.095, .085, .115), (*S_, 0)); g.ball((-.005, 0, 1.665), (.108, .10, .10), W+(0,)); g.tube([(.05, 0, 1.675), (.17, 0, 1.655)], [.085, .045], 6, W+(0,)); return g.get()
def deer():
    g = Part(); B, W, D_ = (.30, .175, .085), (.62, .55, .45), (.10, .065, .04); g.tube([(-.44, 0, .66), (-.36, 0, .67), (-.15, 0, .65), (.12, 0, .64), (.34, 0, .67), (.44, 0, .70)], [.06, .145, .150, .155, .135, .06], 9, (*B, 0)); g.ball((-.44, 0, .66), (.045, .10, .115), (*W, 0)); g.ball((0, 0, .555), (.26, .09, .07), (*W, 0), 7, 4)
    g.tube([(.36, 0, .70), (.47, 0, .88), (.55, 0, 1.02)], [.095, .062, .052], 7, (*B, 5)); g.tube([(.51, 0, 1.03), (.62, 0, 1.045), (.76, 0, .99)], [.052, .062, .026], 7, (*B, 5)); g.ball((.765, 0, .985), .026, (*D_, 5), 6, 4)
    for sd in (1, -1):
        g.add([(.52, sd*.035, 1.07), (.56, sd*.06, 1.06), (.50, sd*.13, 1.19)], [[0, 1, 2], [0, 2, 1]], (*B, 5)); g.tube([(.55, sd*.03, 1.08), (.53, sd*.055, 1.20), (.56, sd*.07, 1.28)], [.010, .008, .003], 4, (*D_, 5)); g.tube([(.535, sd*.05, 1.17), (.60, sd*.06, 1.23)], [.007, .002], 4, (*D_, 5)); g.ball((.615, sd*.053, 1.06), .013, (.01, .01, .01, 5), 5, 4)
        for x_, k in ((.32, 1 if sd > 0 else 2), (-.33, 3 if sd > 0 else 4)): g.tube([(x_, sd*.075, .64), (x_-.02+(.0 if x_ > 0 else -.03), sd*.08, .36), (x_, sd*.08, .03)], [.062 if x_ > 0 else .08, .024, .017], 6, (*B, k)); g.tube([(x_, sd*.08, .05), (x_+.02, sd*.08, 0)], [.02, .024], 5, (*D_, k))
    return g.get()
def crow():
    g = Part(); K = (.012, .013, .018); g.tube([(-.22, 0, .02), (-.10, 0, .01), (.04, 0, 0), (.15, 0, .02), (.22, 0, .05)], [.02, .055, .070, .055, .035], 7, (*K, 0)); g.ball((.235, 0, .06), (.052, .040, .042), (*K, 0), 7, 5); g.tube([(.27, 0, .055), (.36, 0, .035)], [.020, .004], 5, (*K, 0)); g.add([(-.18, .03, .02), (-.18, -.03, .02), (-.42, -.09, .015), (-.44, 0, .02), (-.42, .09, .015)], [[0, 1, 2], [0, 2, 3], [0, 3, 4]], (*K, 0))
    for sd, k in ((1, 1), (-1, 2)): g.add([(.12, sd*.04, .03), (.15, sd*.28, .04), (.05, sd*.50, .03), (-.03, sd*.46, .03), (-.05, sd*.36, .03), (-.10, sd*.30, .03), (-.11, sd*.18, .03), (-.10, sd*.04, .03)], [[0, 1, 7], [1, 6, 7], [1, 5, 6], [1, 4, 5], [1, 3, 4], [1, 2, 3]], (*K, k))
    return g.get()
LIFE = dict(man=person(), deer=deer(), crow=crow()); PEOPLE = Part(); r = np.random.RandomState(41)
def standin(k, x, y, z, a, s=1., tint=None): v, f, c = LIFE[k]; c = c[:, :3].copy(); c[(c > .99).all(1)] = tint if tint is not None else 1; v = v*s; PEOPLE.v.append(np.c_[v[:, 0]*cos(a)-v[:, 1]*sin(a)+x, v[:, 0]*sin(a)+v[:, 1]*cos(a)+y, v[:, 2]+z]); PEOPLE.f.append(f+PEOPLE.n); PEOPLE.c.append(np.c_[c, np.zeros(len(c))]); PEOPLE.n += len(v)
WEAR = np.array([(.35, .04, .03), (.03, .08, .22), (.05, .16, .12), (.45, .30, .06), (.10, .10, .11), (.42, .42, .40), (.06, .17, .26), (.28, .09, .14), (.50, .16, .04)])
CROWD = []            # 데크 위의 사람: 단마다 서 있는 자리
while len(CROWD) < 22:
    k = len(CROWD) % 3; a, b = -4.6+k*3.2+r.uniform(-1.1, 1.0), r.uniform(-7+k, 7-k); q = at(a, b, .335-k*.36)
    if a > -1.6 and abs(b-1.2) < 2.4+.3*max(a, 0) or any(np.hypot(q[0]-c[0], q[1]-c[1]) < .85 for c in CROWD): continue      # 서로 겹치지 않고, 가운데는 호수가 보이게 비운다
    CROWD.append([*q, A0+r.uniform(-.9, .9)])
MEADOW = []           # 노루가 풀을 뜯는 자리
while len(MEADOW) < 9:
    c = [(-150, -60), (-175, -20), (AZ[0]+75, AZ[1]+60)][len(MEADOW)//3]; x, y = c[0]+r.uniform(-22, 22), c[1]+r.uniform(-22, 22)
    if land(np.array([x]), np.array([y]))[1]['path'][0] > 6: MEADOW.append([x, y, drop(x, y)[0], r.rand()*6.28])
for x, y, z, a in CROWD: standin('man', x, y, z, a, r.uniform(.94, 1.04), WEAR[r.randint(9)])
for n in ('east', 'north', 'yeong', 'south'): w = T.WAY[n]; [standin('man', w[k, 0], w[k, 1], w[k, 2]+.03, atan2(w[k+1, 1]-w[k, 1], w[k+1, 0]-w[k, 0]), 1., WEAR[r.randint(9)]) for k in range(20, len(w)-2, 31)]
for x, y, z, a in MEADOW: standin('deer', x, y, z, a)
for i in range(7): standin('crow', T.DECK[0]-20+r.uniform(-30, 20), T.DECK[1]+r.uniform(-30, 40), T.DECK[2]+r.uniform(5, 16), r.rand()*6.28, 1.15)
PEOPLE.done('Life', 'Life', True); log('life')

# ── 8. 호수, 섬, 바다
g = np.arange(-140, 121, 2.); X, Y = np.meshgrid(g, g); Zb = land(X, Y)[0]; wet = (Zb < 1839.15) & (T.lake_d(X, Y) > -7); F = quad(len(g), len(g)); V, F = compact(np.c_[X.ravel(), Y.ravel(), np.full(X.size, 1839.)], F[wet.ravel()[F].any(1)]); mesh('Lake', V, F, 'Lake'); LAKE_AREA = {k: float(((T.lake_d(X, Y) > -45) & (Zb < v)).sum()*4) for k, v in T.LEVEL.items()}; log('lake', LAKE_AREA)
from PIL import Image, ImageDraw
def rings():
    L = [l for l in T.lines('coast') if len(l) > 1]; out = []
    while L:
        p = L.pop(0); go = True
        while go:
            go = False
            for i, q in enumerate(L):
                if np.hypot(*(p[-1]-q[0])) < 2: p = np.vstack([p, q[1:]]); L.pop(i); go = True; break
                if np.hypot(*(q[-1]-p[0])) < 2: p = np.vstack([q, p[1:]]); L.pop(i); go = True; break
        out.append(p)
    return out
IX, IY, IH, IW, IHH = -37000., -20000., 40., 2048, 1152
def paint_mask(polys, w, h, st): im = Image.new('L', (w, h), 0); d = ImageDraw.Draw(im); [d.polygon([((a-IX)/st-.5, (b-IY)/st-.5) for a, b in p], fill=1) for p in polys if len(p) > 2]; return np.array(im) > 0
MASK = paint_mask(rings(), IW, IHH, IH); SDF = np.where(MASK, T.jfa(~MASK, IH), -T.jfa(MASK, IH)); FZ = T.D['far']/2.; fz = lambda x, y: T.bil(FZ, IX, IY, 100., x, y); TOWN = paint_mask(T.lines('town'), 1024, 576, 80.).astype(float)
im = Image.new('L', (1024, 576), 0); d_ = ImageDraw.Draw(im); [d_.line([((a-IX)/80-.5, (b-IY)/80-.5) for a, b in p], fill=1, width=2) for p in T.lines('roads') if len(p) > 1]; RD = np.array(im).astype(float)
for _ in range(9): RD = (RD+np.roll(RD, 1, 0)+np.roll(RD, -1, 0)+np.roll(RD, 1, 1)+np.roll(RD, -1, 1))/5
TOWN = np.maximum(TOWN, ss(.42, .85, RD)*.9)          # 주거지 표시가 없는 시내는 큰길이 촘촘한 곳으로 짐작한다
for _ in range(2): TOWN = (TOWN+np.roll(TOWN, 1, 0)+np.roll(TOWN, -1, 0)+np.roll(TOWN, 1, 1)+np.roll(TOWN, -1, 1))/5
gx, gy = np.arange(IX, IX+80001, 100.), np.arange(IY, IY+46001, 100.); X, Y = np.meshgrid(gx, gy); sd = T.bil(SDF, IX+IH/2, IY+IH/2, IH, X, Y); Z = np.where(sd > -160, np.maximum(FZ, .5+np.clip(sd, 0, 90)*.05), -30); Z = np.where(sd <= 0, np.minimum(Z, 1.), Z); m = np.maximum(np.abs(X), np.abs(Y)); Z = np.where(m < 2660, Z-14, Z); F = quad(len(gx), len(gy)) if 0 else quad(len(gy), len(gx)); F = F[(sd.ravel()[F] > -95).any(1) & ~(m.ravel()[F] < 2520).all(1)]; FV, FF = simplify(*compact(np.c_[X.ravel(), Y.ravel(), Z.ravel()], F), 140000); FN = normals(FV, FF); q = fbm(FV[:, 0]/900, FV[:, 1]/900); lo = ss(420, 120, FV[:, 2]); mesh('Island', FV, FF, 'Around', mix(mix(np.array([[.045, .075, .025]]), np.array([[.11, .14, .05]]), ss(.45, .6, q)), np.array([[.16, .17, .09]]), lo*ss(.35, .6, fbm(FV[:, 0]/260, FV[:, 1]/260))), to=AROUND); log('island', len(FF), 'town', TOWN.mean())
LAMP = []; r = np.random.RandomState(6)      # 큰길과 주거지의 불빛. 자리는 지도의 길과 주거지, 하나하나의 점은 추정
for p in T.lines('roads'):
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    for t in np.arange(r.uniform(0, 260), L[-1], 260): LAMP.append((np.interp(t, L, p[:, 0]), np.interp(t, L, p[:, 1])))
x, y = r.uniform(IX, IX+80000, 400000), r.uniform(IY, IY+45000, 400000); k = T.bil(TOWN, IX+40, IY+40, 80., x, y) > r.uniform(.3, 1, len(x)); LAMP = np.vstack([np.array(LAMP), np.c_[x, y][k][:7000]]); LAMP = np.c_[LAMP, fz(LAMP[:, 0], LAMP[:, 1])+8]; LAMP = LAMP[(T.bil(SDF, IX+20, IY+20, IH, LAMP[:, 0], LAMP[:, 1]) > 0) & (np.hypot(LAMP[:, 0], LAMP[:, 1]) > 3500)]; log('lamps', len(LAMP))

# ── 9. 화면(web/)이 읽는 자료: 정수로 줄여 하나로 묶는다
def pack(path):
    blobs, head, off = [], {}, 0
    def put(n, a):
        nonlocal off; a = np.ascontiguousarray(a); b = a.tobytes(); b += b'\0'*(-len(b) % 4); head[n] = [a.dtype.str[1:], off, a.size]; blobs.append(b); off += len(b)
    q8 = lambda v: np.clip(np.round(np.asarray(v)*255), 0, 255).astype(np.uint8)
    def surf(n, V, F, N, o, sc):
        F = F.astype(np.int64); F = F[np.argsort(F.min(1), kind='stable')]; _, first = np.unique(F.ravel(), return_index=True); order = F.ravel()[np.sort(first)]; inv = np.empty(len(V), np.int64); inv[order] = np.arange(len(order)); F = inv[F]; V, N = V[order], N[order]; q = np.clip(np.round((V-o)/sc).astype(np.int64), 0, 65535); d = np.diff(q, axis=0, prepend=q[:1]*0); head[n] = dict(o=list(o), s=list(sc), nv=len(V))
        for k in range(3): put(f'{n}.p{k}', (d[:, k] & 65535).astype(np.uint16))
        put(n+'.i', (np.diff(F.ravel(), prepend=0)).astype(np.int32)); put(n+'.n', np.round(N*127).astype(np.int8)); return order
    m = lambda S, *k: np.stack([q8(S[a]) for a in k], 1); masks = lambda n, S, od: (put(n+'.m', m(S, 'rock', 'shrub', 'bare', 'path')[od]), put(n+'.e', m(S, 'ao', 'tra', 'red', 'scree')[od]), put(n+'.b', np.stack([np.round(S['s']*15), q8(S['wood'])], 1).astype(np.int16)[od]))
    S = {k: np.concatenate([LS[k], RS_[k]]) for k in LS}; od = surf('land', np.vstack([LV, RP]), np.vstack([LF, RF+len(LV)]), np.vstack([LN, RNm]), (-610., -570., 1630.), (1080/65535, 920/65535, 340/65535)); masks('land', S, od); od = surf('slope', MV, MF, MN_, (-2710., -2710., 950.), (5420/65535, 5420/65535, 1020/65535)); masks('slope', MS_, od)
    surf('far', FV, FF, FN, (-37500., -20500., -40.), (81000/65535, 47000/65535, 2100/65535))
    def solidmesh(n, v, f): v = np.round(v*100).astype(np.int64); put(n+'.d', np.diff(v, axis=0, prepend=v[:1]*0).astype(np.int32).T); put(n+'.i', np.diff(f.ravel().astype(np.int64), prepend=0).astype(np.int32)); head[n] = len(v)
    for n, o in (('wood', 'Boardwalk'), ('rope', 'Ropes'), ('sign', 'Signposts'), ('hut', 'GuardHut'), ('shelter', 'Shelters')): solidmesh(n, *read(bpy.data.objects[o]))
    def small(n, v, f, c=None): put(n+'.p', np.asarray(v, np.float32)); put(n+'.i', np.asarray(f).astype(np.uint16)); c is not None and put(n+'.c', np.c_[q8(np.sqrt(np.clip(c[:, :3], 0, 1))), c[:, 3].astype(np.uint8)])
    for nm, src in (('fir', FIR), ('firL', FIRL), ('snag', SNAG)): [small(f'{nm}{k}', *a) for k, a in enumerate(src)]
    for k in range(3): small(f'firN{k}', *firnear(k))
    for k in range(2): small(f'bushN{k}', *puff(k, 2700, .0155, 1))
    for nm, src in (('bush', [puff(s, 520, .042, 1) for s in range(2)]), ('bushL', PUFFL), ('bushF', [puff(s, 15, .23, 1) for s in range(2)]), ('lump', LUMP), ('lumpL', LUMPL)): [small(f'{nm}{k}', *a) for k, a in enumerate(src)]
    for n, a in LIFE.items(): small(n, *a)
    small('stone', *STONE); small('ink', *INKP)
    for n, a in dict(trees=TR, snags=SN, shrubs=SH, boulders=BO, grass=GR, lamps=LAMP, crowd=np.array(CROWD), meadow=np.array(MEADOW)).items(): put(n, a.astype(np.float32))
    for n, w in T.WAY.items(): put('way.'+n, w.astype(np.float32))
    put('sdf', np.clip(np.round(128+SDF/12), 0, 255).astype(np.uint8)); put('town', q8(TOWN)); x, y = np.meshgrid(np.arange(-130, 110, 1.)+.5, np.arange(-130, 150, 1.)+.5); put('bed', np.clip(np.round((land(x, y)[0]-1835)*20), 0, 255).astype(np.uint8))
    x, y = np.meshgrid(np.arange(-600, 441, 4.), np.arange(-600, 361, 4.)); ROCKS = BVHTree.FromPolygons([tuple(v) for v in RP], [tuple(map(int, f)) for f in RF]); up = lambda a, b: (lambda h: max(drop(a, b)[0], h[0].z if h[0] is not None else 0))(ROCKS.ray_cast(Vector((float(a), float(b), 2100)), down)); put('hA', np.round((np.array([up(a, b) for a, b in zip(x.ravel(), y.ravel())])-1400)*50).astype(np.int16)); x, y = np.meshgrid(np.arange(-2700, 2701, 15.), np.arange(-2700, 2701, 15.)); x2, y2 = np.meshgrid(np.arange(IX, IX+80001, 500.), np.arange(IY, IY+45001, 500.)); put('hC', np.round(fz(x2, y2)).astype(np.int16)); put('hB', np.round((land(x, y)[0]-1400)*30).astype(np.int16))
    head.update(deck=[*T.DECK, A0], stoneAt=[float(v) for v in STONE_AT], hutAt=HUT_AT, signs=SIGNS, f0=F0.tolist(), az=AZ.tolist(), lk=LK.tolist(), level=T.LEVEL, area=LAKE_AREA, rim=np.round(np.c_[T.C0[0]+T.RIM_R*np.cos(T.TH), T.C0[1]+T.RIM_R*np.sin(T.TH), T.RIM_Z][::40], 1).tolist())
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' '*(-len(h) % 4); raw = np.uint32(len(h)).tobytes()+h+b''.join(blobs); open(path, 'wb').write(gzip.compress(raw, 9, mtime=0)); log('web data', len(raw)//1024, 'KB ->', os.path.getsize(path)//1024, 'KB'); sz = sorted(((v[2]*int(v[0][1:]), k) for k, v in head.items() if isinstance(v, list) and len(v) == 3 and isinstance(v[0], str)), reverse=True)[:12]; log(sz)
if not PV or os.environ.get('PACK'): os.makedirs(HERE+'/web/src', exist_ok=True); pack(HERE+'/web/src/scene.bin.gz')

# ── 10. 내보내기와 미리보기
def noisy(m, bump, scale=(1, 1, 1), dist=1.):       # 가까이서 보이는 거친 결: 색 얼룩과 요철
    nt = MAT[m].node_tree; b = nt.nodes['Principled BSDF']; tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .68; nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], n.inputs['Vector'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = dist; nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal']); l = [k for k in nt.links if k.to_socket == b.inputs['Base Color']]
    if l: src = l[0].from_socket; r = nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = .32; r.inputs[2].default_value = .68; r.inputs[3].default_value = .55; r.inputs[4].default_value = 1.45; nt.links.new(n.outputs[0], r.inputs[0]); mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'SCALE'; nt.links.new(src, mx.inputs[0]); nt.links.new(r.outputs[0], mx.inputs['Scale']); nt.links.new(mx.outputs[0], b.inputs['Base Color'])
def export():                                     # 내보내기용: 같은 모양을 면 수만 줄이고, 나무와 덤불은 단순한 꼴로 바꾼다
    L = []; tmp = coll('Export')
    def light(name, tris):
        o = bpy.data.objects[name]; c = o.copy(); c.data = o.data.copy(); tmp.objects.link(c); m = c.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris/len(o.data.polygons)); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(c.evaluated_get(bpy.context.evaluated_depsgraph_get())); q = bpy.data.objects.new(name+'_', me); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); tmp.objects.link(q); bpy.data.objects.remove(c); L.append(q)
    light('Crater', 75000); light('Pinnacles', 14000); light('Slopes', 26000); light('Life', 22000)
    def near(name, d):                            # 길고 가는 데크와 밧줄은 정상 둘레만 남긴다
        me = bpy.data.objects[name].data; n = len(me.vertices); v = np.empty(n*3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); f = np.array([p.vertices[:] for p in me.polygons if len(p.vertices) == 4]); t = [p.vertices[:] for p in me.polygons if len(p.vertices) == 3]; k = np.hypot(v[:, 0]-T.DECK[0], v[:, 1]-T.DECK[1]) < d
        fs = [q for q in list(f)+t if k[q[0]]]; u, inv = np.unique(np.concatenate([np.asarray(q) for q in fs]), return_inverse=True); cut = np.cumsum([0]+[len(q) for q in fs]); q = bpy.data.meshes.new(name+'_'); q.from_pydata(v[u].tolist(), [], [inv[a:b].tolist() for a, b in zip(cut[:-1], cut[1:])]); o = bpy.data.objects.new(name+'_', q); q.materials.append(me.materials[0]); tmp.objects.link(o); L.append(o)
    near('Boardwalk', 270); near('Ropes', 270)
    def few(name, src, A, m, tris):
        g = Part(); lo = [simplify(np.asarray(s[0]), np.asarray(s[1]), tris) for s in src]
        for x, y, zz, s, a, k, _ in A: p, q = lo[int(k)]; g.add(np.c_[(p[:, 0]*cos(a)-p[:, 1]*sin(a))*s+x, (p[:, 0]*sin(a)+p[:, 1]*cos(a))*s+y, p[:, 2]*s+zz], q)
        o = g.done(name+'_', m, to=tmp); o.data.polygons.foreach_set('use_smooth', np.ones(len(o.data.polygons), bool)); L.append(o)
    for n, c in (('FirX', (.030, .054, .022)), ('ShrubX', (.055, .085, .026)), ('BoulderX', (.105, .098, .092)), ('SnagX', (.30, .285, .26))): mat(n, c)
    few('Firs', FIRL, TR[::4], 'FirX', 16); few('Shrubs', [(p[80:], q[-46:]-80) if 0 else lump(20+i, 7, 14) for i, (p, q) in enumerate(PUFF)], SH[::4]*[1, 1, 1, .5, 1, 1, 1], 'ShrubX', 8); few('Boulders', LUMP, BO[::4], 'BoulderX', 14); few('Snags', SNAG, SN[::3], 'SnagX', 70)
    L += [bpy.data.objects[n] for n in ('SummitStone', 'Inscription', 'Signposts', 'GuardHut', 'Lake')]; bpy.ops.object.select_all(action='DESELECT')
    for o in L: o.select_set(True)
    tri = {o.name.strip('_'): sum(len(p.vertices)-2 for p in o.data.polygons) for o in L}
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT+'/baengnokdam.glb', use_selection=True, export_texcoords=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_draco_mesh_compression_enable=False)
    # 맥의 바로 보기는 꼭짓점 색을 읽지 않는다. 색의 두 주성분을 UV로 삼아 64x64 색상표에서 찾게 한다
    for o in L[:4]:
        me = o.data; ca = me.color_attributes.active_color; n = len(ca.data); c = np.empty(n*4, np.float32); ca.data.foreach_get('color', c); c = np.sqrt(c.reshape(-1, 4)[:, :3]); mu = c.mean(0); ax = np.linalg.svd((c-mu)[::7], full_matrices=False)[2][:2]; w = (c-mu)@ax.T; lo, hi = w.min(0), w.max(0); uv = .5/64+(w-lo)/np.maximum(hi-lo, 1e-6)*63/64
        if ca.domain == 'POINT': li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); uv = uv[li]
        me.uv_layers.new(name='st').data.foreach_set('uv', uv.astype(np.float32).ravel()); g = np.arange(64)/63; a, b = np.meshgrid(lo[0]+g*(hi[0]-lo[0]), lo[1]+g*(hi[1]-lo[1])); lin = np.clip(mu+a[..., None]*ax[0]+b[..., None]*ax[1], 0, 1)**2; srgb = np.where(lin < .0031308, lin*12.92, 1.055*lin**(1/2.4)-.055)
        nm = 'palette_'+o.name.strip('_').lower(); im = bpy.data.images.new(nm, 64, 64); im.pixels.foreach_set(np.dstack([srgb, np.ones((64, 64))]).astype(np.float32).ravel()); im.update(); im.pack(); M_ = mat(nm, (1, 1, 1)); nt = M_.node_tree; tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = im; um = nt.nodes.new('ShaderNodeUVMap'); um.uv_map = 'st'; nt.links.new(um.outputs[0], tx.inputs[0]); nt.links.new(tx.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); me.materials[0] = M_
    outward.fix(); bpy.ops.wm.usd_export(filepath=OUT+'/baengnokdam.usdz', selected_objects_only=True, export_uvmaps=True, export_textures_mode='NEW')
    for o in list(tmp.objects): bpy.data.objects.remove(o)
    bpy.data.collections.remove(tmp)
    for me in [m for m in bpy.data.meshes if not m.users]: bpy.data.meshes.remove(me)
    for m_ in [m for m in bpy.data.materials if m.name.startswith('palette_') or m.name in ('FirX', 'ShrubX', 'BoulderX', 'SnagX')]: MAT.pop(m_.name, None); bpy.data.materials.remove(m_)
    for im in [i for i in bpy.data.images if i.name.startswith('palette_')]: bpy.data.images.remove(im)
    log('export', {f: os.path.getsize(f'{OUT}/baengnokdam.{f}')//1024 for f in ('glb', 'usdz')}, 'triangles', sum(tri.values()), tri)
def slim(name, tris):                             # 작업 파일이 너무 커지지 않게 면 수를 줄여 둔다. 화면용 자료는 이미 따로 담았다
    o = bpy.data.objects[name]; old = o.data; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris/len(old.polygons)); o.modifiers.move(len(o.modifiers)-1, 0); keep = [q for q in o.modifiers if q != m and q.show_viewport]
    for q in keep: q.show_viewport = False
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); assert len(me.polygons), name; o.modifiers.remove(m); o.data = me; bpy.data.meshes.remove(old); me.name = name
    for q in keep: q.show_viewport = True
if not PV: export(); slim('Crater', 148000); slim('Slopes', 70000); slim('Island', 80000); slim('Pinnacles', 40000)
noisy('Land', .8, (.3, .3, .3), .9); noisy('Rock', .8, (.4, .4, .4), .6); noisy('Around', .5, (.05, .05, .05), 3)
mat('Sea', (.004, .030, .055), .12); a = np.arange(96)/96*2*pi; mesh('Sea', np.vstack([[[0, 0, 0]], np.c_[85000*np.cos(a), 85000*np.sin(a), np.zeros(96)]]), [[0, i+1, (i+1) % 96+1] for i in range(96)], 'Sea', to=AROUND); g = Part()
for x, y, z in LAMP: g.box((x, y, z), (26, 26, 9))
g.done('Lights', 'Lamp', to=AROUND)
W = bpy.data.worlds.new('Sky'); SC.world = W; W.use_nodes = True; nt = W.node_tree; bg = nt.nodes['Background']; tx = nt.nodes.new('ShaderNodeTexSky'); tx.sky_type = 'NISHITA'; tx.sun_disc = False; tx.altitude = 1900; nt.links.new(tx.outputs[0], bg.inputs[0]); bg.name = 'Sky'
L_ = bpy.data.lights.new('Sun', 'SUN'); L_.angle = radians(.53); so = bpy.data.objects.new('Sun', L_); AROUND.objects.link(so); cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 150000; cam.data.clip_start = 1
def mood(k):
    el, az, e, c, s = {'day': (46, 165, 4.2, (1, .95, .88), .16), 'night': (38, 130, .5, (.55, .68, 1), .0)}[k]; v = Vector((cos(radians(el))*sin(radians(az)), cos(radians(el))*cos(radians(az)), sin(radians(el)))); so.rotation_euler = v.to_track_quat('Z', 'Y').to_euler(); L_.energy = e; L_.color = c; tx.sun_elevation = radians(el if k != 'night' else -5.5); tx.sun_rotation = radians(az if k != 'night' else 285); tx.dust_density = 1.; bg.inputs[1].default_value = s if s else 9.; MAT['Lamp'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 30 if k == 'night' else 0
R_ = SC.render; R_.engine = 'CYCLES'; SC.cycles.samples = 12; SC.cycles.use_denoising = True; SC.cycles.max_bounces = 4; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'
try: cp = bpy.context.preferences.addons['cycles'].preferences; cp.compute_device_type = 'METAL'; cp.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in cp.devices]; SC.cycles.device = 'GPU'
except Exception: pass
def shot(n, m, p, t, lens, ex=0., w=1000, h=570):          # 모델을 살펴보는 그림. README의 미리보기는 상호작용 화면에서 찍는다
    if n not in PV: return
    mood(m); SC.view_settings.exposure = ex; cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; R_.resolution_x, R_.resolution_y = w, h; R_.image_settings.file_format = 'JPEG'; R_.image_settings.quality = 80; R_.filepath = f'{OUT}/look_{n}.jpg'; bpy.ops.render.render(write_still=True); log(n)
shot('day', 'day', (560, -900, 2330), (-90, -90, 1830), 34); shot('crater', 'day', (T.DECK[0]+4, T.DECK[1]-3, T.DECK[2]+3), (-150, 20, 1842), 22); shot('wall', 'day', (AZ[0], AZ[1], float(Hz(*AZ)[0])+3), (-240, -130, 1862), 30); shot('stone', 'day', tuple(at(-2.4, 7.2, 1.5)), tuple(at(SX, SY, .3)), 30); shot('forest', 'day', (F0[0], F0[1], float(Hz(*F0)[0])+3), (F0[0]-60, F0[1]+18, float(Hz(*F0)[0])+6), 24); shot('high', 'day', (3500, -9000, 7000), (0, 2000, 900), 28); shot('night', 'night', (560, -900, 2330), (-90, -90, 1830), 34, 1.2)
SC.render.filepath = '//'          # 내 컴퓨터의 경로를 파일에 남기지 않는다
for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'
if not PV: mood('day'); SC.view_settings.exposure = 0; bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/baengnokdam.blend', compress=True); log('saved')
