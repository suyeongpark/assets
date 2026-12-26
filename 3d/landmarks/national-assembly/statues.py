# ── 앞마당의 조형물. 실제 자리에 있는 현대 조각은 저작권이 있어 옮기지 않고, 자리와 크기만 맞춰 새로 디자인했다
#    분수: 물결이 감아 올라 무궁화로 피는 조형. 계단 옆: 책과 새싹을 둘러싼 사람들. 앞마당: 조선 시대 해태를 바탕으로 한 돌 해태
# assembly.py 안에서 실행한다(MAT, SC, FAST, bmesh, Vector 등을 그대로 쓴다)
from mathutils import Matrix
unit = lambda v: v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9); mix = lambda a, b, t: a+(b-a)*t; ease = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))
class Cast:
    """곡면을 모아 청동 메시 하나로. 면마다 재질 번호를 둔다(0 녹이 앉은 청동, 1 닦아 낸 청동)"""
    def __init__(s): s.v, s.f, s.m, s.n = [], [], [], 0
    def add(s, v, f, m=0): s.v.append(np.asarray(v, float)); s.f += [[i+s.n for i in q] for q in f]; s.m += [m]*len(f); s.n += len(v)
    def grid(s, P, m=0, wrap=False, flip=False):
        a, b = P.shape[:2]; I = np.arange(a*b).reshape(a, b); J = np.concatenate([I, I[:, :1]], 1) if wrap else I
        q = np.stack([J[:-1, :-1], J[1:, :-1], J[1:, 1:], J[:-1, 1:]], -1).reshape(-1, 4); s.add(P.reshape(-1, 3), (q[:, ::-1] if flip else q).tolist(), m)
    def sheet(s, P, T, front=0, back=0, relief=0.):
        """두께가 있는 얇은 판. P (길이, 너비, 3), T 두께의 반(가장자리에서 0). relief 는 앞면의 결"""
        N = unit(np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1))); T = T[..., None]; r = np.asarray(relief)[..., None] if np.ndim(relief) else relief
        s.grid(P+N*(T+r), front); s.grid(P-N*T+N*r, back, flip=True)
    def tube(s, C, R, seg=12, m=0, twist=0., lobe=0, amp=0.):
        """점 C를 잇는 관. lobe 개의 골이 twist 만큼 감아 돈다"""
        C = np.asarray(C, float); n = len(C); R = np.broadcast_to(R, n); D = unit(np.gradient(C, axis=0)); u = np.cross(D[0], (0, 0, 1) if abs(D[0][2]) < .9 else (1, 0, 0)); out = []
        for i in range(n): u = unit(u-D[i]*np.dot(u, D[i])); w = np.cross(D[i], u); a = np.arange(seg)/seg*2*pi; k = R[i]*(1+amp*np.cos(lobe*a+twist*i/(n-1))); out.append(C[i]+np.outer(np.cos(a)*k, u)+np.outer(np.sin(a)*k, w))
        s.grid(np.array(out), m, True, True)
    def ball(s, c, r, m=0, sub=1):
        b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1.); b.verts.index_update(); s.add([(np.array(v.co)*r+c) for v in b.verts], [[v.index for v in f.verts] for f in b.faces], m); b.free()
    def mesh(s, name):
        me = bpy.data.meshes.new(name); me.from_pydata(np.concatenate(s.v).tolist(), [], s.f); me.materials.append(MAT['Bronze']); me.materials.append(MAT['BronzeBright']); me.polygons.foreach_set('material_index', s.m); me.polygons.foreach_set('use_smooth', [True]*len(s.f)); me.update(); return me
def frame(o, d, spin=0.):
    """원점 o, 위 방향 d 인 좌표계. 점 배열을 옮기는 함수"""
    d = unit(np.asarray(d, float)); u = unit(np.cross((0, 1, 0) if abs(d[1]) < .9 else (1, 0, 0), d)); w = np.cross(d, u); c, k = cos(spin), sin(spin); B = np.array([u*c+w*k, w*c-u*k, d]); return lambda P: np.asarray(P) @ B+np.asarray(o)
def bez(p, n=16):
    p = np.asarray(p, float); t = np.linspace(0, 1, n)[:, None]; return (1-t)**3*p[0]+3*t*(1-t)**2*p[1]+3*t*t*(1-t)*p[2]+t**3*p[3]
Q = .6 if FAST else 1.
def bloom(g, o, d, R, spin=0., cup=1., nu=16, nv=15, dots=30):
    """무궁화 한 송이: 한 쪽이 옆 꽃잎에 덮이는 다섯 장, 가운데의 꽃술대, 꽃받침"""
    F = frame(o, d, spin); nu, nv = max(6, int(nu*Q)), max(7, int(nv*Q)//2*2+1); s = np.linspace(0, 1, nu)[:, None]; v = np.linspace(-1, 1, nv)[None]
    el = mix(1.28, .16, s**.75)*cup; dr = np.cos(el); dz = np.sin(el); r = np.cumsum(dr, 0)/nu; z = np.cumsum(dz, 0)/nu; r, z = r-r[0], z-z[0]
    for i in range(5):
        w = .115+.62*s**.8*(1-.30*s**4); rr = .07+r*(1-.17*np.abs(v)**2.4*s)*1.06; zz = z*(1-.10*v*v*s)+.11*v*s+.045*s**3*np.sin(v*6.5+i*1.9)*np.abs(v)**.5-.06*s**3; a = v*w*(1-.10*s**6)
        ang = i*2*pi/5+a/np.maximum(.30, .55+.45*s)*.92; P = np.stack([rr*np.cos(ang), rr*np.sin(ang), zz], -1)*R
        edge = (1-np.abs(v)**6)**.5*np.minimum(1, (1-s)*9)**.5; vein = .0085*R*np.cos(v*w/.62*np.pi*7)*ease(.08, .4, s)*(1-ease(.75, 1, s))*edge*(1-v**4); g.sheet(F(P), .022*R*edge+0*vein, 0, 0, vein)
    for i in range(5):                                         # 꽃받침
        a0 = (i+.5)*2*pi/5; t = np.linspace(0, 1, 7)[:, None]; q = np.linspace(-1, 1, 7)[None]; w = .15*np.sin(np.pi*np.minimum(1, t*.85+.15))**.8*(1-t**3); rr = .05+.36*t; P = np.stack([rr*cos(a0)-w*q*sin(a0), rr*sin(a0)+w*q*cos(a0), -.10+.30*t**1.4-.05*q*q], -1)*R; g.sheet(F(P), .018*R*(1-q**4)**.5*(1-t)**.4)
    k = np.linspace(0, 1, 9); g.tube(F(np.stack([.03*np.sin(k*3), 0*k, -.12+k*.80], -1)*R), R*np.interp(k, [0, .12, .3, .9, 1], [.10, .13, .075, .045, .012]), 10, 1)
    for i in range(int(dots*Q)): t = i/(dots*Q); a = i*2.39996; q = .085+.055*sin(pi*min(1, t*1.15)); g.ball(F(np.array([q*cos(a)+.03*sin((.3+.62*t)*3), q*sin(a), .16+.46*t])*R), .030*R, 1, 1 if R > .9 else 0)
    for i in range(5): a = i*2*pi/5; g.ball(F(np.array([.055*cos(a), .055*sin(a), .70])*R), .032*R, 1)
def bud(g, o, d, R, spin=0.):
    """감긴 봉오리와 꽃받침"""
    F = frame(o, d, spin); n = int(15*Q); k = np.linspace(0, 1, n); a = np.arange(20)/20*2*pi; r = np.interp(k, np.linspace(0, 1, 9), [.02, .30, .42, .45, .42, .35, .24, .12, .0])
    P = np.array([[(ri*(1+.09*cos(5*(q-2.6*ki)))*cos(q), ri*(1+.09*cos(5*(q-2.6*ki)))*sin(q), ki*1.45) for q in a] for ki, ri in zip(k, r)])*R; g.grid(F(P), 0, True, True)
    for i in range(5): a0 = (i+.5)*2*pi/5; t = np.linspace(0, 1, 8)[:, None]; q = np.linspace(-1, 1, 7)[None]; w = .26*np.sin(np.pi*np.minimum(1, t*.8+.2))**.7; rr = np.interp(t, [0, .3, .7, 1], [.05, .45, .50, .66]); P = np.stack([rr*cos(a0)-w*q*sin(a0), rr*sin(a0)+w*q*cos(a0), .95*t**1.3-.02+0*q], -1)*R; g.sheet(F(P), .035*R*(1-q**4)**.5*(1-t)**.4)
def leaf(g, o, d, up, L, W, curl=.5):
    """가장자리에 얕은 톱니가 있는 잎. d 방향으로 뻗으며 끝이 처진다"""
    d, up = unit(np.asarray(d, float)), np.asarray(up, float); side = unit(np.cross(d, up)); up = np.cross(side, d); n, m = int(14*Q), int(9*Q)//2*2+1; t = np.linspace(0, 1, n)[:, None]; v = np.linspace(-1, 1, m)[None]
    w = W*np.sin(np.pi*t**.72)**.85*(1+.07*np.abs(np.sin(t*24)))+.012*L; P = np.asarray(o)+t[..., None]*L*d+(v*w)[..., None]*side+((.22*np.abs(v)*w)-curl*L*t*t*.6+.12*L*np.sin(t*np.pi))[..., None]*up
    ribs = .010*L*np.cos((t*9-np.abs(v)*2.2)*np.pi)*np.sin(np.pi*t)*(1-v**6)*np.abs(v)**.4+.016*L*np.exp(-(v/.10)**2)*np.sin(np.pi*t); g.sheet(P, .016*L*(1-v**6)**.5*np.sin(np.pi*np.clip(t, .02, 1))**.4, 0, 0, ribs)
def wave(g, turns, a0, R0, R1, z0, z1, W, tip=1., curl=.42, bright=1, roll=0.):
    """바닥에서 말린 물마루로 시작해 가운데를 감아 오르는 물결 한 줄기"""
    n, m = int(52*Q), int(13*Q)//2*2+1; t = np.linspace(0, 1, n); a = a0+turns*2*pi*t**.88; r = mix(R0, R1, ease(0, .60, t))+tip*.55*ease(.80, 1, t)**1.6; z = mix(z0, z1, t**1.12)
    C = np.stack([r*np.cos(a), r*np.sin(a), z], -1); rad = np.stack([np.cos(a), np.sin(a), 0*a], -1); up = rad
    if roll:                                                   # 끝이 소용돌이처럼 말린다
        k = int(n*.46); e = rad[k]; d0 = unit(C[k]-C[k-1]); d0 = unit(d0-e*np.dot(d0, e)); q = (np.arange(k, n)-k)/(n-1-k); an = q*2*pi*1.25; st_ = roll*(1-.80*q**.8)/.556/(n-k); C[k:] = C[k]+np.cumsum((np.cos(an)[:, None]*d0+np.sin(an)[:, None]*e)*st_[:, None], 0); up = rad.copy(); up[k:] = np.cos(an)[:, None]*e-np.sin(an)[:, None]*d0
    D = unit(np.gradient(C, axis=0)); S = unit(np.cross(up, D)); N = np.cross(D, S)      # S: 띠의 너비 방향(위쪽), N: 안쪽/바깥쪽
    w = W*np.interp(t, [0, .06, .25, .55, .82, 1], [.35, .8, 1, .72, .55, .02] if not roll else [.35, .8, 1, .90, .62, .34]); v = np.linspace(-1, 1, m); P = C[:, None]+(w[:, None]*v)[..., None]*S[:, None]-(w[:, None]*.34*(1-v*v))[..., None]*(-up[:, None])      # 바깥으로 볼록한 띠
    top = ease(.55, 1, v)*ease(.0, .10, t)[:, None]*(1-ease(.45, .8, t))[:, None]; P += (top*w[:, None]*curl)[..., None]*(up[:, None]*1.25-S[:, None]*.25)      # 위쪽 가장자리가 물마루처럼 밖으로 넘어온다
    ed = (1-np.abs(v)**5)**.5*np.minimum(1, np.minimum(t, 1-t)*16)[:, None]**.5; ridge = W*.040*np.cos(v*np.pi*3.5+1.2*np.sin(t[:, None]*9))*ed*(1-v**4)
    g.sheet(P, W*.085*ed, 0, bright, ridge)
def ripple(g, R, z, k=1., seg=72):
    """퍼져 나가는 물결 모양의 받침"""
    p = np.linspace(0, 1, int(40*Q)); a = np.arange(seg)/seg*2*pi; r = R*(1-p)+.01; h = z*(ease(0, .10, p))*(1+.0*p)+.075*k*np.sin(p*26)*ease(.04, .16, p)*(1-ease(.75, 1, p))+.22*k*p
    g.grid(np.array([[(ri*(1+.045*cos(5*q+pi_*7))*cos(q), ri*(1+.045*cos(5*q+pi_*7))*sin(q), hi) for q in a] for ri, hi, pi_ in zip(r, h, p)]), 0, True, True)
def fountain_piece():
    """물결이 감아 올라 무궁화로 핀다. 높이 약 5.4"""
    g = Cast(); ripple(g, 1.92, .30)
    for i in range(4): wave(g, 1.02, i*2*pi/4-.4, 1.46, .30, .40, 4.02+.14*(i % 2), .335, .72)
    for i in range(5): wave(g, .42, i*2*pi/5+.25, 1.70, 1.10, .30, 1.35+.55*((i*2) % 5)/4, .20, 0, .6, 1, 1.75)
    k = np.linspace(0, 1, 20); g.tube(np.stack([.06*np.sin(k*5), -.30*ease(.6, 1, k), .4+k*3.75], -1), np.interp(k, [0, .3, 1], [.34, .22, .16]), 15, 0, 9, 5, .12)
    top = np.array([.02, -.34, 4.18]); bloom(g, top, (.10, -.62, .78), 1.34, .3, .92, 20, 17, 40)
    for az, z0, z1, rr, R, sp in ((2.35, 1.5, 2.75, 1.04, .66, .2), (.35, 1.9, 3.35, 1.00, .54, .8), (-2.2, 1.2, 2.10, 1.20, .50, 1.2)):
        c, s_ = cos(az), sin(az); tip = np.array([rr*c, rr*s_, z1]); st = bez([(.12*c, .12*s_, z0-.35), (.45*c, .45*s_, z0-.1), (.85*rr*c, .85*rr*s_, z1-.75), tip-np.array([c, s_, .75])*.03], 14); g.tube(st, np.linspace(.085, .055, 14), 8); bloom(g, tip, (c, s_, .62), R, sp, 1., 11, 11, 16)
        for q, L in ((-.9, .62), (.8, .52)): leaf(g, st[7], (cos(az+q), sin(az+q), .35), (0, 0, 1), L, L*.36)
    for az, z1, rr, R in ((-.75, 2.62, .98, .24), (1.30, 2.05, 1.18, .21), (3.35, 3.35, .86, .22)):
        c, s_ = cos(az), sin(az); tip = np.array([rr*c, rr*s_, z1]); g.tube(bez([(.12*c, .12*s_, z1-1.25), (.4*c, .4*s_, z1-1.), (.9*rr*c, .9*rr*s_, z1-.6), tip], 12), np.linspace(.07, .045, 12), 8); bud(g, tip-np.array([0, 0, .02]), (c*.45, s_*.45, 1), R); leaf(g, tip-np.array([c*.12, s_*.12, .42]), (cos(az+.9), sin(az+.9), .2), (0, 0, 1), .46, .16)
    return g.mesh('WaveBloom')
def spray():
    """물막 안쪽의 작은 물결과 봉오리"""
    g = Cast(); wave(g, .62, 1.2, .46, .16, .05, 1.05, .20, 0, .3, 1, .95); wave(g, .55, 1.2+2.1, .46, .18, .05, .80, .17, 0, .3, 1, .80); wave(g, .50, 1.2+4.2, .46, .18, .05, .62, .15, 0, .3, 1, .68); g.tube(bez([(0, 0, 0), (0, 0, .35), (.02, -.06, .6), (0, -.10, .88)], 10), np.linspace(.09, .05, 10), 8); bud(g, (0, -.10, .86), (0, -.3, 1), .24); return g.mesh('WaveBud')
def rosette():
    """물이 나오는 구멍의 꽃 장식. 앞(-y)을 본다"""
    g = Cast(); bloom(g, (0, .06, 0), (0, -1, .12), .36, .3, .72, 9, 9, 10); return g.mesh('SpoutBloom')
def person(g, x, y, H, face, lean=.10, bow=.07, wide=1., turn=0.):
    """안이 비어 있는 얇은 곡면 하나로 세운 사람. 어깨에서 모이고 끝이 고개처럼 숙인다"""
    n, m = int(38*Q), int(25*Q)//2*2+1; t = np.linspace(0, 1, n)**.85; w = H*wide*np.interp(t, [0, .08, .32, .60, .73, .79, .835, .865, .90, .94, .975, 1], [.150, .132, .100, .106, .114, .100, .050, .036, .058, .070, .052, .0]); k = np.convolve(np.pad(w, 2, 'edge'), [.1, .2, .4, .2, .1], 'valid'); k[-1] = 0; w = k; w[-1] = .004*H
    A = np.interp(t, [0, .6, .8, .9, 1], [1.30, 1.45, 1.65, 1.95, 1.9]); th = np.linspace(-1, 1, m); f = face+turn*(1-t); off = H*(lean*t**1.7+bow*ease(.78, 1, t)); z = H*(t-.035*ease(.86, 1, t))
    phi = A[:, None]*th; fold = (np.cos(phi*5.2+t[:, None]*3.2+x*3)*.5+np.cos(phi*8.3-t[:, None]*2.1+y*5)*.32)*ease(0, .12, 1-np.abs(th))*(1-ease(.66, .84, t))[:, None]*(1-.55*t[:, None]); R = w[:, None]*(1+.15*fold); fl = 1+.16*np.abs(th)**3*(1-ease(.5, .8, t))[:, None]      # 옷주름과 앞섶
    dx = -np.cos(phi)*R+w[:, None]*.30; dy = np.sin(phi)*R*fl*np.interp(t, [0, .8, .88, 1], [1.18, 1.22, 1.0, .95])[:, None]; cf, sf = np.cos(f)[:, None], np.sin(f)[:, None]; off = off[:, None]
    P = np.stack([x+(dx+off)*cf-dy*sf, y+(dx+off)*sf+dy*cf, np.broadcast_to(z[:, None], dx.shape)+H*.018*np.cos(phi*2)*(1-ease(0, .1, t))[:, None]*0], -1); T = H*.0085*(1-np.abs(th)**8)[None]**.5*np.minimum(1, (1-t)*18)[:, None]**.5; g.sheet(P, np.broadcast_to(T, P.shape[:2]), 0, 1)
def gathering():
    """책과 새싹을 둘러싼 사람들. 키와 숙인 정도가 저마다 다르다. 높이 약 5.5, 앞(-y)이 열려 있다"""
    g = Cast(); n = 88                                        # 낮은 언덕: 층층이 어긋난 물결 같은 땅
    for k, (rx, ry, h0, h1) in enumerate(((3.25, 1.95, 0, .16), (2.95, 1.72, .14, .29), (2.62, 1.48, .27, .41))):
        a = np.arange(n)/n*2*pi; e = 1+.03*np.sin(a*3+k*2.1)+.02*np.sin(a*5+k); P = np.array([[(rx*e[i]*q*cos(a[i]), ry*e[i]*q*sin(a[i]), z) for i in range(n)] for q, z in ((1, h0), (1, h1-.03), (.988, h1), (.02, h1+.015))]); g.grid(P, 0, True, True)
    c = np.array([.05, -.42]); z0 = .40
    for x, y, H, w in ((-.62, .95, 5.05, 1.), (.66, .88, 4.55, 1.), (-1.72, .58, 4.15, 1.), (1.72, .50, 3.72, 1.), (.05, .52, 3.55, .95), (-2.28, -.26, 3.05, 1.02), (2.26, -.30, 2.75, 1.02), (-1.20, -.10, 2.35, 1.05), (1.26, -.08, 2.05, 1.08)):
        d = c-np.array([x, y]); k0 = len(g.v); person(g, x, y, H, atan2(d[1], d[0]), .055+.03*abs(x)/2, .05+.012*(5-H), w, .16*np.sign(x))
        for q in g.v[k0:]: q[:, 2] += z0
    g.tube([(c[0], c[1], z) for z in np.linspace(.38, .98, 7)], np.interp(np.arange(7), [0, 1, 5, 6], [.46, .34, .30, .40]), 25, 0, 2.2, 5, .10)      # 책을 받치는 기둥
    for s_ in (-1, 1):                                         # 펼친 책: 한 쪽에 세 겹
        for k in range(3):
            t = np.linspace(0, 1, 15)[:, None]; v = np.linspace(-1, 1, 9)[None]; W = .80-.05*k; x = c[0]+s_*t*W; zz = 1.02+.055*k+(.24-.03*k)*np.sin(np.pi*np.minimum(1, t*1.05)**.62)*(1-t*.45)+.05*t; y = c[1]+v*(.50-.012*k)*(1-.03*t); P = np.stack([x*np.ones_like(v), y*np.ones_like(t), zz*np.ones_like(v)+.03*v*v*t], -1); T = .017*(1-v**8)**.5*np.minimum(1, (1-t)*14)**.5; T = np.broadcast_to(T, P.shape[:2]); g.sheet(P if s_ > 0 else P[:, ::-1], T, 0 if k < 2 else 1, 0)
    st = bez([(c[0], c[1], 1.08), (c[0]+.05, c[1], 1.5), (c[0]-.10, c[1]-.02, 1.9), (c[0]+.02, c[1]-.05, 2.32)], 16); g.tube(st, np.linspace(.060, .036, 16), 9, 1)      # 책에서 돋은 새싹
    for i, d, L in ((13, (.9, -.25, .75), .86), (13, (-.9, -.15, .85), .78), (7, (.6, -.6, .5), .42), (8, (-.7, .2, .5), .40)): leaf(g, st[i], d, (0, 0, 1), L, L*.34, .55)
    bud(g, st[-1]-np.array([0, 0, .02]), (.05, -.1, 1), .13); return g.mesh('Gathering')
def haetae():
    """조선 시대 해태를 바탕으로 한 돌조각: 앉은 자세, 둥근 비늘, 곱슬 갈기, 방울. +x를 보고 앉아 고개를 관람객(-y) 쪽으로 돌린다. 3d/landmarks/gyeongbokgung/kit.py의 해태를 다듬었다"""
    b = bmesh.new()
    def e(c, r, rz=0., sub=3, ry=0.):
        q = bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1.); M = Matrix.Translation(c) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Diagonal((*np.broadcast_to(r, 3), 1)); [setattr(v, 'co', M @ v.co) for v in q['verts']]
    def rope(pts, r0, r1, n=14, sub=2):
        P = np.asarray(pts, float); q = np.linspace(0, len(P)-1, 40); P = np.stack([np.convolve(np.pad(np.interp(q, range(len(P)), P[:, j]), 6, 'edge'), np.ones(13)/13, 'valid') for j in range(3)], 1); i = np.linspace(0, len(P)-1, n); [e([float(np.interp(k, range(len(P)), P[:, j])) for j in range(3)], mix(r0, r1, k/(len(P)-1)), 0, sub) for k in i]
    e((-.60, 0, .62), (.56, .54, .60)); e((-.30, 0, .92), (.62, .47, .46), 0, 3, -.45); e((.10, 0, 1.12), (.50, .46, .52)); e((.40, 0, 1.24), (.36, .42, .46)); e((.40, 0, .92), (.24, .34, .36))      # 엉덩이, 등, 가슴
    for s in (1, -1):
        e((-.46, s*.45, .52), (.50, .19, .46)); e((-.16, s*.52, .15), (.42, .17, .14)); rope([(.48, s*.32, 1.12), (.55, s*.34, .66), (.56, s*.33, .22)], .215, .165, 10, 3); e((.68, s*.33, .13), (.29, .205, .15))      # 뒷다리, 곧게 세운 앞다리
        for x0, y0 in ((.92, .33), (.22, .52)): [e((x0-.03*abs(k), s*y0+.105*k, .10), (.085, .055, .105), 0, 2) for k in (-1, 0, 1)]      # 발가락
        for k in range(3): rope([(.40-.03*k, s*(.50-.02*k), 1.14-.17*k), (.26-.03*k, s*.56, 1.20-.17*k), (.12-.02*k, s*.545, 1.12-.15*k), (.02, s*.52, 1.18-.15*k)], .060, .030, 12)      # 어깨의 불꽃 털
        for k in range(26): t = k/25*4.6*pi/2; q = .235*(1-t/(4.6*pi/2)*.82); e((-.46+q*cos(t+2.6), s*(.635-.10*(q/.235)**2), .60+q*sin(t+2.6)), .040, 0, 1)      # 뒷다리의 소용돌이
    H = Vector((.66, -.13, 1.76)); a = -.88; R = lambda x, y, z: (H.x+x*cos(a)-y*sin(a), H.y+x*sin(a)+y*cos(a), H.z+z)
    e(R(-.05, 0, .03), (.40, .43, .37), a); e(R(.20, 0, -.06), (.29, .38, .19), a); e(R(.15, 0, -.32), (.27, .31, .085), a); e(R(.02, 0, -.22), (.24, .30, .2), a)      # 머리, 윗입, 아래턱
    e(R(.46, 0, .035), (.095, .115, .080), a); [e(R(.475, s*.105, .000), (.068, .062, .055), a, 2) for s in (1, -1)]      # 주먹코
    for k in range(17): t = k/16*2-1; e(R(.455-.23*t*t, .37*t, -.135+.085*t*t), (.058, .052, .048), a, 1); e(R(.40-.21*t*t, .33*t, -.30+.085*t*t), (.052, .05, .040), a, 1)      # 도톰한 입술
    for k in range(10): t = (k+.5)/10*2-1; e(R(.415-.21*t*t, .33*t, -.212+.075*t*t), (.032, .030, .048), a, 1)      # 가지런한 이
    for s in (1, -1):
        e(R(.395, s*.235, -.215), (.040, .040, .090), a, 2); e(R(.285, s*.195, .185), (.150, .140, .135), a, 3); e(R(.425, s*.215, .195), (.030, .058, .058), a, 2)      # 송곳니, 부리부리한 눈
        rope([R(.31, s*.045, .30), R(.25, s*.19, .385), R(.12, s*.34, .36), R(-.04, s*.47, .45)], .068, .045, 14); rope([R(-.02, s*.40, .13), R(-.10, s*.50, .12), R(-.17, s*.52, .01), R(-.12, s*.47, -.12)], .095, .055, 9)      # 치켜 올라간 눈썹, 귀
        rope([R(.36, s*.36, -.10), R(.24, s*.45, -.02), R(.12, s*.46, -.12)], .045, .030, 8)      # 볼수염
    e(R(.02, 0, .40), (.15, .12, .10), a, 2); rope([R(.0, 0, .42), R(-.10, 0, .52), R(-.24, 0, .52)], .085, .045, 8)      # 정수리의 짧은 뿔
    for i in range(6):                                         # 곱슬 갈기: 뒤통수를 따라 줄지어 말린 털
        for j in range(9): t = -.55+j/8*(pi+1.1); u = .06+.105*i; c = R(-.12-u, cos(t)*(.455-.030*i), sin(t)*(.40-.012*i)-.02-.035*i); e(c, .074-.002*i, 0, 2)
    for k in range(27): t = (k/26*2-1)*2.35; e((.36+.47*cos(t), .47*sin(t), 1.33-.14*cos(t)), .040, 0, 1)      # 목줄과 방울
    e((.845, 0, 1.075), .115, 0, 3); e((.845, 0, 1.075), (.128, .128, .022), 0, 3)
    for s0, r0 in ((0, 1.), (.42, .8), (-.42, .8)): rope([(-1.04, s0*.35, .34), (-1.20, s0*.55, .72), (-1.17, s0*.72, 1.10), (-1.00, s0*.62, 1.36), (-.86, s0*.48, 1.33)], .150*r0, .070*r0, 30)      # 세 갈래로 말려 올라간 꼬리
    for k in range(9): t = k/8; e((-.84+t*.96, 0, 1.10+.50*t**.8), (.095, .060, .085), 0, 2)      # 등줄기
    me = bpy.data.meshes.new('h'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('h', me); SC.collection.objects.link(o); q = o.modifiers.new('r', 'REMESH'); q.mode = 'VOXEL'; q.voxel_size = .030 if FAST else .0175; q = o.modifiers.new('s', 'SMOOTH'); q.iterations = 3; q.factor = .5
    m0 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = m0; n = len(m0.vertices); V, N = np.empty(n*3), np.empty(n*3); m0.vertices.foreach_get('co', V); m0.vertices.foreach_get('normal', N); V, N = V.reshape(-1, 3), N.reshape(-1, 3)
    x, y, z = V.T; su, sv = .150, .118; j0 = np.round(z/sv); sh = .5*(j0 % 2); i0 = np.round(x/su-sh); d = np.hypot((x/su-sh-i0)*su, (z/sv-j0)*sv+.012); body = ease(-1.0, -.92, x)*ease(.18, .02, x)*ease(.30, .42, z)*ease(.12, .24, np.abs(y))*ease(1.62, 1.50, z)*(np.hypot(x+.46, z-.60) > .30)      # 몸통의 둥근 비늘
    V += N*(body*(.026*np.maximum(0, 1-(d/.078)**4)-.006))[:, None]; V[:, 2] = np.maximum(V[:, 2], 0); m0.vertices.foreach_set('co', V.ravel()); q = o.modifiers.new('d', 'DECIMATE'); T = sum(len(p.vertices)-2 for p in m0.polygons); q.ratio = min(1, (9000 if FAST else 18000)/T); m0.update()
    out = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); out.name = 'Haetae'; out.materials.clear(); out.materials.append(MAT['Haetae']); out.polygons.foreach_set('use_smooth', [True]*len(out.polygons)); return out
