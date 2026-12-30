"""경주 첨성대 모델. 단위 m, x 동쪽, y 북쪽, 땅이 z=0, 꼭대기가 약 z=9.17.
  python cheomseongdae.py [출력 폴더]   -> cheomseongdae.blend / .glb / .usdz, 미리보기 그림, web/src/props.glb(나무, 울타리, 한옥)
환경 변수 PREVIEW=이름[,이름] 이면 그 그림만 작게 뽑고 내보내기를 건너뛴다. (day, night, window, top)
단마다의 돌 개수는 공개 실측표, 단 높이와 남쪽 270도의 세로 이음 위치는 사진을 원통에 펴서 잰 값이다. 근거는 README 참고."""
import bpy, sys, os, time, json, tempfile, numpy as np
from math import pi, cos, sin, radians, asin, hypot
from mathutils import Vector, Matrix
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else HERE); PV = [s for s in os.environ.get('PREVIEW', '').split(',') if s]
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; rg = np.random.default_rng(31)
def col(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
STONE, AROUND, PROPS = col('Cheomseongdae'), col('Surroundings'), col('Props')

# ── 치수 ─────────────────────────────────────────────
# 단마다의 돌 개수 (홍사준 1962년 실측, 김광태 2013 표 1). 합계 365
COUNT = [16, 15, 15, 16, 16, 15, 18, 15, 15, 14, 14, 13, 11, 10, 11, 11, 11, 11, 9, 10, 13, 12, 14, 14, 14, 17, 15]; assert sum(COUNT) == 365
# 단 높이[cm]: 사진 세 장에서 잰 비율을 전체 8.075m에 맞춤. 25단만 공개 수치 23.5
H = np.array([30.3, 31.7, 31.4, 30.8, 30.2, 30.8, 29.7, 30.7, 30.3, 31.0, 30.6, 31.2, 31.5, 30.9, 31.4, 30.3, 30.5, 31.1, 32.2, 33.0, 32.2, 28.5, 26.1, 26.0, 23.5, 25.7, 25.7])/100; H *= 8.075/H.sum()
# 단 지름[m]: 1단 5.17, 13~15단 3.88/3.75/3.64, 27단 2.89는 공개 수치, 나머지는 사진 윤곽
DIA = [5.17, 5.15, 5.11, 5.06, 4.98, 4.87, 4.75, 4.60, 4.44, 4.30, 4.16, 4.02, 3.88, 3.75, 3.64, 3.50, 3.36, 3.22, 3.09, 3.01, 2.97, 2.95, 2.95, 2.95, 2.94, 2.92, 2.89]
GROUND, BASE = .04, .395                      # 지대석이 땅 위로 드러난 높이, 기단석 높이
Z = np.r_[0, np.cumsum(H)]+GROUND+BASE; TOPZ = Z[-1]
# 세로 이음의 각도[도]. 창 앞에서 볼 때 가운데가 0, 왼쪽(서)이 +. 북쪽의 빈 구간은 개수에 맞춰 채운다.
J = [[112, 91.5, 67, 44, 17, -5, -29, -54, -73, -95], [109, 87.5, 60, 33, 6.5, -19, -40.5, -66, -88], [113, 92, 65, 42.5, 12.8, -2.4, -23, -48.5, -74, -101], [98, 78.5, 58, 37, 18, -6.5, -34, -58.5, -83.5], [104, 85.5, 62.5, 32.5, 11, -12.5, -43.5, -66, -90],
     [103, 79.5, 57, 28.5, 4, -25.6, -46.5, -71, -97], [108, 89, 71.5, 47.5, 24, 2, -21, -38, -62.6, -85], [107.5, 75, 52.5, 20.5, -3, -31, -51.4, -78.5], [95.5, 72.5, 45, 16.5, -13.6, -35.5, -59.5, -82.6], [109.5, 81.5, 52.5, 26.8, 2, -25.4, -50.6, -77.5, -93.5],
     [74.5, 46.7, 21.4, -3.4, -34, -58.5, -86], [97, 64.5, 37, 12, -14, -47.4, -76.7], [84, 50.5, -58, -85], [91, 55.5, -67.6], [72, 50, -58, -80.7], [82.5, 55, 17.9, -27.5, -52.7, -88.5], [99, 66, 36, -5.6, -41, -74], [88, 51.8, 13, -23.7, -57.5, -88],
     [4.5, -31.4], [102, 57, 29, -1.8, -39.5, -74], [107, 76, 44.3, 23, -12, -50, -76.6], [101.5, 68.6, 41, 13.5, -4.7, -31.5, -61, -89.5], [89.5, 59, 32, 3.3, -21.9, -41.5, -56, -81], [111.8, 83, 62.4, 38.5, 14.5, -13.4, -46.5, -66],
     [94, 74.6, 22.7, -.3, -59.8, -87.5], [106.5, 83.6, 29, 7.1, -18.6, -78], [101, 80.5, 50.5, 23, -.4, -26, -45, -73]]
WIN = -4.                                       # 창 가운데. 정남에서 동쪽으로 16도를 본다
# 정자석 뭉치가 지나가는 틈: 단 -> [(시작, 끝)]
GAP = {12: [(18, -26)], 13: [(18, -26)], 14: [(18, -26)], 18: [(60.5, 50), (-63.5, -73.5), (118, 106.6), (-117, -127.5)], 24: [(50.8, 38), (-30.6, -40), (151, 139), (-130, -142)], 25: [(63, 54), (-45, -56), (126, 116), (-118, -128)]}
CHIP = {(4, 11): (1, 0, .17), (6, -21): (1, 0, .10), (2, 65): (1, 0, .10), (4, 62.5): (1, 0, .10), (11, 12): (1, 0, .07), (22, -81): (.6, 1, .30), (23, -66): (1, 0, .14), (8, -13.6): (1, 0, .06), (21, -89.5): (0, 1, .16)}   # (단, 오른쪽 이음) -> 깨진 모서리(u, v, 크기)
ang = lambda ph: radians(-74-(ph-WIN))         # 사진 각도 -> 평면 각도
def joints(i):
    """단 i의 돌마다 (왼쪽 이음, 오른쪽 이음). 개수가 COUNT와 맞게 북쪽을 채운다."""
    ks = sorted(set(J[i]) | {e for g in GAP.get(i, []) for e in g}, reverse=True); gaps = {(a+720) % 360 for a, _ in GAP.get(i, [])}; arcs = []
    for a, b in zip(ks, ks[1:]+[ks[0]-360]):
        if (a+720) % 360 not in gaps: arcs.append([a, b, 1])
    while len(arcs) and sum(c[2] for c in arcs) < COUNT[i]-3*(i == 25): max((c for c in arcs if abs(((c[0]+c[1])/2+180) % 360-180) > 88), key=lambda c: (c[0]-c[1])/c[2])[2] += 1   # 사진에서 읽은 남쪽 돌은 나누지 않는다
    r, out = np.random.default_rng(100+i), []
    for a, b, n in arcs:
        e = np.linspace(a, b, n+1); e[1:-1] += r.uniform(-.17, .17, n-1)*(a-b)/n
        if n > 1 and i in LAST:    # 아래 단 이음과 엇갈리게 민다
            for k in range(1, n):
                d = [((e[k]-q+180) % 360)-180 for q in LAST[i]]; m = min(d, key=abs)
                if abs(m) < 5: e[k] += (5.5-abs(m))*(1 if m >= 0 else -1)
        out += list(zip(e, e[1:]))
    assert len(out) == COUNT[i]-3*(i == 25), (i, len(out)); LAST[i+1] = [a for a, _ in out]+[b for _, b in out]; return out
LAST = {}

# ── 노이즈, 색, 조각 모으기 ──────────────────────────────
_P = np.random.default_rng(5).random(1 << 16)
def noise(p):
    p = np.asarray(p, float)+512.3; i = np.floor(p).astype(np.int64); f = p-i; f = f*f*(3-2*f); r = 0
    for c in range(8):
        d = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); q = i+d; w = np.where(d, f, 1-f).prod(-1); r = r+w*_P[(q[..., 0]*7919+q[..., 1]*104729+q[..., 2]*1299709) & 65535]
    return r*2-1
def fbm(p, o=3): return sum(noise(np.asarray(p)*2.03**k+k*17.1)*.5**k for k in range(o))/1.75
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))
lin = lambda *c: np.array([(v/255/12.92 if v < 11 else ((v/255+.055)/1.055)**2.4) for v in c])
TAN, PALE, BROWN, RUST, GREY, MOSS, DARK, PINK = lin(192, 168, 132), lin(214, 196, 162), lin(162, 138, 108), lin(184, 138, 92), lin(172, 162, 134), lin(140, 134, 86), lin(74, 62, 50), lin(200, 166, 140)
def tint(p, n, seed, part, edge):
    """꼭짓점 색. 아래쪽은 갈색과 녹빛, 위쪽은 밝은 베이지, 정자석은 회록색, 북동과 남서 위쪽에는 검은 물때."""
    r = np.random.default_rng(seed); z = p[:, 2]; ph = -74-np.degrees(np.arctan2(p[:, 1], p[:, 0]))+WIN; ph = (ph+180) % 360-180; up = ss(4.6, 6.2, z)
    c = BROWN*(1-up)[:, None]+TAN*up[:, None]; k = r.random(4); c = c*(1-.55*k[0]*up)[:, None]+PALE*(.55*k[0]*up)[:, None]; w = .35*k[1]*(k[2] > .4); c = c*(1-w)+(RUST if k[2] < .75 else PINK)*w; c = c*(.86+.24*k[3])
    def mixin(c, t, w): w = np.clip(w, 0, 1)[:, None]; return c*(1-w)+t*w
    n1, n2, n3 = fbm(p*1.7+3), fbm(p*5+9), fbm(p*[2.2, 2.2, .8]+40)
    n4 = fbm(p*3.3+61); c = mixin(c, RUST, .50*ss(.05, .45, .6*n1+.7*n4)*(1-up*.7)); c = mixin(c, GREY, .55*ss(-.05, .4, -.6*n1+.6*n2)*(1-up*.5)); c = mixin(c, MOSS, .6*ss(.02, .4, n3)*ss(75, 25, abs(ph-52))*ss(1, 3.2, z)*ss(7.4, 5.8, z))
    if part == 'top': c = mixin(mixin(c, GREY, .72+0*z), MOSS, .5*ss(-.1, .4, n1))
    if part == 'base': c = mixin(mixin(c, GREY, .35+0*z), RUST, .7*ss(.08, .4, .6*n1+.6*n4)); c = mixin(c, DARK, .55*ss(.05, .4, fbm(p*[3, 3, .4]+70)))
    if part == 'body':
        st = ss(6.3, 7.4, z)*(ss(42, 14, abs(ph-60))+ss(45, 12, abs(ph+75))*.9); c = mixin(c, DARK, .8*st*ss(-.35, .35, fbm(p*[2.4, 2.4, 1.0]+20))); c = mixin(c, DARK, .4*ss(8.55, 8.1, z)*ss(7.7, 8.2, z)*ss(-.1, .3, n3)); c = mixin(c, DARK, .5*ss(.95, .5, z)*ss(.0, .35, fbm(p*[3, 3, .5]+70)))
    if part == 'in': c = mixin(c, GREY*.6, .7+0*z)
    return np.clip(c*(1+.10*n2)[:, None]*(1-.42*np.clip(edge, 0, 1))[:, None], .004, 1)
class Part:
    def __init__(s, n, m, c=STONE): s.n, s.m, s.c, s.k, s.V, s.F, s.U, s.C = n, m, c, 0, [], [], [], []
    def add(s, v, f, uv=None, c=None):
        v = np.asarray(v, float); n = len(v); f = np.asarray(f, int); f = np.c_[f, f[:, -1]] if f.shape[1] == 3 else f
        s.V.append(v); s.F.append(f+s.k); s.U.append(np.zeros((n, 2)) if uv is None else uv); s.C.append(np.ones((n, 3)) if c is None else np.broadcast_to(c, (n, 3))); s.k += n
    def done(s, smooth=True, fix=None):
        V, F, U, C = map(np.concatenate, (s.V, s.F, s.U, s.C)); V = fix(V) if fix else V; T = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
        me = bpy.data.meshes.new(s.n); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(T.size); me.loops.foreach_set('vertex_index', T.ravel()); me.polygons.add(len(T)); me.polygons.foreach_set('loop_start', np.arange(len(T))*3); me.polygons.foreach_set('use_smooth', np.full(len(T), smooth))
        me.uv_layers.new(name='UV').data.foreach_set('uv', U[T.ravel()].ravel()); a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[C, np.ones(len(C))].ravel()); me.color_attributes.active_color = a; me.update(); me.validate()
        me.materials.append(MAT[s.m]); o = bpy.data.objects.new(s.n, me); s.c.objects.link(o); return o
TILE = 1.4                                       # 화강암 무늬 한 장의 크기[m]
def ticks(L, r, step):                         # 모서리에 촘촘하고 가운데는 성긴 눈금
    r = min(r, L*.3); m = max(2, int(np.ceil((L-2*r)/step))+1); return np.r_[0, r*.42, np.linspace(r, L-r, m), L-r*.42, L]
def roundoff(q, r):                            # 모서리 둥글리기: (안쪽 이동 2, 깊이)
    q = np.maximum(0, r-q); l = np.hypot(*q.T); k = np.where(l > r, r/np.maximum(l, 1e-9), 1); s = np.minimum(l, r); return q*(1-k)[:, None], r-np.sqrt(np.maximum(r*r-s*s, 0))

def stone(P, i, a0, a1, seed, chip=None, deep=.62):
    """부채꼴 돌 하나. 앞면은 원통을 따르고 모서리는 닳아 둥글며, 안쪽 끝은 다듬지 않은 자연석 모양이다."""
    r = np.random.default_rng(seed); R = DIA[i]/2+r.normal()*.007; z0, z1 = Z[i], Z[i+1]; W = radians(a0-a1)*R; h = z1-z0; fine = i >= 18
    rr = r.uniform(.020, .034) if fine else r.uniform(.024, .044); amp = .007 if fine else .013; tu, tv = ticks(W, rr, .085), ticks(h, rr, .075); nu, nv = len(tu), len(tv)
    U, Vv = np.meshgrid(tu, tv); u, v = U.ravel(), Vv.ravel(); mu, mv = np.sign(W/2-u), np.sign(h/2-v)
    sh, dep = roundoff(np.c_[np.minimum(u, W-u), np.minimum(v, h-v)], rr); u = u+sh[:, 0]*mu; v = v+sh[:, 1]*mv; g = .0045
    u = np.clip(u, g, W-g); v = np.clip(v, .003, h-.003); t = v/h-.5
    slant = lambda a: _P[int(abs(a*131+i*977)) % 65536]*.9-.45        # 이웃한 돌과 함께 쓰는 이음의 기울기[도]
    ph = a0-np.degrees(u/R); ph = ph+(slant(a0)*(1-u/W)+slant(a1)*(u/W))*2.4*t
    bed = lambda ph, k: .010*noise(np.c_[np.cos(np.radians(ph))*5, np.sin(np.radians(ph))*5, np.full(len(ph), k*3.7)]) if 0 < k < 27 and k not in (12, 15) else 0*ph
    z = z0+v+bed(ph, i)*(1-v/h)+bed(ph, i+1)*(v/h); A = np.radians(-74-(ph-WIN)); D = np.c_[np.cos(A), np.sin(A)]; q = np.c_[D*R, z]
    d = dep+amp*(fbm(q*3.4+seed*1.7)+.5*fbm(q*13))-.010*(1-(2*u/W-1)**4)*(1-(2*v/h-1)**4)+r.normal()*.05*(u/W-.5)*.3
    if chip: cu, cv, cs = chip; l = np.hypot(u-cu*W, (v-cv*h)*(1.25 if cs < .25 else 2.2)); d = d+cs*1.25*ss(cs, cs*.25, l+.03*noise(q*9))
    v0 = np.c_[D*(R-d)[:, None], z]; idx = np.arange(nu*nv).reshape(nv, nu); f = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
    per = np.r_[idx[0, :], idx[1:, -1], idx[-1, -2::-1], idx[-2:0, 0]]; n = len(per); e = np.minimum(np.minimum(u, W-u), np.minimum(v, h-v)); edge = np.clip(1-e/.03, 0, 1)**2*.8
    inside = i >= 11; DD = deep+r.uniform(-.10, .10) if inside else .30; ds = [.07, .20, DD*.52, DD*.84, DD] if inside else [.07, .30]; V, Fs, E = [v0], [f], [edge]; k = nu*nv; prev = per; pu, pz, pa = u[per], z[per], ph[per]; zc = (z0+z1)/2; pc = (a0+a1)/2
    for m, dd in enumerate(ds):
        s = [1, .97, .80, .56, .24][m] if inside else 1; sz = [1, .98, .92, .68, .28][m] if inside else 1; rad = R-np.maximum(dd, d[per]+.01); na, nz = (pa-pc)/((a0-a1)/2), (pz-zc)/(h/2); el = 1-[0, .15, .9, 1, 1][m]*(1-np.maximum(abs(na), abs(nz))/np.maximum(np.hypot(na, nz), 1e-6)) if inside else 1; a = np.radians(-74-(pc+(pa-pc)*s*el-WIN)); zz = zc+(pz-zc)*sz*el
        p = np.c_[np.cos(a)*rad, np.sin(a)*rad, zz]; p = p+(m > 1)*.075*np.c_[noise(p*4+seed), noise(p*4+seed+9), .4*noise(p*4+seed+5)]; V.append(p); cur = np.arange(n)+k; k += n
        Fs.append(np.c_[prev, cur, np.roll(cur, -1), np.roll(prev, -1)]); E.append(np.full(n, .9 if m < 2 else .25)); prev = cur
    if inside: V.append(V[-1].mean(0)[None]-0*V[-1][:1]); Fs.append(np.c_[prev, np.full(n, k), np.full(n, k), np.roll(prev, -1)]); E.append([.2])
    V = np.vstack(V); E = np.concatenate(E); face = len(v0); C = tint(V, None, seed, 'body', E)
    if inside: C[face:] = C[face:]*.45+GREY*.42
    uv = np.c_[np.radians(np.r_[ph, *[pa]*len(ds), [pc]*inside])*R, V[:, 2]]/TILE+r.random(2); depth = np.r_[0*u, np.repeat(ds, n), [DD]*inside]; uv[:, 0] += depth/TILE*.8; uv[:, 1] += depth/TILE*.6; P.add(V, np.vstack(Fs), uv, C)
def rbox(P, size, M, rr, seed, part, step=.10, amp=.008, taper=None, edge=.8):
    """모서리가 닳은 직육면체 돌. M: 놓을 자리."""
    S = np.array(size, float); T = [ticks(L, rr, step)-L/2 for L in S]; r = np.random.default_rng(seed); uo = r.random(2)
    for ax in range(3):
        a, b = (ax+1) % 3, (ax+2) % 3; A, B = np.meshgrid(T[a], T[b]); n, m = A.shape
        for sg in (-1, 1):
            p = np.zeros((A.size, 3)); p[:, a], p[:, b], p[:, ax] = A.ravel(), B.ravel(), sg*S[ax]/2; e = np.minimum(S[a]/2-abs(p[:, a]), S[b]/2-abs(p[:, b])); core = np.clip(p, -S/2+rr, S/2-rr); N = p-core; N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
            p = core+N*rr
            if taper is not None: p = taper(p)
            w = p@np.array(M.to_3x3()).T+np.array(M.translation); Nw = N@np.array(M.to_3x3()).T; w = w+Nw*(amp*(fbm(w*3.4+seed)+.5*fbm(w*13)))[:, None]; i = np.arange(A.size).reshape(n, m); f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
            P.add(w, f if sg > 0 else f[:, ::-1], np.c_[p[:, a], p[:, b]]/TILE+uo+ax*.37, tint(w, Nw, seed, part, edge*np.clip(1-e/.025, 0, 1)**2*.6))

# ── 재질: 화강암 알갱이 무늬(색, 요철)를 노이즈로 만들어 이음매 없이 붙인다
def granite(S=1024):
    r = np.random.default_rng(3); fx = np.hypot(*np.meshgrid(np.fft.fftfreq(S)*S, np.fft.fftfreq(S)*S)); f = lambda lo, hi, e=0: (lambda x: (x-x.mean())/x.std())(np.fft.ifft2(np.fft.fft2(r.normal(size=(S, S)))*np.exp(-(fx/hi)**2)*(1-np.exp(-(fx/lo)**2))/np.maximum(fx, 1)**e).real)
    big, mid, grain, pit, spot, rust = f(2, 14, .6), f(10, 60, .5), f(110, 300), f(70, 190), f(24, 70, .3), f(6, 40, .5); h = 1.2*mid+.60*grain-1.5*ss(1.2, 2.6, pit)+.3*ss(1.1, 1.8, spot)
    v = (1+.045*big+.075*mid+.10*grain-.40*ss(1.2, 2.4, pit)+.18*ss(1.6, 2.6, f(120, 260)))[..., None]*np.ones(3); w = (.55*ss(1.05, 1.5, spot+.4*big))[..., None]; v = v*(1-w)+np.array([1.12, 1.16, 1.10])*w; w = (.42*ss(.9, 1.9, rust+.25*grain))[..., None]; v = v*(1-w+w*np.array([1.05, .80, .50])); c = np.clip(v*.80, 0, 1)
    dx, dy = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*.55, (np.roll(h, -1, 0)-np.roll(h, 1, 0))*.55; l = np.sqrt(dx*dx+dy*dy+1); return c**(1/2.2), np.stack([-dx/l, -dy/l, 1/l], -1)*.5+.5
TMP = tempfile.mkdtemp()
def image(n, a, cs='sRGB'):
    S = a.shape[0]; im = bpy.data.images.new(n, S, S); im.colorspace_settings.name = cs; im.pixels.foreach_set(np.dstack([a, np.ones((S, S))]).astype(np.float32).ravel()); im.filepath_raw = f'{TMP}/{n}.png'; im.file_format = 'PNG'; im.save(); im.pack(); return im
MAT = {}
def mat(n, c=(1, 1, 1), rough=.6, metal=0., emit=None, vcol=False, tex=None):
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0
    if vcol:
        a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; out = a.outputs[0]
        if tex:
            i, k = t.nodes.new('ShaderNodeTexImage'), t.nodes.new('ShaderNodeMix'); i.image = tex[0]; k.data_type = 'RGBA'; k.blend_type = 'MULTIPLY'; k.inputs[0].default_value = 1; t.links.new(i.outputs[0], k.inputs[6]); t.links.new(out, k.inputs[7]); out = k.outputs[2]
            j, nm = t.nodes.new('ShaderNodeTexImage'), t.nodes.new('ShaderNodeNormalMap'); j.image = tex[1]; t.links.new(j.outputs[0], nm.inputs['Color']); t.links.new(nm.outputs[0], b.inputs['Normal'])
        t.links.new(out, b.inputs['Base Color'])
    MAT[n] = m; return m
gc, gn = granite(); mat('Granite', rough=.92, vcol=True, tex=(image('granite_color', gc), image('granite_normal', gn, 'Non-Color'))); mat('Rubble', rough=1., vcol=True); mat('Core', (.030, .026, .021), 1.); mat('Sand', (.50, .41, .30), 1., vcol=True)

# ── 첨성대 ───────────────────────────────────────────
MZ = lambda x, y, z, a: Matrix.Translation((x, y, z)) @ Matrix.Rotation(a, 4, 'Z'); BA = radians(19); body, base, top, inner, sl = Part('Body', 'Granite'), Part('Base', 'Granite'), Part('TopFrame', 'Granite'), Part('InnerBeams', 'Granite'), 1
n365 = 0
for i in range(27):
    for a, b in joints(i): ch = next((c for (k, q), c in CHIP.items() if k == i and abs(((b-q+180) % 360)-180) < .3), None); stone(body, i, a, b, i*100+sl, ch, .72 if i == 26 else .62); sl += 1; n365 += 1
# 창: 양쪽 기둥돌, 안쪽 바닥의 넓은 판석. 안치수 0.95 x 0.93
wa = radians(-74); wd = np.array([cos(wa), sin(wa)]); wt = np.array([-sin(wa), cos(wa)]); zw0, zw1 = Z[12], Z[15]
for s in (-1, 1): c = wd*1.47+wt*s*.597; rbox(body, (.74, .235, zw1-zw0-.01), MZ(*c, (zw0+zw1)/2, wa), .022, 9001+s, 'body')
rbox(inner, (1.35, 1.75, .16), MZ(*(wd*.42), Z[12]-.085, wa), .03, 9010, 'in')
# 속을 채운 흙과 잡석: 창 바로 아래(12단 윗면 가까이)까지
m = 40; aa = np.arange(m)/m*2*pi; rr = np.array([0, .4, .8, 1.15, 1.55]); p = np.array([(q*cos(a), q*sin(a), 0) for q in rr for a in aa]); p[:, 2] = Z[12]-.16+.05*noise(p*3)
Part_f = Part('Fill', 'Rubble'); Part_f.add(p, [[k*m+j, (k+1)*m+j, (k+1)*m+(j+1) % m, k*m+(j+1) % m] for k in range(4) for j in range(m)], None, lin(96, 84, 66))
for k in range(150): a, q = rg.random()*2*pi, 1.25*rg.random()**.5; s = rg.uniform(.05, .13); rbox(Part_f, (s*1.4, s, s*.8), MZ(q*cos(a), q*sin(a), Z[12]-.13+.03*rg.random(), rg.random()*6), s*.28, 9100+k, 'in', step=.2, amp=.012)
core = Part('Core', 'Core'); m = 64; aa = np.arange(m)/m*2*pi; cz = [(DIA[k]/2-.24, (Z[k]+Z[k+1])/2) for k in range(12)]; cz = [(cz[0][0], Z[0])]+cz+[(cz[-1][0], Z[12]-.2)]; core.add([(q*cos(a), q*sin(a), z) for q, z in cz for a in aa], [[k*m+j, k*m+(j+1) % m, (k+1)*m+(j+1) % m, (k+1)*m+j] for k in range(len(cz)-1) for j in range(m)])
for k in range(12, 27):                         # 이음 틈으로 하늘이 비치지 않게 돌 속에 숨긴 얇은 막
    A = [ang(q) for q in (np.linspace(-27, -334, 60) if k < 15 else np.linspace(0, -360, 64))]; q = DIA[k]/2-.17; core.add([(q*cos(a), q*sin(a), z) for z in (Z[k]-(k > 12)*.02, Z[k+1]+.0) for a in A], [[j, j+1, len(A)+j+1, len(A)+j] for j in range(len(A)-1)])
# 정자석 뭉치: 19단(동서, 밖으로 나옴)과 20단(남북, 속에만), 25단(남북)과 26단(동서)
def pole(ph, r): return np.array([cos(ang(ph))*r, sin(ang(ph))*r])
def beam(P, a, b, z, h, w, part='body', seed=0): d = b-a; c = (a+b)/2; rbox(P, (hypot(*d), w, h), MZ(*c, z, np.arctan2(d[1], d[0])), .022, seed, part)
R19, R25, R26 = DIA[18]/2, DIA[24]/2, DIA[25]/2; mid = lambda k: (Z[k]+Z[k+1])/2; bs = 9300
for a, b in ((55, -68.5), (112, -122)): beam(inner, pole(a, R19+.21), pole(b, R19+.21), mid(18), H[18]-.015, .30, seed=bs); bs += 1
for a, b in ((28, 152), (-38, -142)): p, q = pole(a, 1.28), pole(b, 1.28); beam(inner, p, q, mid(19), H[19]-.01, .30, seed=bs); bs += 1
for a, b in ((44.3, 145), (-35.3, -136)): beam(inner, pole(a, R25+.10), pole(b, R25+.10), mid(24), H[24]-.02, .235, seed=bs); bs += 1
for k, (a, b) in enumerate(((58.5, -50.5), (121, -123))): beam(inner, pole(a, R26+.06), pole(b, R26+.06), Z[25]+.085, .165, .235, seed=bs); bs += 1
for ph in (58.5, -50.5, 121): c = pole(ph, R26-.27); rbox(inner, (.56, .24, .075), MZ(*c, Z[26]-.043, ang(ph)), .016, bs, 'body'); bs += 1; n365 += 1      # 보조석 3개 (북서쪽 하나는 없어졌다)
assert n365 == 365
rbox(inner, (.60, 1.56, .20), MZ(.42*cos(radians(13)), .42*sin(radians(13)), Z[26]+.08, radians(13)), .035, 9400, 'top'); n365 += 1     # 동쪽 절반을 막은 판석. 둘레보다 6cm쯤 낮다
# 꼭대기 정자석 두 단: 길이 3.06, 단면 0.32
TA = radians(13); L, B = 3.06, .32
for lv, (sp, full) in enumerate(((2.70, True), (2.45, False))):
    z = TOPZ+B/2+lv*B
    for s in (-1, 1):
        j = np.random.default_rng(40+lv*2+s); da = j.normal()*.006
        if full: rbox(top, (L, B-.01, B-.008), MZ(-sin(TA)*s*sp/2, cos(TA)*s*sp/2, z, TA+da), .024, 9500+lv*10+s, 'top'); rbox(top, (sp-B-.012, B-.01, B-.012), MZ(cos(TA)*s*sp/2, sin(TA)*s*sp/2, z, TA+pi/2), .024, 9503+lv*10+s, 'top')
        else:                                   # 위 단은 서로 반턱으로 물려 끝이 네 방향으로 나온다
            for ax in (0, 1):
                a = TA+ax*pi/2; c = np.array([-sin(a), cos(a)])*s*sp/2; hh = B-.008+(.022 if ax else 0); wd2 = B-.01+(.012 if ax else -.03)
                rbox(top, (L+(.05 if ax else -.02), wd2, hh), MZ(*c, z+(.011 if ax else -.004), a+da), .030 if ax else .022, 9520+ax*4+s, 'top')
# 기단석 12매(한 변 5.18)와 지대석 8매(한 변 5.36, 거의 묻힘)
def slabs(P, S, z, h, cuts, w, seed, amp=.010):
    q = S/2; c0 = cuts[0]*S
    for k in range(4):                          # 네 귀퉁이의 네모난 돌과 그 사이의 돌
        a = BA-pi/2+k*pi/2; d, t = np.array([cos(a), sin(a)]), np.array([-sin(a), cos(a)]); e = [c*S-q for c in cuts]; c = (d-t)*(q-c0/2); rbox(P, (c0-.008, c0-.008, h), MZ(*c, z, a), .034, seed+k*10, 'base', step=.12, amp=amp)
        for m, (x0, x1) in enumerate(zip(e, e[1:])): c = d*(q-w/2)+t*(x0+x1)/2; rbox(P, (w, x1-x0-.008, h), MZ(*c, z, a), .034, seed+k*10+m+1, 'base', step=.12, amp=amp)
slabs(base, 5.18, GROUND+BASE/2, BASE-.004, (.345, .545, .655), 1.1, 9600)
slabs(base, 5.36, GROUND-.1975, .395, (.36, .64), .9, 9700)
# 기울기: 북쪽으로 22.58cm / 8.77m (1.47도), 기단까지 함께 기운다
LEAN = Matrix.Translation((0, 0, GROUND)) @ Matrix.Rotation(-np.arctan(.2258/8.77), 4, 'X') @ Matrix.Rotation(np.arctan(.006/8.77), 4, 'Y') @ Matrix.Translation((0, 0, -GROUND)); LM = np.array(LEAN)
fix = lambda V: V@LM[:3, :3].T+LM[:3, 3]
def weld(o):
    import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.0008); b.to_mesh(o.data); b.free(); return o
objs = [body.done(fix=fix), core.done(fix=fix), weld(Part_f.done(fix=fix))]+[weld(P.done(fix=fix)) for P in (base, top, inner)]
# 바로 둘레의 마사토 마당 (모델 파일에는 여기까지만 들어간다)
def disc(P, r0, r1, z, m=72, n=14, c=(1, 1, 1), bump=.012):
    rs = np.linspace(r0, r1, n); aa = np.arange(m)/m*2*pi; p = np.array([(q*cos(a), q*sin(a), z) for q in rs for a in aa]); p[:, 2] += bump*fbm(p*.9); k = (1+.12*fbm(p*.6))[:, None]; P.add(p, [[k*m+j, (k+1)*m+j, (k+1)*m+(j+1) % m, k*m+(j+1) % m] for k in range(n-1) for j in range(m)], p[:, :2]/2, np.clip(k*c, 0, 1))
yard = Part('Yard', 'Sand'); disc(yard, 0, 8, 0, n=20, c=(.50, .405, .30)); objs.append(yard.done())
vs = [v.co for o in objs if o.name not in ('Yard',) for v in o.data.vertices]; print('원통부 365개와 판석', n365, 'top', round(max(v.z for v in vs), 2), 'tris', sum(len(o.data.polygons) for o in objs), {o.name: len(o.data.polygons) for o in objs}, flush=True)
root = bpy.data.objects.new('CheomseongdaeRoot', None); STONE.objects.link(root); [setattr(o, 'parent', root) for o in objs]

# ── 소품: 소나무, 활엽수, 울타리, 가로등, 투광기, 한옥 ─────────────────
for a in [('Bark', (1, 1, 1), 1.), ('Leaf', (1, 1, 1), .85), ('Wood', (.075, .045, .030), .8), ('Iron', (.035, .037, .040), .5, .3), ('Tile', (.075, .080, .088), .75), ('Wall', (.72, .66, .54), .95), ('Post', (.16, .070, .038), .7), ('Plinth', (.36, .33, .29), .95)]: mat(*a[:3], *(a[3:4]), vcol=a[0] in ('Bark', 'Leaf'))
mat('Window', (.80, .72, .55), .9, 0, (1, .62, .28)); mat('Lamp', (.9, .85, .75), .5, 0, (1, .70, .38)); mat('Lens', (.6, .65, .7), .2, 0, (1, .7, .35))
def tube(P, pts, rs, sides=7, c=(1, 1, 1)):
    pts = np.array(pts, float); n = len(pts); V = []
    for i, p in enumerate(pts):
        d = Vector(pts[min(i+1, n-1)]-pts[max(i-1, 0)]).normalized(); u = d.cross(Vector((.3, .9, .1))).normalized(); t = d.cross(u); V += [p+rs[i]*(np.array(u)*cos(a)+np.array(t)*sin(a)) for a in np.arange(sides)/sides*2*pi]
    P.add(V, [[i*sides+j, i*sides+(j+1) % sides, (i+1)*sides+(j+1) % sides, (i+1)*sides+j] for i in range(n-1) for j in range(sides)], None, np.array(c)*(.8+.4*rg.random((len(V), 1))))
def box(P, lo, hi, c=(1, 1, 1)): (x0, y0, z0), (x1, y1, z1) = lo, hi; P.add([(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], None, c)
def cards(P, pos, nor, size, cols, k, up=.5, r=rg):
    """잎: 삼각형 k개씩 묶은 다발. 법선은 덩어리 바깥을 향하게 해 부드럽게 빛을 받는다."""
    m = len(pos); d = r.normal(size=(m, k, 3)); d += nor[:, None]*.9; d[..., 2] += up; d /= np.linalg.norm(d, axis=-1, keepdims=True); s = np.cross(d, r.normal(size=(m, k, 3))); s /= np.linalg.norm(s, axis=-1, keepdims=True); L = size*(.7+.6*r.random((m, k, 1))); b = pos[:, None]
    V = np.stack([b-s*L*.28, b+s*L*.28, b+d*L], 2).reshape(-1, 3); q = np.arange(len(V)).reshape(-1, 3); P.add(V, q, None, np.repeat(np.repeat(cols, k, 0), 3, 0)*(.8+.4*r.random((len(V), 1)))); P.N.append(np.repeat(np.repeat(nor, k, 0), 3, 0))
def finish(P, name):                            # 껍질과 잎을 한 물체로 합치고 잎의 법선을 넣는다
    B, Lf = P; ob = B.done(); ol = Lf.done(smooth=True); N = np.concatenate(Lf.N); N = N/np.linalg.norm(N, axis=1, keepdims=True); ol.data.normals_split_custom_set_from_vertices(N.tolist()); ob.name = name+'_bark'; ol.name = name+'_leaf'; return [ob, ol]
def pair(n): B, Lf = Part(n+'_bark', 'Bark', PROPS), Part(n+'_leaf', 'Leaf', PROPS); Lf.N = []; return B, Lf
def blob(Lf, c, rad, n, size, base_c, k, r, up=.5, flat=0.):
    d = r.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); d[:, 2] = np.where(d[:, 2] < -flat, -d[:, 2]*.6, d[:, 2]); p = np.array(c)+d*np.array(rad)*(.62+.38*r.random((n, 1))**.5); shade = (.50+.55*ss(-.6, 1., d[:, 2]))[:, None]*(.8+.4*r.random((n, 1))); cards(Lf, p, d*[1, 1, 1]+[0, 0, .35], size, np.array(base_c)*shade, k, up, r)
def pine(name, seed, h, pads, k=6, n=95, size=.34):
    r = np.random.default_rng(seed); P = pair(name); q = np.zeros(3); d = np.array([r.normal()*.25, r.normal()*.25, 1.]); pts = [q-[0, 0, .3]]; m = 11
    for i in range(m): d += np.r_[r.normal(size=2)*.30, 0]; d[:2] *= .82; q = q+d/np.linalg.norm(d)*h/m; pts.append(q)
    rs = np.linspace(.27, .07, m+1)*h/8; tube(P[0], pts, rs, 9 if n > 50 else 4, lin(120, 90, 70))
    for j in range(pads):
        t = .50+.5*(j/(pads-1))**.8 if pads > 1 else 1; b = pts[min(m, int(t*m))]; a = j*2.4+r.random(); reach = (1.05-t)*h*.62+.5; e = b+np.array([cos(a)*reach, sin(a)*reach, .10*reach+r.random()*.4]); w = (b+e)/2+[0, 0, -.12*reach]; tube(P[0], [b, w, e], [rs[-1]*1.1, rs[-1]*.8, rs[-1]*.35], 5 if n > 50 else 3, lin(110, 84, 66))
        s = (.75+.5*r.random())*(.8+.5*(1-t))*h/8; blob(P[1], e+[0, 0, .15], (1.45*s, 1.45*s, .48*s), n, size*h/8, lin(82, 96, 42), k, r, .8, .12); blob(P[1], w+[0, 0, .25*s], (.9*s, .9*s, .35*s), n//2, size*h/8, lin(72, 86, 40), k, r, .8, .12)
    return finish(P, name)
def leafy(name, seed, h, nb, n=360, k=2, size=.30):
    r = np.random.default_rng(seed); P = pair(name); tr = h*.30; tube(P[0], [(0, 0, -.3), (.05, 0, tr*.5), (.0, .08, tr), (.1, 0, h*.55)], np.array([.30, .22, .18, .10])*h/9, 9 if n > 50 else 4, lin(98, 84, 70))
    for j in range(nb):
        a = j*2.4+r.random()*.6; t = (j+.5)/nb; rad = h*.30*(1-abs(2*t-.75)**2.*.55); c = np.array([cos(a)*rad*(.55+.45*r.random()), sin(a)*rad*(.55+.45*r.random()), h*(.42+.46*t)]); tube(P[0], [(0, .05, tr*.9), c*[.45, .45, .78], c], [.10*h/9, .06*h/9, .025], 5 if n > 50 else 3, lin(98, 84, 70)); s = h*(.135+.05*r.random()); blob(P[1], c, (s*1.15, s*1.15, s*.9), n, size*h/9, lin(150, 150, 150), k, r, .2, .55)
    return finish(P, name)
props = pine('PineA', 11, 9., 13)+pine('PineB', 12, 7.5, 11)+pine('PineC', 13, 10.5, 14)+leafy('LeafA', 21, 10., 15)+leafy('LeafB', 22, 7.5, 11)
props += pine('FarPine', 14, 9., 6, 2, 26, 1.0)+leafy('FarLeaf', 23, 10., 9, 40, 2, .95)
P = pair('Bush'); r = np.random.default_rng(4); [blob(P[1], (r.normal()*.35, r.normal()*.35, .42), (.62, .62, .5), 170, .17, lin(74, 98, 44), 2, r, .3, .9) for _ in range(4)]; tube(P[0], [(0, 0, -.1), (0, 0, .5)], [.05, .03], 5, lin(90, 70, 50)); props += finish(P, 'Bush')
fw = 2*pi*19/46; F = Part('Fence', 'Wood', PROPS)                    # 낮은 나무 울타리 한 칸
for x in (-fw/2+.09, fw/2-.09): box(F, (x-.065, -.05, -.1), (x+.065, .05, .86)); F.add([(x-.065, -.05, .86), (x+.065, -.05, .86), (x+.065, .05, .86), (x-.065, .05, .86), (x, 0, .95)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]])
for x in np.linspace(-fw/2+.42, fw/2-.42, 5): box(F, (x-.055, -.045, .06), (x+.055, -.015, .70)); F.add([(x-.055, -.045, .70), (x+.055, -.045, .70), (x+.055, -.015, .70), (x-.055, -.015, .70), (x, -.045, .76), (x, -.015, .76)], [[0, 1, 4], [3, 5, 2], [1, 2, 5], [0, 4, 5]])
for z in (.22, .54): box(F, (-fw/2+.09, -.015, z-.04), (fw/2-.09, .02, z+.04))
props.append(F.done(False)); I = Part('LampPost', 'Iron', PROPS); tube(I, [(0, 0, 0), (0, 0, .5), (0, 0, .55), (0, 0, 3.7)], [.10, .09, .05, .04], 8); tube(I, [(0, 0, 3.66), (0, 0, 3.72)], [.17, .17], 6); tube(I, [(0, 0, 4.12), (0, 0, 4.2), (0, 0, 4.36)], [.21, .19, .02], 6); props.append(I.done(False)); Q = Part('LampGlow', 'Lamp', PROPS); tube(Q, [(0, 0, 3.72), (0, 0, 4.12)], [.13, .16], 6); props.append(Q.done(False))
I = Part('Flood', 'Iron', PROPS)                                        # 바닥 투광기: +y 쪽을 비춘다
for x in (-.75, -.25, .25, .75): box(I, (x-.19, -.09, .16), (x+.19, .10, .42)); box(I, (x-.03, -.03, 0), (x+.03, .03, .2)); 
box(I, (-1, -.05, .0), (1, .05, .05)); props.append(I.done(False)); Q = Part('FloodGlow', 'Lens', PROPS); [box(Q, (x-.16, .10, .19), (x+.16, .115, .39)) for x in (-.75, -.25, .25, .75)]; props.append(Q.done(False))
def hanok():
    W, D = 9.6, 5.; parts = {k: Part('Hanok_'+k, m, PROPS) for k, m in dict(plinth='Plinth', wall='Wall', post='Post', win='Window', roof='Tile').items()}; box(parts['plinth'], (-W/2-.5, -D/2-.5, -.1), (W/2+.5, D/2+.5, .45)); box(parts['wall'], (-W/2, -D/2, .45), (W/2, D/2, 3.0)); T = parts['roof']
    for x in np.linspace(-W/2, W/2, 5):
        for y in (-D/2, D/2): box(parts['post'], (x-.12, y-.13, .45), (x+.12, y+.13, 3.05))
    for y in (-D/2, D/2):
        s = np.sign(y); box(parts['post'], (-W/2, min(y, y+s*.1), 2.72), (W/2, max(y, y+s*.1), 3.05)); box(parts['post'], (-W/2, min(y, y+s*.08), .95), (W/2, max(y, y+s*.08), 1.07))
        for j in range(4):
            x = -W/2+W/4*(j+.5); box(parts['win'], (x-.72, min(y, y+s*.05), 1.1), (x+.72, max(y, y+s*.05), 2.6))
            for g in np.linspace(-.72, .72, 7): box(parts['post'], (x+g-.018, min(y, y+s*.08), 1.1), (x+g+.018, max(y, y+s*.08), 2.6))
            for g in (1.45, 1.85, 2.25): box(parts['post'], (x-.72, min(y, y+s*.08), g-.018), (x+.72, max(y, y+s*.08), g+.018))
    nx, ny = 34*4+1, 8; X = np.linspace(-W/2-1.15, W/2+1.15, nx); prof = lambda v, x: 5.35-2.35*(1.18*v-.18*v**2.2)+.30*(abs(x)/(W/2+1.15))**3*(.35+.65*v)
    for s in (-1, 1):
        for dz, top_ in ((0, 1), (-.20, 0)):
            V = [(x, s*v*(D/2+1.15), prof(v, x)+dz+(.055*abs(sin(i*pi/4)) if top_ else 0)) for v in np.linspace(0, 1, ny) for i, x in enumerate(X)]; f = np.array([[j*nx+i, j*nx+i+1, (j+1)*nx+i+1, (j+1)*nx+i] for j in range(ny-1) for i in range(nx-1)]); T.add(V, f if (s < 0) != bool(top_) else f[:, ::-1])
        e = [(x, s*(D/2+1.15), prof(1, x)+(.055 if k else -.20)) for k in (0, 1) for x in X]; T.add(e, [[i, i+1, nx+i+1, nx+i] for i in range(nx-1)])
    tube(T, [(x, 0, prof(0, x)+.17) for x in np.linspace(-W/2-1.2, W/2+1.2, 9)], [.20]*9, 6)
    for x in (-W/2-1.1, W/2+1.1):
        for s in (-1, 1): tube(T, [(x, s*v*(D/2+1.1), prof(v, x)+.09) for v in np.linspace(0, 1, 7)], [.13]*7, 6)
    for x in (-W/2, W/2): parts['wall'].add([(x, -D/2, 3.), (x, D/2, 3.), (x, 0, 5.2)], [[0, 1, 2]])
    return [p.done(False) for p in parts.values()]
props += hanok()
for o in props: o.hide_render = True

# ── 배치: 인왕동과 대릉원 쪽 고분, 계림, 월성, 산줄기. 방향과 크기만 실제를 따르고 자리는 어림이다
r = np.random.default_rng(77); LAY = {}
MOUND = [(-74, -62, 17, 6.5), (-112, -46, 23, 9.5), (-98, -100, 20, 8), (-58, -112, 13, 5), (-152, -84, 25, 10.5), (-150, -8, 17, 6), (-190, -150, 11, 5.3), (-118, 52, 15, 5.5), (-262, 236, 40, 22), (-300, 292, 40, 23), (-214, 300, 23.5, 12.7), (-352, 196, 30, 14), (-228, 178, 24, 11), (-306, 128, 26, 11), (-392, 290, 32, 15)]
def onmound(x, y, k=1.15): return any(hypot(x-a, y-b) < R*k for a, b, R, _ in MOUND)
FIELD = (74, -8, 36, 52)                         # 꽃밭: 가운데와 반너비
PATH = [((-27, 0), (-400, 40)), ((0, -27), (30, -260)), ((10, 26), (60, 300)), ((26, 8), (34, 62)), ((30, -66), (26, -20)), ((30, -66), (120, -70))]
def seg(x, y, a, b): d = np.subtract(b, a); t = np.clip(((x-a[0])*d[0]+(y-a[1])*d[1])/(d@d), 0, 1); return hypot(x-a[0]-d[0]*t, y-a[1]-d[1]*t)
def free(x, y, m=3): return not onmound(x, y) and min(seg(x, y, a, b) for a, b in PATH) > m and not (abs(x-FIELD[0]) < FIELD[2]+2 and abs(y-FIELD[1]) < FIELD[3]+2) and hypot(x, y) > 33
tr = {k: [] for k in ('PineA', 'PineB', 'PineC', 'LeafA', 'LeafB', 'FarPine', 'FarLeaf', 'Bush')}
def plant(k, x, y, s=1., z=0): tr[k].append([round(float(v), 2) for v in (x, y, z, s*r.uniform(.8, 1.2), r.random()*6.28)])
for x, y, k in ((-38, 27, 'PineA'), (-45, 35, 'PineB'), (-30, 42, 'PineC'), (-52, 22, 'PineB'), (34, 34, 'PineA'), (-34, -36, 'PineC'), (-46, -30, 'PineA'), (-15, 47, 'LeafA'), (4, 52, 'LeafB'), (20, 46, 'PineB'), (-58, 46, 'LeafA'), (28, -44, 'PineB'), (-8, -52, 'LeafA'), (46, 58, 'LeafB'), (-24, 60, 'PineA')): plant(k, x, y)
for _ in range(4000):
    a, q = r.random()*2*pi, 48+r.random()**.8*170; x, y = q*cos(a), q*sin(a); dens = float(fbm(np.array([[x*.02, y*.02, 0]]))[0]); W_ = .02+.32*(dens > .12)+.25*(y > 62)
    if x < -40 and -130 < y < 75: W_ *= .16
    if r.random() < W_ and free(x, y, 4) and all(hypot(x-t[0], y-t[1]) > 5 for v in tr.values() for t in v): plant(('PineA', 'PineB', 'PineC', 'LeafA', 'LeafB', 'LeafA')[r.integers(6)] if q < 105 else ('FarPine', 'FarLeaf', 'FarLeaf')[r.integers(3)], x, y)
ridge = lambda x, y: 13*ss(34, 8, abs(np.asarray(y)+345+.0009*np.asarray(x)**2*0+30*np.sin(np.asarray(x)*.011)))*ss(-110, -40, x)*ss(520, 420, x)       # 월성 언덕
for _ in range(1500):                             # 계림
    x, y = r.normal()*52+8, -205+r.normal()*24
    if y < -160 and free(x, y, 4) and r.random() < .5: plant('FarLeaf' if r.random() < .8 else 'FarPine', x, y, 1.15)
for _ in range(1500): x, y = r.uniform(-90, 500), -345+r.normal()*26-30*sin(0); y = -345-30*sin(x*.011)+r.normal()*17; plant('FarLeaf' if r.random() < .65 else 'FarPine', x, y, 1.05, float(ridge(x, y))-.4)
for _ in range(2600):                             # 멀리 둘러선 나무 띠
    a, q = r.random()*2*pi, r.uniform(230, 760); x, y = q*cos(a), q*sin(a)
    if free(x, y, 5) and not (-420 < x < -190 and 90 < y < 340) and float(fbm(np.array([[x*.008, y*.008, 3]]))[0]) > -.02: plant('FarLeaf' if r.random() < .7 else 'FarPine', x, y)
for _ in range(500):
    a, q = r.random()*2*pi, 30+r.random()*60; x, y = q*cos(a), q*sin(a)
    if free(x, y, 2.2) and r.random() < .22: plant('Bush', x, y, 1.1)
LAY['trees'] = tr; LAY['mounds'] = MOUND; LAY['field'] = FIELD; LAY['paths'] = PATH
LAY['fence'] = [[round(19*cos(a), 3), round(19*sin(a), 3), round(a+pi/2, 4)] for a in np.arange(46)/46*2*pi]
LAY['floods'] = [[round(9.6*cos(a), 3), round(9.6*sin(a), 3), round(a+pi/2, 4)] for a in np.radians([-118, -28, 62, 152])]
LAY['lamps'] = [[round(23.6*cos(a), 2), round(23.6*sin(a), 2)] for a in np.radians([20, 100, 150, 205, 256, 318])]+[[-60, 7], [-95, 11], [-140, 16], [6, -62], [12, -110], [22, 70], [34, 130], [31, -52]]
LAY['hanok'] = [[-22, 84, .08], [-7, 92, .02], [30, 88, -.10], [48, 97, 1.5], [-46, 78, .2], [-88, 30, 1.45], [72, 92, .1], [-120, 100, .3], [100, 110, -.2]]; LAY['hanok'] = [h for h in LAY['hanok'] if not onmound(h[0], h[1], 1.4)]
for k in tr: tr[k] = [t for t in tr[k] if min(hypot(t[0]-h[0], t[1]-h[1]) for h in LAY['hanok']) > 8]
house = []
for _ in range(900):
    a = r.uniform(-.1, 3.3); q = r.uniform(170, 900); x, y = q*cos(a), q*sin(a)
    if y > 120 and not (-440 < x < -170 and 90 < y < 350) and free(x, y, 8): house.append([round(x, 1), round(y, 1), round(r.uniform(7, 14), 1), round(r.uniform(6, 10), 1), round(r.choice([3, 3, 5.5, 5.5, 8]), 1), round(r.normal()*.12, 2)])
LAY['houses'] = house
# 산: (방향[도, 동쪽 0, 북쪽 90], 거리 m, 너비[도], 거리 폭 m, 높이 m)
HILL = [(258, 4600, 30, 1900, 470), (232, 4000, 20, 1500, 330), (282, 6000, 16, 1800, 330), (176, 3300, 17, 1100, 370), (152, 4300, 20, 1500, 290), (205, 5200, 18, 1600, 350), (22, 3900, 22, 1300, 265), (352, 1700, 13, 500, 95), (338, 9200, 26, 2600, 730), (68, 2700, 16, 800, 190), (95, 5200, 26, 1700, 330), (122, 6000, 20, 1800, 360), (48, 6200, 20, 2000, 400), (308, 6800, 18, 1900, 470)]
RS = np.r_[0, 8, 16, 24, 32, np.geomspace(42, 14000, 74)]; NA = 300; th = np.arange(NA)/NA*2*pi
def terrain(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); q, a = np.hypot(x, y), np.degrees(np.arctan2(y, x)); h = ridge(x, y); p = np.stack([x*.0011, y*.0011, 0*x+7], -1); rdg = sum((1-abs(noise(p*2.1**k+k*9)))**2*.5**k for k in range(5))/1.94; s = 0*h
    for A, D, wa_, wd_, hh in HILL: s = np.maximum(s, hh*np.exp(-(((a-A+180) % 360-180)/wa_)**2*1.6)*np.exp(-((q-D)/wd_)**2*1.3))
    return h+s*(.30+.95*rdg)*ss(900, 2200, q)+ss(6000, 13000, q)*(120+260*rdg)
X_, Y_ = np.outer(RS, np.cos(th)), np.outer(RS, np.sin(th)); HT = terrain(X_, Y_); LAY['terrain'] = dict(rs=[round(float(v), 1) for v in RS], na=NA, h=[int(round(v*10)) for v in HT.ravel()])
print('trees', {k: len(v) for k, v in tr.items()}, 'houses', len(house), 'prop tris', {o.name: len(o.data.polygons) for o in props}, flush=True)

# ── 내보내기 ──────────────────────────────────────────
def select(os_): bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active = os_[0]
if not PV:
    select(objs+[root]); outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT+'/cheomseongdae.glb', use_selection=True, export_apply=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_image_format='JPEG', export_jpeg_quality=88)
    outward.fix(); bpy.ops.wm.usd_export(filepath=OUT+'/cheomseongdae.usdz', selected_objects_only=True)
if not PV or 'props' in PV:
    for o in props: o.hide_render = False
    select(props); outward.fix(); bpy.ops.export_scene.gltf(filepath=HERE+'/web/src/props.glb', use_selection=True, export_texcoords=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    for o in props: o.hide_render = True
    json.dump(LAY, open(HERE+'/web/src/layout.json', 'w'), separators=(',', ':'))
    print({f: round(os.path.getsize(f)/1e6, 2) for f in [OUT+'/cheomseongdae.glb', OUT+'/cheomseongdae.usdz', HERE+'/web/src/props.glb', HERE+'/web/src/layout.json'] if os.path.exists(f)}, flush=True)

# ── 미리보기용 주변과 빛 ──────────────────────────────────
def noisy(n, a, b, scale, rough=1.):           # 두 색이 섞인 땅
    m = mat(n, a, rough); t = m.node_tree; b_ = t.nodes['Principled BSDF']; q = t.nodes.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = scale; q.inputs['Detail'].default_value = 8; g = t.nodes.new('ShaderNodeTexCoord'); k = t.nodes.new('ShaderNodeValToRGB'); k.color_ramp.elements[0].color, k.color_ramp.elements[1].color = (*a, 1), (*b, 1); k.color_ramp.elements[0].position, k.color_ramp.elements[1].position = .35, .65; t.links.new(g.outputs['Object'], q.inputs['Vector']); t.links.new(q.outputs[0], k.inputs[0]); t.links.new(k.outputs[0], b_.inputs['Base Color']); return m
noisy('Lawn', (.052, .085, .020), (.110, .135, .036), .35); noisy('MoundGrass', (.150, .150, .045), (.235, .205, .075), .5); noisy('Hill', (.022, .040, .018), (.050, .072, .030), .004); noisy('Yard2', (.44, .36, .26), (.54, .45, .335), .6)
def link(n, mname, V, Fc, smooth=True): P = Part(n, mname, AROUND); P.add(V, Fc); return P.done(smooth)
V = np.c_[X_.ravel(), Y_.ravel(), HT.ravel()-.05]; Fc = [[k*NA+j, (k+1)*NA+j, (k+1)*NA+(j+1) % NA, k*NA+(j+1) % NA] for k in range(len(RS)-1) for j in range(NA)]; g = link('Ground', 'Lawn', V, Fc); g.data.materials.append(MAT['Hill']); g.data.polygons.foreach_set('material_index', [int(q > 900) for q in np.repeat(np.repeat(RS[:-1], NA), 1)]*2)
P = Part('YardOuter', 'Yard2', AROUND); disc(P, 7.9, 27, -.004, 96, 24); P.done()
for a, b in PATH: d = np.subtract(b, a)/hypot(*np.subtract(b, a)); t = np.array([-d[1], d[0]])*1.8; link('Path', 'Yard2', [(*(np.array(a)+t), .012), (*(np.array(a)-t), .012), (*(np.array(b)-t), .012), (*(np.array(b)+t), .012)], [[0, 1, 2, 3]])
def dome(R, H_, m=64, n=18): return [(q*R*cos(a), q*R*sin(a), H_*(1-q*q)**.75*(1-.10*q)-.15*q) for q in np.linspace(0, 1, n) for a in np.arange(m)/m*2*pi], [[k*m+j, (k+1)*m+j, (k+1)*m+(j+1) % m, k*m+(j+1) % m] for k in range(n-1) for j in range(m)]
for x, y, R, h in MOUND: o = link('Mound', 'MoundGrass', *dome(R, h)); o.location = (x, y, 0)
PD = {o.name: o.data for o in props}
for n in ('LeafA', 'LeafB', 'FarLeaf'):          # 활엽수 잎은 흰색에 가깝게 내보냈으니 여기서 물들인다
    a = PD[n+'_leaf'].color_attributes['Col']; c = np.empty(len(a.data)*4, np.float32); a.data.foreach_get('color', c); c = c.reshape(-1, 4); c[:, :3] *= [.42, .52, .13]; a.data.foreach_set('color', c.ravel())
def place(names, x, y, z=0, s=1., rz=0):
    for n in names: o = bpy.data.objects.new(n, PD[n]); o.location = (x, y, z); o.scale = (s, s, s); o.rotation_euler.z = rz; AROUND.objects.link(o)
for k, L_ in tr.items():
    for x, y, z, s, a in L_: place([k+'_bark', k+'_leaf'], x, y, z, s, a)
for x, y, a in LAY['fence']: place(['Fence'], x, y, 0, 1, a)
for x, y, a in LAY['floods']: place(['Flood', 'FloodGlow'], x, y, 0, 1, a)
for x, y in LAY['lamps']: place(['LampPost', 'LampGlow'], x, y)
for x, y, a in LAY['hanok']: place([n for n in PD if n.startswith('Hanok')], x, y, 0, 1, a)
w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
def sky(a, b): ramp.color_ramp.elements[0].color = (*a, 1); ramp.color_ramp.elements[1].color = (*b, 1); ramp.color_ramp.elements[1].position = .7
L_ = bpy.data.lights.new('Sun', 'SUN'); L_.angle = .009; so = bpy.data.objects.new('Sun', L_); AROUND.objects.link(so); so.rotation_euler = Vector((-.50, -.52, .56)).to_track_quat('Z', 'Y').to_euler()
spots = []
for x, y, a in LAY['floods']:
    l = bpy.data.lights.new('Flood', 'SPOT'); l.spot_size = radians(78); l.spot_blend = .6; l.color = (1, .62, .26); l.shadow_soft_size = .15; o = bpy.data.objects.new('FloodLight', l); AROUND.objects.link(o); o.location = (x*.985, y*.985, .45); o.rotation_euler = (Vector((0, 0, 5.2))-o.location).to_track_quat('-Z', 'Y').to_euler(); spots.append(l)
il = bpy.data.lights.new('Inside', 'POINT'); il.color = (1, .93, .82); il.shadow_soft_size = .3; io = bpy.data.objects.new('InsideLight', il); AROUND.objects.link(io); io.location = (.1, -.5, 5.3)       # 속은 하늘빛 계산이 닿지 않아 약한 등을 하나 둔다
# 밤하늘: 실제 별 목록을 작은 발광체로 (10월 15일 21시, 북위 35.83도)
mat('Star', (0, 0, 0), 1, 0, (1, .96, .9)); sj = os.path.join(HERE, '../../shared/stars.json'); starobj = None
if os.path.exists(sj):
    s = np.array(json.load(open(sj))['stars']).reshape(-1, 4)/100; lst = radians(((6.697374558+.06570982441908*(9784.5-.0)+1.00273790935*12)*15+129.22) % 360); H_ = lst-np.radians(s[:, 0]); de, la = np.radians(s[:, 1]), radians(35.83)
    e = -np.cos(de)*np.sin(H_); n = np.sin(de)*cos(la)-np.cos(de)*np.cos(H_)*sin(la); u = np.sin(de)*sin(la)+np.cos(de)*np.cos(H_)*cos(la); P = Part('Stars', 'Star', AROUND)
    for d, m in zip(np.c_[e, n, u][u > .02]*15000, s[u > .02, 2]): t = Vector(d).to_track_quat('Z', 'Y').to_matrix(); q = 15000*.00052*10**(-.13*(m-3)); P.add([np.array(d)+np.array(t@Vector((cos(a)*q, sin(a)*q, 0))) for a in np.arange(5)/5*2*pi], [[0, 1, 2, 2], [0, 2, 3, 4]])
    starobj = P.done(False)
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 40000; cam.data.clip_start = .05
R_ = SC.render; R_.engine = 'BLENDER_EEVEE_NEXT'; SC.eevee.taa_render_samples = 16 if PV else 64; SC.eevee.use_raytracing = True; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'; SC.eevee.shadow_ray_count = 2
def mood(night):
    sky(*(((.030, .036, .066), (.004, .008, .024)) if night else ((.60, .72, .84), (.10, .25, .55)))); L_.energy = .035 if night else 4.2; L_.color = (.5, .6, 1) if night else (1, .92, .80); bg.inputs[1].default_value = .8 if night else .85; em = lambda n, v: setattr(MAT[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'], 'default_value', v)
    for l in spots: l.energy = 3600 if night else 0
    il.energy = 0 if night else 45
    [em(n, v if night else 0) for n, v in (('Window', 1.6), ('Lamp', 14), ('Lens', 18), ('Star', 6))]
    if starobj: starobj.hide_render = not night
def shot(n, p, t, lens, w, h):
    if PV and n not in PV: return
    t0 = time.time(); mood(n == 'night'); cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; k = .6 if PV else 1; R_.resolution_x, R_.resolution_y = int(w*k), int(h*k); R_.image_settings.file_format = 'JPEG'; R_.image_settings.quality = 74; R_.filepath = f'{OUT}/preview_{n}.jpg'; bpy.ops.render.render(write_still=True); print(n, round(time.time()-t0, 1), flush=True)
shot('day', (9.2, -15.4, 1.6), (-.15, 0, 4.95), 47, 1000, 1250); shot('night', (-6.8, -15.6, 1.3), (.2, 0, 5.75), 35, 1000, 1250); shot('window', (3.0, -7.6, 3.9), (.35, -.6, 5.35), 46, 1200, 1000); shot('top', (4.6, -5.4, 13.4), (0, .15, 8.6), 42, 1200, 900)
bpy.context.scene.render.filepath = '//'   # 내 컴퓨터의 경로를 파일에 남기지 않는다
for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'
if not PV: bpy.context.preferences.filepaths.save_version = 0; mood(False); outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/cheomseongdae.blend', compress=True)
