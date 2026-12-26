"""불상, 보살, 제자, 사람을 거리 함수로 빚어 메시로 바꾼다. 외부 모델을 쓰지 않는다.
키를 1로 두고 빚은 뒤 놓을 때 늘린다. 앞은 -y, x 는 보는 사람의 오른쪽."""
import numpy as np
A = lambda *v: np.array(v, 'f4')
N_ = lambda v: v/np.linalg.norm(v)

GOLD = (.86, .56, .17)
# ── 거리 함수 조각
def smin(a, b, k): h = np.maximum(k-np.abs(a-b), 0)/k; return np.minimum(a, b)-h*h*k*.25
def smax(a, b, k): return -smin(-a, -b, k)
def ell(P, c, r, R=None):
    q = P-A(*c); q = q@np.asarray(R, 'f4') if R is not None else q; r = A(*r); a = np.sqrt((q/r)**2 @ np.ones(3, 'f4')); b = np.sqrt((q/(r*r))**2 @ np.ones(3, 'f4')); return a*(a-1)/np.maximum(b, 1e-6)
def rc(P, a, b, ra, rb, sq=None):
    """굵기가 변하는 막대. sq=(축, 배율): 그 축 쪽으로 납작하게"""
    a, b = A(*a), A(*b); d = b-a; q = P-a; t = np.clip(q@d/(d@d), 0, 1); q = q-t[:, None]*d
    if sq: q = q*(1+(sq[1]-1)*np.abs(A(*sq[0])))
    return np.sqrt((q*q).sum(1))-(ra+(rb-ra)*t)
def tube(P, pts, rs, k=.004):
    d = None
    for i in range(len(pts)-1): e = rc(P, pts[i], pts[i+1], rs[i], rs[i+1]); d = e if d is None else smin(d, e, k)
    return d
def ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def ridge(ph, p=3.): return 1-np.abs(2*(ph-np.floor(ph))-1)**p              # 넓은 둔덕과 좁은 골
def bump(x, w): return np.exp(-(x/w)**2)
def rot(ax, deg): a = np.radians(deg); u = N_(np.array(ax, float)); K = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K

# ── 거리 함수 -> 메시 (surface nets). 거친 격자로 먼저 훑고 겉면 가까이만 잘게 계산한다
def mesh(f, lo, hi, h, chunk=400000):
    lo, hi = np.array(lo, float), np.array(hi, float); m = 4; n = (np.ceil((hi-lo)/h/m).astype(int)+1)*m; c = n//m
    ev = lambda P: np.concatenate([f(P[i:i+chunk]) for i in range(0, len(P), chunk)]).astype('f4')
    I = np.stack(np.meshgrid(*[np.arange(k) for k in c], indexing='ij'), -1).reshape(-1, 3); C = ev((lo+(I+.5)*m*h-.5*h).astype('f4')).reshape(c)
    V = np.repeat(np.repeat(np.repeat(C, m, 0), m, 1), m, 2); near = np.argwhere(np.abs(C) < m*h*1.55)
    o = np.stack(np.meshgrid(*[np.arange(m)]*3, indexing='ij'), -1).reshape(-1, 3); J = (near[:, None]*m+o).reshape(-1, 3); V[J[:, 0], J[:, 1], J[:, 2]] = ev((lo+J*h).astype('f4'))
    s = V < 0; cn = sum(s[a:n[0]-1+a, b:n[1]-1+b, d:n[2]-1+d].astype('i1') for a in (0, 1) for b in (0, 1) for d in (0, 1)); cell = np.argwhere((cn > 0) & (cn < 8)); acc = np.zeros((len(cell), 3)); k = np.zeros(len(cell))
    for ax in range(3):                                                            # 칸의 열두 모서리에서 겉면을 지나는 점의 평균
        o1, o2 = [i for i in range(3) if i != ax]
        for a in (0, 1):
            for b in (0, 1):
                p = cell.copy(); p[:, o1] += a; p[:, o2] += b; q = p.copy(); q[:, ax] += 1; u, v = V[tuple(p.T)], V[tuple(q.T)]; w = (u < 0) != (v < 0); t = np.where(w, u/np.where(w, u-v, 1), 0); x = p.astype(float); x[:, ax] += t; acc += x*w[:, None]; k += w
    pts = lo+acc/k[:, None]*h; idx = np.full(n, -1, 'i4'); idx[tuple(cell.T)] = np.arange(len(cell)); F = []
    for ax in range(3):
        o1, o2 = (ax+1) % 3, (ax+2) % 3; sl = [slice(1, n[i]-1) for i in range(3)]; a = s[tuple(sl)]; sl2 = list(sl); sl2[ax] = slice(2, n[ax]); b = s[tuple(sl2)]; e = np.argwhere(a != b)+1; ins = s[tuple(e.T)]
        e1, e2 = np.eye(3, dtype=int)[o1], np.eye(3, dtype=int)[o2]; Q = np.stack([idx[tuple((e-d).T)] for d in (e1+e2, e2, 0*e1, e1)], 1); Q[~ins] = Q[~ins][:, ::-1]; F.append(Q)
    F = np.concatenate(F); return pts, F[(F >= 0).all(1)]

# ══ 얼굴. 얼굴 반폭을 1로 둔 자리: 눈높이 z=0, 턱 -1.6
def brow(x): x = np.abs(x); return .19+.27*np.sin(np.pi*np.clip((x+.02)/1.10, 0, .999))**.75
def slit(x): x = np.abs(x); return -.085-.034*np.cos(2*np.pi*(x-.41)/.80)+.030*(x-.41)      # 반쯤 감은 눈의 선
def lipz(x): return -1.010+.010*np.cos(x*17)*np.exp(-(x/.16)**2)+.055*(np.abs(x)/.3)**2
def face(P, old=False, lean=1.):
    x, y, z = P.T; X = np.abs(x); Q = np.stack([X, y, z], 1)
    d = ell(P, (0, .12, .35), (1.0, 1.10, 1.22)); d = smin(d, ell(P, (0, -.10, -.45), (.90*lean, .86, 1.10)), .35); d = smin(d, ell(P, (0, -.62, -1.24), (.36, .34, .34)), .42); d = smin(d, ell(Q, (.43*lean, -.42, -.80), (.42, .44, .48)), .42)
    d = smax(d, -ell(Q, (.44, -1.22, .10), (.42, .36, .20)), .22)                                      # 눈 자리
    d = smin(d, ell(Q, (.42, -.70, -.03), (.33, .20, .17)), .07)                                       # 눈두덩
    no = rc(P, (0, -.86, .20), (0, -1.09, -.50), .085, .150); no = smin(no, ell(Q, (.135, -1.01, -.55), (.095, .13, .085)), .07); no = smin(no, ell(P, (0, -1.10, -.53), (.13, .14, .11)), .06); d = smin(d, no, .11)
    lip = smin(ell(Q, (.085, -.885, -.950), (.155, .115, .058)), ell(P, (0, -.875, -1.068), (.180, .125, .064)), .03); d = smin(d, lip, .045)
    fr = ss(-.25, -.55, y)
    br = np.where(X < 1.02, bump(z-brow(x), .060), 0)*ss(1.05, .85, X); d = d-fr*.030*br                                                                           # 눈썹 뼈
    m = ss(.10, .16, X)*ss(.80, .70, X); d = d+fr*m*(.045*bump(z-slit(x), .020)+.022*bump(z-slit(x)-.165+.10*(X-.42)**2, .018))
    d = d+fr*.022*bump(z-lipz(x), .026)*ss(.34, .20, X)+fr*.022*bump(X-.30, .05)*bump(z+.97, .06)+fr*.016*bump(x, .045)*ss(-.68, -.74, z)*ss(-.90, -.82, z)+fr*.016*bump(z+1.21+.10*x*x, .05)*ss(.35, .1, X)
    nl = X-(.20+.24*np.clip((-.52-z)/.45, 0, 1)); d = d+fr*(.030 if old else .008)*bump(nl, .05)*ss(-.50, -.60, z)*ss(-1.05, -.90, z)
    if old: d = d+fr*.018*sum(bump(z-q-.05*np.cos(x*4), .020) for q in (.55, .70, .86))*ss(.75, .5, X)+fr*.016*bump(x, .03)*ss(.1, .2, z)*ss(.5, .35, z)+fr*.02*sum(bump((X-.80)*s+(z+.02), .02) for s in (-.5, .1, .7))*ss(.74, .82, X)*ss(1.0, .92, X); d = d+.10*np.exp(-((X-.62)/.22)**2-((z+.62)/.20)**2)*fr*.6
    return d
def ears(P, big=1.):
    Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0]); r = rot((0, 0, 1), 18)@rot((0, 1, 0), 4); L = 1.12*big; e = ell(Q, (1.0, .16, -.10), (.085, .27, .50), r); rim = [(1.05, .02+.27*np.cos(t)*1.0+.13, -.02+.46*np.sin(t)) for t in np.linspace(-1.2, 2.9, 11)]
    e = smin(e, tube(Q, rim, [.052]*11), .03); e = smin(e, tube(Q, [(1.03, .15, -.42), (1.05, .10, -.78*L), (1.02, .07, -.98*L)], [.085, .100, .085]), .10); e = smax(e, -ell(Q, (1.14, .14, -.08), (.085, .15, .28), r), .04); return smax(e, -ell(Q, (1.05, .09, -.80*L), (.3, .022, .10)), .02)
def neck(P, rings=True):
    z = P[:, 2]; d = smin(rc(P, (0, .18, -.9), (0, .20, -2.0), .60, .66), rc(P, (0, .20, -2.0), (0, .62, -3.1), .66, .80), .2)
    if rings: d = d-.030*ridge((z+1.62)/.27, 2.2)*ss(-1.56, -1.64, z)*ss(-2.46, -2.40, z)
    return d
def hairline(P):
    x, y, z = P.T; X = np.abs(x); return np.where(y < .15, .60+.05*np.cos(x*3)-.62*ss(.62, 1.06, X)-.25*ss(-.35, .15, y), -.27-1.05*ss(.15, .55, y))
def fib(n): i = np.arange(n)+.5; p = np.arccos(1-2*i/n); t = np.pi*(1+5**.5)*i; return np.stack([np.cos(t)*np.sin(p), np.sin(t)*np.sin(p), np.cos(p)], 1)
def curls(P, step=.185):
    """나발: 소라 모양의 머리카락"""
    sk = lambda P: smin(ell(P, (0, .13, .40), (1.03, 1.14, 1.19)), ell(P, (0, .18, 1.22), (.72, .74, .56)), .34); d = smax(sk(P), hairline(P)-P[:, 2], .05)
    D = fib(1500); t = np.full(len(D), 2.6); O = A(0, .15, .55)
    for _ in range(40): t = t-sk((O+D*t[:, None]).astype('f4'))*.8
    S = (O+D*t[:, None]).astype('f4'); keep = []
    for i in np.argsort(-S[:, 2]):                                                                    # 고르게 솎는다
        if S[i, 2] > hairline(S[i:i+1])[0]+.03 and (not keep or np.min(((S[keep]-S[i])**2).sum(1)) > step*step): keep.append(i)
    S = S[keep]; out = np.empty(len(P), 'f4')
    for i in range(0, len(P), 40000): q = P[i:i+40000]; d2 = ((q[:, None]-S[None])**2).sum(2); j = d2.argmin(1); r = np.sqrt(d2[np.arange(len(q)), j]); out[i:i+40000] = r-.108-.014*np.cos(np.minimum(r, .11)*0+np.arctan2(q[:, 2]-S[j, 2], q[:, 0]-S[j, 0])+(q[:, 1])*22)
    return smin(d, out, .03)

# ══ 손. 손목이 원점, 손가락은 +z, 엄지는 +x, 손바닥은 -y 쪽. 손 길이 1
FIN = [(.165, .36, .36, 6), (.055, .39, .41, 1), (-.055, .375, .385, -3), (-.160, .335, .30, -8)]       # 검지..새끼: 뿌리 x, z, 길이, 벌어짐
def hand(P, curl=(10, 10, 10, 10), thumb=((.20, -.06, .16), (.31, -.10, .30), (.30, -.14, .43), (.27, -.16, .52)), fat=1., elbow=(0, 0, -.9), ra=(.150, .215)):
    d = ell(P, (0, 0, .20), (.215, .085, .235)); d = smin(d, ell(P, (.115, -.045, .13), (.10, .075, .15)), .06); d = smin(d, ell(P, (-.12, -.04, .16), (.085, .065, .17)), .05); d = smin(d, rc(P, (0, 0, .02), elbow, ra[0], ra[1]), .10); fs = None
    for (x, z, L, sp), c in zip(FIN, curl):
        c = c if isinstance(c, tuple) else (c, c*1.25, c*.8); p = A(x, .0, z-.06); a = 0; pts = [p]
        for l, k in zip((.10, .46, .32, .26), (0, *c)): a += np.radians(k); u = A(np.sin(np.radians(sp))*np.cos(a), -np.sin(a), np.cos(a)*np.cos(np.radians(sp))); p = p+u*l*L*(1 if l > .11 else 1.6); pts.append(p)
        e = tube(P, pts, [.056*fat, .055*fat, .051*fat, .046*fat, .036*fat], .012); fs = e if fs is None else smin(fs, e, .012)
    t = tube(P, thumb, [.075*fat, .062*fat, .054*fat, .040*fat], .015); return smin(smin(d, fs, .030), t, .030)
def frame(wrist, fingers, palm, s, mirror=False):
    """손을 놓는 틀. fingers: 손가락 방향, palm: 손바닥이 보는 쪽. mirror: 엄지가 반대쪽인 손"""
    z = N_(np.array(fingers, float)); y = -np.array(palm, float); y = N_(y-z*(y@z)); x = np.cross(y, z)*(-1 if mirror else 1); R = np.stack([x, y, z], 1); return np.array(wrist, float), R, s, mirror
def local(fr, p): w, R, s, m = fr; return tuple((np.array(p)-w)@R/s)
def place(V, F, fr): w, R, s, m = fr; return w+(V*s)@R.T, (F[:, ::-1] if m else F)
OPEN = ((.19, -.05, .14), (.33, -.05, .27), (.38, -.06, .41), (.39, -.07, .52))

# ══ 앉은 부처. 키 1, 바닥 z=0. mudra 'S': 오른손을 가슴 앞에 든 석가여래, 'A': 오른쪽 어깨를 드러내고 왼손을 든 아미타여래
HS, HZ = .0935, .832                                                                                   # 얼굴 반폭과 눈높이
def wob(P, f=1.): x, y, z = P.T*f; return np.sin(x*11+z*7+1.3)*.5+np.sin(z*17-x*5+y*9)*.3+np.sin(x*23+y*19+4)*.2     # 주름을 고르지 않게 흔드는 값
def seated_body(P):
    x, y, z = P.T; X = np.abs(x); Q = np.stack([X, y, z], 1); d = ell(P, (0, .01, .47), (.180, .110, .16)); d = smin(d, ell(P, (0, -.010, .29), (.150, .118, .17)), .09); d = smin(d, ell(P, (0, .02, .12), (.22, .16, .13)), .10); d = smin(d, rc(Q, (0, .012, .555), (.198, .012, .545), .070, .066), .08); d = smin(d, rc(Q, (0, .018, .650), (.16, .014, .585), .046, .046), .07); d = smin(d, ell(Q, (.080, -.074, .500), (.088, .040, .058)), .07); return d
def legs(P):
    Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0]); d = rc(Q, (.11, .02, .080), (.300, -.150, .078), .088, .080); d = smin(d, rc(P, (-.300, -.150, .084), (.07, -.262, .108), .078, .050), .03); d = smin(d, rc(P, (.300, -.150, .072), (-.09, -.262, .050), .076, .048), .02); d = smin(d, ell(P, (0, -.13, .050), (.28, .14, .08)), .03); d = smin(d, rc(P, (.03, -.262, .122), (.215, -.235, .140), .038, .026), .03); return d
def buddha(kind='S', h=.0036):
    S = kind == 'S'; m = 1 if S else -1                                                                # 든 손 쪽: S 는 -x, A 는 +x
    sh = lambda s: A(s*.216, .012, .540); el = {-1: A(-.262, -.050, .305), 1: A(.262, -.050, .305)}; up, dn = -m, m
    wr = {up: A(up*.160, -.215, .445) if S else A(up*.225, -.235, .425), dn: A(dn*.090, -.240, .215)}
    arm = lambda P, s: smin(rc(P, sh(s), el[s], .066, .054), rc(P, el[s], wr[s], .053, .034), .025)
    def robe(P):
        x, y, z = P.T; X = np.abs(x); bd = seated_body(P); lg = legs(P); aL, aR = arm(P, 1), arm(P, -1); nz = wob(P); front = ss(.02, -.03, y)
        u = x-(.142-.120*ss(.64, .36, z)-.02*np.sin((z-.30)*8)); ur = -x-(.150-.045*ss(.64, .36, z)); belly = .392+.55*x*x-.05*x        # u, ur: 왼쪽과 오른쪽 옷깃. 음수면 가슴이 드러난 쪽
        fan = np.arctan2(x-.17, .74-z)                                                                 # 왼 어깨에서 퍼지는 주름
        t = np.where(u > 0, .016+.012*ridge(fan/.105+.25*nz, 2.0)*(.55+.45*ss(-.5, .4, nz)), .008+.012*ridge((z+1.05*(x+.02)**2-.30*x)/.046+.22*nz, 1.8)*ss(.25, .33, z+.2*X))
        t = np.where((u <= 0) & (z > belly-.018), .0135, t); t = np.where((u <= 0) & (z < belly-.018) & (z > belly-.040), .0155, t); t = np.where(y > .03, .012+.009*ridge((x*.9+z*.9)/.07+.2*nz, 1.8), t)
        if S: t = np.where((ur > 0) & (y < .03), .016+.010*ridge(np.arctan2(-x-.10, .80-z)/.12+.25*nz, 2.0), t)
        r = bd-t; cut = np.minimum(np.where(S, -ur, .2), np.minimum(-u, z-belly)); cut = np.where(y > .045, -1, cut)
        if not S: cut = np.maximum(cut, np.minimum(np.minimum(-x-.02, z-(.44+.9*np.maximum(0, y+.02))), .05))               # 오른쪽 어깨와 등 위쪽을 드러낸다
        r = smax(r, cut*.8, .010)
        for s, d in ((1, aL), (-1, aR)):                               # 소매: 어깨에서 비스듬히 흘러 팔꿈치 안쪽으로 모이는 주름
            if not S and s == -1: continue
            hung = rc(P, el[s]+A(0, .012, 0), A(s*.252, -.02, .15), .056, .050, ((0, 1, 0), 1.2)); a = np.arctan2(z-.36, s*x-.12)+.9*y; q = a/.23+.35*nz; w = .012+.014*ridge(q, 1.7)*(.35+.65*ss(-.6, .5, nz+4*(.44-z)))
            e = smin(d, hung, .06)-w; e = smax(e, (P-el[s])@N_(wr[s]-el[s])-(.055 if s == up else .150), .012); r = smin(r, e, .026)
        # 무릎은 매끈하고, 발목이 겹친 가운데로 주름이 모인다
        c = np.hypot(x*.62, (z-.33)*1.0+.25*(y+.2)); w = .009+.014*ridge(c/.040+.30*nz, 1.8)*ss(.38, .20, X)*(.45+.55*ss(-.6, .4, nz))
        lap = ell(P, (.01, -.268, .012), (.17, .075, .050))-.010*ridge(np.arctan2(x-.01, .20-z)/.16+.2*nz, 1.8); r = smin(r, smin(lg-w, lap, .02), .028); r = smax(r, -z, .008)
        return r+(.006*bump(z-belly+.012, .005)+.006*bump(z-belly+.046, .005))*(u < 0)*front*(-1)
    out = [('Gold', *mesh(lambda P: np.minimum(robe(P), seated_body(P) if S else smin(seated_body(P), arm(P, -1), .04)), (-.42, -.38, -.02), (.42, .22, .70), h), GOLD, 17000)]
    # 손과 아래팔
    if S: fu = frame(wr[up], (-.02, -.10, 1), (.40, -1, 0), .150, False); cu, tu = (62, (38, 42, 25), 14, 10), ((.19, -.06, .14), (.27, -.15, .27), (.23, -.25, .36), (.15, -.30, .42))
    else: fu = frame(wr[up], (.10, -.25, 1), (-.15, -1, .1), .150, True); cu, tu = (14, (32, 38, 20), 20, 12), OPEN
    fd = frame(wr[dn], (-dn*1, -.14, .05), (.0, -.45, 1), .150, dn == 1); H = lambda c, t, fr, s: mesh(lambda P: hand(P, c, t, 1., local(fr, el[s])), (-.75, -.75, -1.45), (.75, .75, .92), .017)
    out += [('Gold', *place(*H(cu, tu, fu, up), fu), GOLD, 2200), ('Gold', *place(*H((20, (38, 34, 20), (24, 26, 15), 16), ((.19, -.06, .14), (.26, -.15, .27), (.22, -.24, .38), (.15, -.27, .45)), fd, dn), fd), GOLD, 2200)]; return out+head('curl', HS, (0, -.018, HZ), tris=8000)

def face_uv(tile, at, s):
    """얼굴 앞면을 얼굴 그림(가로 2 x 세로 2 칸)의 자리로 편다. 옆과 뒤는 바탕색만 있는 가장자리로 보낸다"""
    def f(V):
        q = (V-np.array(at))/s; x, y, z = q.T; k = (y < .05) & (np.abs(x) < 1.08); u = np.where(k, np.clip((x+1.1)/2.2, .01, .99), .01); v = np.clip((z+1.75)/2.7, .012, .985); return np.stack([(tile % 2+u)/2, (tile//2+v)/2], 1)
    return f
def paint_faces(px=512):
    """얼굴 그림 네 칸: 금빛 부처, 금빛 보살, 젊은 제자, 늙은 제자. 눈과 눈썹과 입술은 빚은 자리와 같은 식으로 칠한다"""
    im = np.zeros((px*2, px*2, 3)); x, z = np.meshgrid(np.linspace(-1.1, 1.1, px), np.linspace(-1.75, .95, px)); X = np.abs(x); aa = .012; band = lambda d, w: 1-ss(w-aa, w+aa, np.abs(d))
    for t, (skin, lip, old) in enumerate((((.86, .56, .17), (.30, .045, .025), 0), ((.86, .56, .17), (.30, .045, .025), 0), ((.80, .62, .50), (.50, .10, .07), 0), ((.66, .40, .28), (.40, .10, .08), 1))):
        C = np.tile(np.array(skin), (px, px, 1)); on = lambda m, c: C.__setitem__(slice(None), C*(1-m[..., None])+np.array(c)*m[..., None])
        if t > 1: on(.35*np.exp(-((X-.5)/.22)**2-((z+.55)/.2)**2), (.80, .34, .24)); on(.5*ss(.42, .62, z), (.42, .47, .45))                       # 볼의 붉은 기, 깎은 머리의 푸른 기
        e = z-slit(x); eye = ss(.14, .20, X)*ss(.72, .64, X); low = -.062+.36*(X-.43)**2; on(eye*ss(low-aa, low+aa, e)*(1-ss(-.004, .012, e)), (.56, .52, .42)); on(eye*ss(low-aa, low+aa, e)*(1-ss(-.004, .012, e))*(1-ss(.085, .105, np.abs(X-.42))), (.02, .014, .012)); on(ss(.10, .18, X)*ss(.80, .68, X)*band(e-.010, .017), (.05, .025, .018)); on(eye*.55*band(e-low, .006), (.10, .05, .03))
        on(ss(.10, .16, X)*ss(1.0, .72, X)*band(z-brow(x)-.040, .012+.020*ss(1.0, .4, X))*(.45 if old else .9), (.55, .55, .52) if old else (.045, .05, .05))
        up = ((X-.085)/.170)**2+((z+.952-.05*(X/.25)**2)/.062)**2; dn = (x/.185)**2+((z+1.066)/.066)**2; on(1-ss(.88, 1.08, np.minimum(up, dn)), lip); on(ss(.31, .22, X)*band(z-lipz(x), .009), np.array(lip)*.35)
        if t == 0: on(1-ss(.075, .090, np.hypot(x, z-.40)), (.86, .86, .82))
        if t == 0:                                                                                     # 수염 자리의 가는 선
            for sg in (-1, 1): on(.8*ss(.03, .06, X)*ss(.30, .2, X)*band(z+.86+.10*np.sin(X*11), .008)*(x*sg > 0), (.05, .16, .10))
        a, b = t//2, t % 2; im[a*px:(a+1)*px, b*px:(b+1)*px] = C
    return im[::-1]                                                                                    # 그림은 위에서 아래로
def head(hair, s, at, tile=0, old=False, h=.024, skin=(1, 1, 1), tris=9000):
    lo, hi = (-1.45, -1.55, -2.9), (1.45, 1.75, 2.2); mv = lambda V: np.array(at)+V*s; f = lambda P: smin(smin(face(P, old, .94 if old else 1.), neck(P, not old), .16), ears(P, 1. if hair != 'bald' else .82), .05); V, F = mesh(f, lo, hi, h); out = [('Face' if tile < 2 else 'Skin', mv(V), F, skin, tris, face_uv(tile, at, s))]
    if hair == 'curl':
        V, F = mesh(curls, (-1.4, -1.4, -1.2), (1.4, 1.65, 2.3), .030); out.append(('Paint', mv(V), F, (.010, .013, .020), 5200)); V, F = mesh(lambda P: ell(P, (0, -.80, 1.08), (.26, .17, .11)), (-.5, -1.2, .8), (.5, -.3, 1.4), .03); out.append(('Gold', mv(V), F, (.80, .42, .16), 200))
    return out

# ══ 선 보살. 키 1(보관 끝까지). 오른손을 들고 왼손을 배 앞에 둔다. 거울에 비춘 것이 반대쪽 보살이다
def crown(P):
    """보관: 꽃잎처럼 솟은 다섯 장의 판과 구멍, 구슬 띠, 귀 옆의 띠 장식. 얼굴 자리"""
    x, y, z = P.T; a = np.arctan2(x, -(y-.10)); R = 1.14+.10*ss(.7, 1.6, z); rad = np.hypot(x, (y-.10)*.92); k = a/(np.pi/5); w = np.abs(k-np.round(k))*2; top = 1.02+.70*(1-w**2.2)*(1-.18*np.minimum(np.abs(np.round(k)), 3)); d = smax(np.abs(rad-R)-.045, np.maximum(z-top, .56-z), .03)
    u = (k-np.round(k))*np.pi/5*R; d = smax(d, -(np.minimum(np.hypot(np.abs(u)-.15, z-.98)-.075, np.hypot(u, z-1.24)-.075)), .03)
    d = smin(d, np.hypot(np.hypot(u*1.2, z-.86), rad-R-.05)-.10, .04)
    for zz, q in ((.60, .055), (.74, .035)): d = smin(d, np.hypot(rad-1.17, z-zz)-q, .03)
    b = (a/(np.pi/26)); d = np.minimum(d, np.hypot((b-np.round(b))*np.pi/26*1.2, np.hypot(rad-1.22, z-.67))-.045)
    d = np.minimum(d, ell(P, (0, .12, 1.05), (.62, .66, .78)))                                         # 상투
    X = np.abs(x); Q = np.stack([X, y, z], 1); e = tube(Q, [(1.16, .02, .55), (1.42, -.02, .42), (1.50, -.02, .05), (1.36, -.02, -.28), (1.50, -.02, -.60)], [.10, .11, .10, .085, .05], .06); e = smin(e, tube(Q, [(1.42, -.02, .42), (1.64, -.02, .62), (1.62, -.02, .88)], [.09, .08, .03], .04), .04); e = smin(e, tube(Q, [(1.50, -.02, .05), (1.72, -.02, .10), (1.76, -.02, .34)], [.08, .06, .03], .04), .04); e = np.where(y > -.06, smax(e, np.abs(y+.02)-.06, .03), smax(e, np.abs(y+.02)-.06, .03)); return np.minimum(d, e)
def bodhi(h=.0032):
    s, ez = .078, .858; at = (0, -.012, ez); el = {-1: A(-.168, -.005, .505), 1: A(.168, -.005, .500)}; sh = lambda k: A(k*.125, .008, .672); wr = {-1: A(-.178, -.120, .620), 1: A(.062, -.128, .470)}
    arm = lambda P, k: smin(rc(P, sh(k), el[k], .040, .034), rc(P, el[k], wr[k], .032, .022), .02)
    def f(P):
        x, y, z = P.T; X = np.abs(x); Q = np.stack([X, y, z], 1); nz = wob(P, 1.6)
        b = ell(P, (0, .005, .610), (.118, .076, .115)); b = smin(b, ell(P, (0, -.006, .480), (.094, .070, .11)), .06); b = smin(b, rc(Q, (0, .008, .668), (.118, .008, .660), .044, .041), .05); b = smin(b, rc(Q, (0, .012, .725), (.09, .010, .685), .032, .030), .04); b = smin(b, ell(Q, (.052, -.050, .618), (.052, .030, .038)), .04)
        sk = smin(ell(P, (0, .0, .40), (.118, .086, .13)), rc(P, (0, .004, .40), (0, .004, .03), .100, .104, ((0, 1, 0), 1.30)), .06); sk = smin(sk, rc(Q, (.052, -.022, .40), (.050, -.026, .10), .066, .048), .05)
        ph = (z+3.2*(X-.052)**2)/.040+.25*nz; pv = x/.022+.3*nz; mid = bump(X, .022); w = .004+.011*ridge(ph, 1.8)*ss(.04, .14, z)*bump(X-.045, .042)*(1-mid)+.009*ridge(x/.030+.4*nz, 1.8)*ss(.072, .105, X)+.008*ridge(pv, 1.8)*np.maximum(mid*ss(.42, .36, z), ss(.13, .05, z)); sk = sk-w; sk = smax(sk, z-.492+1.2*x*x, .006)
        d = smin(np.minimum(b, sk), rc(P, (-.10, 0, .487), (.10, 0, .487), .012, .012)*0+9, .01); belt = np.abs(np.hypot(x, y*1.32)-.104)-.012; belt = np.hypot(np.maximum(belt, 0), np.maximum(np.abs(z-.482)-.012, 0))-.004; d = np.minimum(d, belt)
        sash = np.maximum(np.abs(x-.004*np.sin(z*40))-.014-.012*ss(.40, .14, z), np.abs(y+.104-.020*ss(.45, .1, z)*0)-.012)-.003*ridge(x/.013, 2); sash = smax(sash, np.maximum(z-.47, .10-z), .008); d = smin(d, sash, .006); d = smin(d, np.hypot(np.abs(x)-.016, np.hypot(z-.470, y+.108))-.014, .006)
        # 천의: 어깨에서 내려와 무릎 앞에 두 번 늘어지고 팔에 걸쳐 발치까지 흐른다
        for z0, hw, dp in ((.345, .118, .060), (.262, .112, .055)): zz = z0+(X/hw)**2*.10; dd = np.maximum(np.abs(z-zz)-.013, np.abs(np.hypot(x*.92, y*1.12)-.112)-.010)-.004-.003*ridge((z-zz)/.012, 2); d = smin(d, smax(dd, np.maximum(y+.0, X-hw), .01), .008)
        cape = rc(Q, (.07, .02, .715), (.140, .016, .665), .036, .044); cape = smin(cape, rc(Q, (.138, .012, .665), (.150, .016, .52), .044, .034), .03)-.004*ridge(np.arctan2(X-.05, .80-z)/.10+.25*nz, 1.8); cape = smax(cape, .050+.10*(.72-z)-X, .008); d = smin(d, cape, .008)
        fl = [(.172, .012, .52), (.186, .020, .40), (.172, .022, .28), (.184, .020, .16), (.170, .012, .02)]; rb = tube(Q*A(1, 1, 1), fl, [.026, .024, .027, .026, .032], .03); rb = smax(rb, np.abs(y-.016-.006*np.sin(z*46))-.012, .008)-.0035*ridge(X/.014+.5*np.sin(z*30), 2); d = np.minimum(d, rb)
        for k in (-1, 1): d = smin(d, arm(P, k), .012)
        for k in (-1, 1):                                                                              # 팔찌
            u = N_(wr[k]-el[k]); t = (P-wr[k])@u; rr = np.sqrt(np.maximum(((P-wr[k])**2).sum(1)-t*t, 0)); d = np.minimum(d, np.hypot(rr-.026, t+.012)-.0065)
        for r0, zc, q in ((.066, .672, .0055), (.082, .652, .0045)):                                   # 목걸이
            t = np.arctan2(x, .1); zz = zc-.030*np.cos(np.clip(x/r0, -1.4, 1.4)); n = d*0; d = np.minimum(d, np.where((X < r0*1.25) & (y < 0), np.hypot(np.minimum(np.abs(b), .05), z-zz)-q-.0022*np.cos(x*700), 9))
        d = np.minimum(d, np.where(y < 0, np.hypot(np.hypot(x, z-.606), np.minimum(np.abs(b), .05))-.012, 9))
        for k in (-1, 1): ft = rc(P, (k*.048, -.06, .012), (k*.060, -.130, .010), .026, .022); d = smin(d, ft, .01)
        return smax(d, -z, .005)
    out = [('Gold', *mesh(f, (-.26, -.19, -.01), (.26, .13, .76), h), GOLD, 11500)]
    fu = frame(wr[-1], (-.10, -.10, 1), (.35, -1, 0), .108, False); fd = frame(wr[1], (-.9, -.25, -.12), (0, -.5, 1), .108, True); H = lambda c, t, fr, k: mesh(lambda P: hand(P, c, t, .95, local(fr, el[k])), (-.75, -.75, -1.45), (.75, .75, .92), .022)
    out += [('Gold', *place(*H((14, (40, 44, 25), (30, 34, 20), 10), ((.19, -.06, .14), (.27, -.15, .27), (.23, -.24, .37), (.12, -.29, .44)), fu, -1), fu), GOLD, 1200), ('Gold', *place(*H((24, (36, 34, 20), 26, 18), OPEN, fd, 1), fd), GOLD, 1200)]
    out += head('crown', s, at, 1, h=.030, tris=4200); mv = lambda V: np.array(at)+V*s
    V, F = mesh(crown, (-1.95, -1.4, -.75), (1.95, 1.6, 1.95), .034); out.append(('Gold', mv(V), F, (.86, .52, .15), 5000)); V, F = mesh(lambda P: smax(ell(P, (0, .13, .36), (1.045, 1.12, 1.13)), hairline(P)-.12-P[:, 2], .04), (-1.3, -1.2, -1.3), (1.3, 1.5, 1.7), .06); out.append(('Paint', mv(V), F, (.012, .016, .022), 500)); return out

# ══ 두 손을 모은 제자. 키 1. old: 늙은 가섭, 아니면 젊은 아난
def monk(old=False, h=.0036):
    s, ez = .080, .872; at = (0, -.020-.016*old, ez-.012*old); wrs = lambda k: A(k*.016, -.142, .640); el = lambda k: A(k*.150, -.035, .560)
    def parts(P):
        x, y, z = P.T; X = np.abs(x); Q = np.stack([X, y, z], 1); nz = wob(P, 1.5); b = smin(ell(P, (0, .010, .640), (.118, .080, .13)), rc(Q, (0, .010, .715), (.112, .010, .700), .050, .046), .05); b = smin(b, rc(Q, (0, .014, .775), (.09, .012, .730), .036, .034), .05)
        body = smin(b, rc(P, (0, .006, .60), (0, .010, .045), .098, .118, ((0, 1, 0), 1.18)), .08); body = body-.004-.010*ridge(x/.034+.30*nz+.5*np.sin(z*7), 1.8)*ss(.62, .40, z); body = smax(body, .028-z, .01)
        under = rc(P, (0, .008, .20), (0, .008, .015), .104, .112, ((0, 1, 0), 1.2))-.006*ridge(x/.018, 1.8)
        sl = smin(rc(Q, (.112, .010, .700), el(1), .054, .056), rc(Q, el(1), (.040, -.120, .632), .056, .040), .04); bag = ell(Q, (.108, -.062, .455), (.046, .064, .19)); sl = smin(sl, bag, .05); sl = sl-.004-.010*ridge(np.arctan2(z-.66, X-.02)/.21+.35*nz+3*y, 1.7)*ss(.70, .60, z)*ss(.03, .10, np.hypot(X-.02, z-.66)); return body, under, sl
    red, blue, grey, dark = ((.26, .040, .026), (.050, .080, .24), (.20, .25, .31), (.10, .09, .10)) if not old else ((.30, .055, .030), (.055, .075, .20), (.22, .15, .095), (.10, .08, .07))
    # 옷은 빛깔마다 따로 빚어 경계가 또렷하다: 치마와 속옷, 붉은 장삼, 푸른 가사, 바깥 소매와 어깨, 깃
    lap = lambda P: P[:, 0]-.024+.30*np.maximum(0, P[:, 2]-.60)
    base = lambda P: smax(parts(P)[1], np.minimum(.010-P[:, 2], 9), .004); feet = lambda P: smax(rc(np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1), (.045, -.075, .012), (.052, -.125, .010), .026, .022), -P[:, 2], .004)
    inner = lambda P: parts(P)[0]; over = lambda P: smax(parts(P)[0]-.0050, np.maximum(-lap(P), .062-P[:, 2]), .003); trim = lambda P: np.maximum(np.maximum(np.abs(parts(P)[0]-.004)-.004, np.abs(lap(P))-.0085), np.maximum(P[:, 1], P[:, 2]-.78))
    def coat(P): b, u, sl = parts(P); x, y, z = P.T; X = np.abs(x); o = b-.0075; g = np.where(y < 0, .052+.02*ss(.70, .60, z)-X, np.where(z > .10, -1, 1)); g = np.maximum(g, .10-z); return smin(smax(o, g, .004), sl, .010)
    cuff = lambda P: smax(parts(P)[2]-.0030, P[:, 2]-.340+.4*(P[:, 1]+.06), .003); B = ((-.26, -.23, -.01), (.26, .16, .80)); out = [('Paint', *mesh(q, *B, h), c, n) for q, c, n in ((base, (.36, .35, .33), 900), (feet, dark, 500), (inner, red, 2400), (over, blue, 1600), (trim, (.45, .30, .10), 600), (coat, grey, 5000), (cuff, (.50, .45, .37), 700))]
    for k in (-1, 1):
        fr = frame(wrs(k), (-k*.02, -.10, 1), (-k, 0, 0), .105, k == -1); V, F = mesh(lambda P: hand(P, (3, 3, 4, 5), ((.17, -.05, .12), (.22, -.07, .24), (.17, -.07, .36), (.12, -.07, .44)), 1., local(fr, el(k)*A(.45, 1, 1))), (-.75, -.75, -1.45), (.75, .75, .92), .026); out.append(('Paint', *place(V, F, fr), (.80, .62, .50) if not old else (.62, .38, .27), 800))
    return out+head('bald', s, at, 3 if old else 2, old, h=.030, tris=4600)

def dragon(h=.030):
    """기둥머리에 꽂힌 용머리. 콧등이 -y, 목이 +y. 길이 약 1"""
    def f(P):
        X = np.abs(P[:, 0]); y, z = P[:, 1], P[:, 2]; Q = np.stack([X, y, z], 1); d = smin(ell(P, (0, .10, .10), (.23, .32, .22)), rc(P, (0, -.08, .10), (0, -.52, .13), .18, .135), .12); d = smin(d, ell(Q, (.075, -.62, .19), (.075, .08, .07)), .06); d = smin(d, rc(P, (0, .2, .02), (0, .85, -.03), .21, .20), .12)
        d = smin(d, tube(Q, [(.10, -.30, .02), (.13, -.55, .02), (.09, -.68, .10)], [.05, .05, .04]), .05); jaw = rc(P, (0, .02, -.13), (0, -.46, -.20), .13, .075); jaw = smin(jaw, ell(P, (0, -.54, -.15), (.07, .06, .06)), .05); d = smin(d, jaw, .04); d = smax(d, -ell(P, (0, -.40, -.035), (.20, .34, .060)), .02)
        tg = rc(P, (0, -.15, -.09), (0, -.56, -.055), .06, .035, ((0, 0, 1), 1.6)); d = np.minimum(d, tg)
        for t in np.linspace(-.58, -.22, 5): d = np.minimum(d, rc(Q, (.095+.02*(t+.6), t, .035), (.095+.02*(t+.6), t, -.055), .024, .005))
        d = smin(d, ell(Q, (.150, -.17, .235), (.075, .085, .075)), .03); d = smin(d, tube(Q, [(.06, -.27, .29), (.15, -.20, .345), (.25, -.03, .33)], [.035, .045, .02]), .03); d = np.minimum(d, tube(Q, [(.10, .10, .28), (.13, .32, .42), (.17, .50, .58), (.16, .72, .64)], [.055, .045, .035, .012])); d = np.minimum(d, tube(Q, [(.15, .34, .44), (.24, .42, .50)], [.028, .01])); d = smin(d, tube(Q, [(.22, .06, .16), (.38, .18, .22), (.44, .32, .30)], [.05, .06, .015]), .04)
        for a in (.10, -.03, -.16): d = smin(d, tube(Q, [(.19, .20, a), (.31, .38, a-.03), (.29, .58, a+.05), (.36, .72, a+.02)], [.05, .045, .035, .01]), .03)
        return np.minimum(d, tube(Q, [(.10, -.62, .10), (.24, -.66, .16), (.32, -.56, .30)], [.018, .015, .008]))
    V, F = mesh(f, (-.52, -.80, -.40), (.52, .92, .74), h)
    def col(V): X = np.abs(V[:, 0]); y, z = V[:, 1], V[:, 2]; C = np.tile(np.array((.50, .46, .36)), (len(V), 1)); C[(y > .18) & (z < .30)] = (.12, .24, .18); C[(y > .30) & (z > .33)] = (.46, .30, .10); C[(y < -.08) & (np.abs(z+.05) < .05)] = (.38, .06, .04); C[((X-.17)**2+(y+.225)**2+(z-.245)**2) < .0032] = (.02, .02, .02); return C
    return [('Paint', V, F, col, 1800)]
