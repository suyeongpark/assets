"""나무를 깎은 조각: 전라좌수영 귀선의 용머리와 그 아래 귀신 머리, 통제영 귀선의 거북 머리, 배꼬리.
귀선도설에 적힌 크기(길이 4척 3촌, 너비 3척)와 1795년 목판 그림의 자세만 따르고 얼굴은 이 모델을 위해 새로 지었다. 현대 복원선의 조각은 본뜨지 않았다.
모양은 부드럽게 이어 붙인 덩어리들의 거리 함수로 적고, 격자에서 겉면을 뽑는다."""
from kit import *
# ── 거리 함수. P는 (n, 3), 좌우가 같은 것은 z의 절댓값으로 한 번만 적는다
def smin(a, b, k): h = np.clip(.5+.5*(b-a)/k, 0, 1); return b+(a-b)*h-k*h*(1-h)
def ell(P, c, r, rot=None):
    q = P-A3(c)
    if rot is not None: a = rot; q = np.stack([q[:, 0]*cos(a)+q[:, 1]*sin(a), -q[:, 0]*sin(a)+q[:, 1]*cos(a), q[:, 2]], 1)
    r = A3(r); k0 = np.linalg.norm(q/r, axis=1); k1 = np.linalg.norm(q/(r*r), axis=1); return k0*(k0-1)/np.maximum(k1, 1e-9)
def cap(P, a, b, ra, rb):
    a, b = A3(a), A3(b); d = b-a; t = np.clip((P-a)@d/(d@d), 0, 1); return np.linalg.norm(P-a-t[:, None]*d, axis=1)-(ra+(rb-ra)*t)
def chain(P, pts, k=.03):
    """점마다 [x, y, z, 반지름]"""
    d = None
    for a, b in zip(pts[:-1], pts[1:]): c = cap(P, a[:3], b[:3], a[3], b[3]); d = c if d is None else smin(d, c, k)
    return d
def curl(c, r, a0, a1, w0, w1, n=9, nz=(0, 0, 1), tz=0.):
    """안으로 말리는 소용돌이"""
    T = np.linspace(0, 1, n); return [(c[0]+r*(1-.72*t)*cos(a0+(a1-a0)*t), c[1]+r*(1-.72*t)*sin(a0+(a1-a0)*t), c[2]+tz*t, w0+(w1-w0)*t) for t in T]
def volute(Q, c, r, t, turn=1.6, dr=1, a0=0., ax=0):
    """소용돌이를 새긴 둥근 조각(귀면 무늬 기와의 구름 갈기처럼). ax 0: 옆을 본다, 1: 앞을 본다"""
    q = Q-A3(c); x, y = (q[:, 0], q[:, 1]) if ax == 0 else (q[:, 2], q[:, 1]); k = np.hypot(x, y)/r; ph = np.arctan2(y, x)*dr+a0-2*pi*turn*k; e = ell(Q, c, (r, r, t) if ax == 0 else (t, r, r)); return e-.20*t*np.cos(ph)*ss(1.15, .75, k)-.10*t*ss(.30, .05, k)
def lock(Q, pts, k=.02):
    """불꽃처럼 뻗은 갈기 한 가닥. 길이를 따라 골이 진다"""
    d = A3(pts[-1][:2])-A3(pts[0][:2]); d = d/np.hypot(*d); return chain(Q, pts, k)-.007*np.sin((Q[:, 1]*d[0]-Q[:, 0]*d[1])*2*pi*24)
def nets(f, lo, hi, h):
    """거리 함수의 0인 겉면을 격자에서 뽑는다(surface nets). 면은 바깥에서 볼 때 반시계 방향"""
    lo, hi = A3(lo), A3(hi); n = np.ceil((hi-lo)/h).astype(int)+1; ax = [lo[i]+h*np.arange(n[i]) for i in range(3)]; k = 5; cx = [a[::k] for a in ax]; g = np.stack(np.meshgrid(*cx, indexing='ij'), -1); cd = f(g.reshape(-1, 3)).reshape(g.shape[:3])       # 성긴 격자로 먼저 겉면 가까운 곳을 찾는다
    ix = [np.minimum(np.round(np.arange(n[i])/k).astype(int), len(cx[i])-1) for i in range(3)]; D = cd[np.ix_(*ix)]; near = np.argwhere(np.abs(D) < h*k*2.0); D[tuple(near.T)] = f(np.stack([ax[i][near[:, i]] for i in range(3)], 1)); S = D < 0
    m = np.zeros(n-1); c = np.zeros((*(n-1), 3)); off = np.array([(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]); I = [slice(0, -1), slice(1, None)]; at = lambda A, o: A[I[o[0]], I[o[1]], I[o[2]]]
    for a in range(8):
        for b in range(a+1, 8):
            if abs(off[a]-off[b]).sum() != 1: continue
            da, db = at(D, off[a]), at(D, off[b]); x = at(S, off[a]) != at(S, off[b]); t = np.where(x, da/np.where(x, da-db, 1), 0); m += x; c += x[..., None]*(off[a]+(off[b]-off[a])*t[..., None])
    act = m > 0; idx = -np.ones(act.shape, int); idx[act] = np.arange(act.sum()); V = lo+h*(np.argwhere(act)+c[act]/m[act][:, None]); F = []
    for a in range(3):
        u, v = (a+1) % 3, (a+2) % 3; s0 = [slice(None)]*3; s1 = [slice(None)]*3; s0[a] = slice(0, -1); s1[a] = slice(1, None); A, B = S[tuple(s0)], S[tuple(s1)]; E = np.argwhere(A != B); E = E[(E[:, u] > 0) & (E[:, v] > 0) & (E[:, u] < n[u]-1) & (E[:, v] < n[v]-1)]; fl = A[tuple(E.T)]
        g = lambda du, dv: idx[tuple((E-np.eye(3, dtype=int)[u]*du-np.eye(3, dtype=int)[v]*dv).T)]; q = np.stack([g(0, 0), g(1, 0), g(1, 1), g(0, 1)], 1); F.append(np.where(fl[:, None], q, q[:, ::-1]))
    F = np.concatenate(F)
    for _ in range(2):          # 겉면에 바짝 붙인다
        e = h*.3; d = f(V); g = np.stack([f(V+np.eye(3)[i]*e)-f(V-np.eye(3)[i]*e) for i in range(3)], 1)/(2*e); V = V-np.clip(d, -h, h)[:, None]*g/np.maximum((g*g).sum(1), .3)[:, None]
    return V, F
def carve(part, parts, lo, hi, h, m='paint', move=None):
    """parts: [(거리 함수, 섞는 폭, 빛깔 또는 빛깔 함수, 'cut'이면 파낸다)]"""
    M = lambda P: np.stack([P[:, 0], P[:, 1], np.abs(P[:, 2])], 1)
    def f(P):
        Q = M(P); d = None
        for g, k, c, *op in parts: e = g(Q); d = e if d is None else (-smin(-d, e, k) if op else smin(d, e, k))
        return d
    import hashlib, os     # 오래 걸리는 계산이라 결과를 담아 두고, 이 파일이 바뀌지 않았으면 다시 쓴다
    key = f'{os.path.dirname(os.path.abspath(__file__))}/__pycache__/carve_{part.name}_{hashlib.md5(open(__file__, "rb").read()).hexdigest()[:10]}.npz'
    if os.path.exists(key): z = np.load(key); V, F, col = z['V'], z['F'], z['col']; part.add(m, V if move is None else move(V), F, np.stack([V[:, 0], V[:, 1]+V[:, 2]*.6], 1), None, col, True); return
    V, F = nets(f, lo, hi, h); Q = M(V); best = np.full(len(V), 9.); col = np.zeros((len(V), 3))
    for g, k, c, *op in parts:
        e = np.abs(g(Q)) if op else g(Q); w = e < best-(0 if op else .002); cc = c(Q) if callable(c) else np.broadcast_to(A3(c), (len(V), 3)); col[w] = cc[w]; best[w] = e[w]
    for _ in range(2): a = np.zeros((len(V), 3)); n = np.zeros(len(V)); [(np.add.at(a, F[:, i], col[F[:, (i+1) % 4]]), np.add.at(n, F[:, i], 1)) for i in range(4)]; col = col*.5+a/np.maximum(n, 1)[:, None]*.5       # 빛깔의 톱니를 고른다
    os.makedirs(os.path.dirname(key), exist_ok=True); np.savez_compressed(key, V=V, F=F, col=col)
    N = V if move is None else move(V); part.add(m, N, F, np.stack([V[:, 0], V[:, 1]+V[:, 2]*.6], 1), None, col, True)
# 빛깔: 단청의 광물 안료. 뇌록(녹), 석간주(붉은 갈색), 황토, 호분(흰색), 먹
GREEN, DEEP, RED, OCHRE, WHITE, INK, BLUE = (.115, .200, .130), (.050, .105, .080), (.270, .055, .032), (.42, .270, .085), (.62, .58, .48), (.022, .020, .020), (.050, .110, .165)
def dragon():
    """용머리와 목. 원점은 머리뼈 가운데"""
    p = Part('Head_A'); P = []; add = lambda g, k, c, *o: P.append((g, k, c, *o)); neck = [(-1.55, -1.60, 0, .34), (-1.15, -1.38, 0, .33), (-.82, -1.02, 0, .315), (-.70, -.62, 0, .30), (-.52, -.26, 0, .28), (-.28, -.04, 0, .27)]
    NP = A3([q[:3] for q in neck]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(NP, axis=0), axis=1))]
    def along(Q):       # 목을 따라간 길이와 앞뒤
        s = np.zeros(len(Q)); b = np.full(len(Q), 9.); f = np.zeros(len(Q))
        for i in range(5): d = NP[i+1]-NP[i]; t = np.clip((Q-NP[i])@d/(d@d), 0, 1); q = Q-NP[i]-t[:, None]*d; r = np.linalg.norm(q, axis=1); w = r < b; b[w] = r[w]; s[w] = (L[i]+t*(L[i+1]-L[i]))[w]; n = unit(np.array([d[1], -d[0], 0])); f[w] = (q@n/np.maximum(r, 1e-6))[w]
        return s, f
    def body(Q):
        s, f = along(Q); d = chain(Q, neck, .10); belly = ss(.55, .72, f); fr = (s*8.2) % 1; ridge = .030*np.sin(np.pi*np.clip(fr*1.15, 0, 1))**.6
        a = np.arctan2(np.abs(Q[:, 2]), -f*np.linalg.norm(Q, axis=1)*0-f*.3)*3.2; row = np.floor(s*9.5); u = (a+.5*(row % 2)) % 1-.5; v = (s*9.5) % 1; sc = .016*np.clip(1-((u*1.9)**2+(v-.1)**2*1.15), 0, 1)**.7; return d-belly*ridge-(1-belly)*sc
    def bcol(Q): s, f = along(Q); b = ss(.58, .70, f)[:, None]; fr = (s*8.2) % 1; row = (s*9.5) % 1; c = A3(OCHRE)*(.55+.6*np.clip(fr*1.4, 0, 1))[:, None]; g = A3(GREEN)*(1.25-.75*row)[:, None]; return g*(1-b)+c*b
    add(body, .05, bcol)
    add(lambda Q: ell(Q, (-.10, .05, 0), (.40, .29, .345)), .10, GREEN)
    add(lambda Q: ell(Q, (.30, .035, 0), (.44, .165, .255), .10), .10, GREEN)
    add(lambda Q: chain(Q, [(-.12, .28, 0, .045), (.10, .30, 0, .05), (.34, .22, 0, .045), (.52, .20, 0, .045)], .04), .05, OCHRE)                     # 콧등
    for i in range(4): add(lambda Q, i=i: cap(Q, (.18+.10*i, .215-.008*i, .0), (.20+.10*i, .16-.008*i, .15), .026, .020), .025, DEEP)                    # 콧잔등의 주름
    add(lambda Q: ell(Q, (.665, .155, .105), (.125, .105, .115)), .05, GREEN); add(lambda Q: chain(Q, curl((.60, .150, .215), .088, -.6, 5.2, .034, .020), .012), .012, RED)     # 콧방울과 말린 콧수염 뿌리
    add(lambda Q: ell(Q, (.765, .150, .115), (.055, .040, .045)), .015, INK, 'cut')
    add(lambda Q: ell(Q, (.36, -.185, 0), (.62, .120, .215), -.16), .03, RED, 'cut'); add(lambda Q: ell(Q, (.80, -.19, 0), (.34, .165, .30), -.2), .03, RED, 'cut')                                   # 벌어진 입
    jaw = lambda Q: smin(ell(Q, (.22, -.345, 0), (.46, .095, .225), -.22), ell(Q, (.57, -.415, 0), (.13, .085, .16), 0), .06)
    add(jaw, .05, GREEN); add(lambda Q: ell(Q, (.30, -.275, 0), (.42, .050, .150), -.22), .02, RED, 'cut')
    lip = [(.70, .010, .13, .034), (.62, -.045, .215, .036), (.46, -.050, .262, .038), (.28, -.090, .285, .040), (.10, -.150, .305, .042), (-.03, -.225, .315, .044)]
    add(lambda Q: chain(Q, lip, .03), .02, RED); add(lambda Q: chain(Q, [(-.03, -.225, .315, .044), (.12, -.275, .265, .036), (.32, -.335, .232, .034), (.50, -.375, .175, .034), (.655, -.385, .075, .034), (.665, -.385, 0, .034)], .03), .02, RED)
    add(lambda Q: chain(Q, curl((-.13, -.235, .335), .105, .4, -5.4, .040, .022), .015), .02, DEEP)                                                     # 입꼬리의 소용돌이
    add(lambda Q: chain(Q, [(.0, -.265, 0, .070), (.25, -.300, 0, .080), (.45, -.300, 0, .070), (.60, -.215, 0, .050), (.655, -.135, 0, .026)], .04), .015, (.38, .10, .07))      # 혀
    tooth = lambda x, y, z, dy, r: (lambda Q: cap(Q, (x, y, z), (x+.012, y+dy, z*.985), r, r*.25))
    for x, y, z, l, r in ((.625, -.055, .165, -.135, .034), (.70, -.02, .075, -.070, .024), (.53, -.075, .222, -.062, .022), (.43, -.078, .240, -.060, .022), (.33, -.105, .255, -.055, .022), (.23, -.13, .268, -.052, .022)): add(tooth(x, y, z, l, r), .008, WHITE)
    for x, y, z, l, r in ((.575, -.365, .125, .125, .032), (.63, -.375, .045, .065, .022), (.47, -.355, .178, .060, .021), (.37, -.330, .208, .056, .021), (.27, -.305, .228, .052, .021)): add(tooth(x, y, z, l, r), .008, WHITE)
    eye = A3([.150, .205, .235]); look = unit(A3([.62, .10, .78]))
    def ecol(Q): a = unit(Q-eye)@look; return np.where((a > .80)[:, None], A3(INK), np.where((a > .52)[:, None], A3((.42, .16, .035)), A3(WHITE)))
    add(lambda Q: ell(Q, eye, (.100, .100, .092)), .012, ecol); add(lambda Q: chain(Q, [(.275, .160, .235, .024), (.245, .262, .275, .034), (.140, .318, .292, .040), (.020, .285, .305, .036), (-.01, .190, .312, .026)], .02), .02, INK); add(lambda Q: chain(Q, [(.265, .145, .255, .024), (.160, .095, .310, .026), (.03, .130, .325, .024)], .02), .02, RED)     # 눈과 눈두덩
    for i, (x, y, z, r) in enumerate(((.235, .330, .262, .058), (.135, .392, .290, .074), (-.005, .420, .315, .082), (-.145, .395, .335, .074))): add(lambda Q, x=x, y=y, z=z, r=r: volute(Q, (x, y, z), r, .052, 1.3, -1, 1.), .022, BLUE if i % 2 else INK)      # 구름처럼 말린 눈썹
    add(lambda Q: smin(ell(Q, (-.335, .175, .400), (.165, .075, .035), -.35), ell(Q, (-.44, .235, .430), (.09, .035, .022), -.5), .04), .03, GREEN); add(lambda Q: ell(Q, (-.330, .172, .432), (.105, .036, .020), -.35), .012, RED, 'cut')                      # 귀
    add(lambda Q: chain(Q, [(-.10, .300, .130, .062), (-.24, .430, .160, .054), (-.42, .530, .190, .046), (-.60, .590, .235, .036), (-.76, .690, .270, .018)], .03), .03, OCHRE); add(lambda Q: chain(Q, [(-.36, .500, .180, .040), (-.40, .640, .225, .030), (-.36, .760, .250, .014)], .02), .02, OCHRE)       # 뿔
    for i, (x, y, z, r) in enumerate(((-.40, .345, .250, .115), (-.50, .175, .315, .125), (-.47, -.02, .335, .125), (-.40, -.21, .335, .120), (-.24, -.36, .290, .095))):      # 뺨 뒤로 넘긴 갈기: 소용돌이와 뒤로 뻗은 가닥
        c = (BLUE, RED, DEEP, RED, BLUE)[i]; add(lambda Q, x=x, y=y, z=z, r=r: volute(Q, (x, y, z), r, .075, 1.6, 1, i), .03, c)
        add(lambda Q, x=x, y=y, z=z, r=r: lock(Q, [(x-.04, y+r*.55, z, .062), (x-.20, y+r*.55+.02, z+.03, .055), (x-.33, y+r*.75+.06, z+.05, .038), (x-.42, y+r+.13, z+.055, .012)]), .03, c)
        add(lambda Q, x=x, y=y, z=z, r=r: lock(Q, [(x-.05, y-r*.35, z, .050), (x-.17, y-r*.35-.01, z+.02, .044), (x-.27, y-r*.15+.02, z+.035, .012)]), .03, c)
    for i in range(6): t = i/5; q = [-.42-.50*t, .22-.66*t]; c = BLUE if i % 2 else RED; add(lambda Q, q=q: lock(Q, [(q[0]+.06, q[1]-.05, 0, .085), (q[0]-.10, q[1]+.06, 0, .070), (q[0]-.21, q[1]+.20, 0, .045), (q[0]-.25, q[1]+.34, 0, .012)]), .04, c)      # 목덜미의 갈기
    for i in range(4): add(lambda Q, i=i: lock(Q, [(.50-.15*i, -.43+.02*i, .03+.065*i, .048), (.52-.15*i, -.54+.02*i, .03+.07*i, .042), (.47-.15*i, -.66+.02*i, .03+.075*i, .026), (.40-.15*i, -.73+.02*i, .03+.08*i, .008)]), .025, BLUE)        # 수염
    O = A3([10.98, 5.02, 0]); carve(p, P, (-1.75, -2.0, -.62), (.90, .90, .62), .0145, move=lambda V: V+O)
    for sg in (1, -1): T = np.linspace(0, 1, 22); p.tube('iron', [O+A3([.62+.16*sin(t*2.6)-.42*t*t, .10-.34*sin(t*2.3)+.10*t, .20+.52*t])*(1, 1, sg) for t in T], .013-.009*T, 7, .8)       # 쇠로 만든 긴 수염
    return p, O+A3([.66, -.20, 0])
def ghost():
    """뱃머리 판자에 새긴 귀신 머리. 액운을 막는 귀면 무늬 기와처럼 눈을 부라리고 이를 드러낸다"""
    p = Part('Ghost'); P = []; add = lambda g, k, c, *o: P.append((g, k, c, *o))
    add(lambda Q: ell(Q, (0, 0, 0), (.17, .46, .50)), .05, RED); add(lambda Q: ell(Q, (.16, -.01, 0), (.155, .100, .125)), .05, RED); add(lambda Q: chain(Q, curl((.17, -.02, .145), .065, 1.2, 6.4, .030, .018, 8), .01), .02, OCHRE)
    eye = A3([.155, .160, .200])
    def ecol(Q): a = unit(Q-eye)@unit(A3([.95, -.05, .15])); return np.where((a > .84)[:, None], A3(INK), A3(WHITE))
    add(lambda Q: ell(Q, eye, (.090, .098, .105)), .012, ecol); add(lambda Q: chain(Q, [(.20, .060, .110, .024), (.215, .055, .230, .024), (.16, .100, .325, .024)], .02), .02, INK)
    for i, (y, z, r) in enumerate(((.300, .095, .070), (.340, .215, .088), (.295, .350, .080))): add(lambda Q, y=y, z=z, r=r: volute(Q, (.150-.03*i, y, z), r, .060, 1.4, 1, 2., 1), .025, INK if i % 2 else BLUE)
    for y in (.10, .17, .24): add(lambda Q, y=y: cap(Q, (.165, y, 0), (.150, y+.03, .075), .026, .014), .02, DEEP)
    add(lambda Q: ell(Q, (.215, -.225, 0), (.11, .080, .270)), .02, INK, 'cut'); lip = [(.200, -.130, 0, .030), (.200, -.135, .16, .032), (.165, -.170, .285, .032), (.120, -.245, .325, .032), (.155, -.320, .240, .032), (.180, -.340, .12, .030), (.185, -.345, 0, .030)]; add(lambda Q: chain(Q, lip, .02), .02, OCHRE)
    for z in (.045, .120): add(lambda Q, z=z: ell(Q, (.165, -.180, z), (.030, .050, .034)), .006, WHITE); add(lambda Q, z=z: ell(Q, (.160, -.290, z), (.028, .040, .034)), .006, WHITE)
    add(lambda Q: cap(Q, (.190, -.150, .215), (.215, -.300, .200), .036, .010), .008, WHITE); add(lambda Q: cap(Q, (.175, -.320, .185), (.215, -.185, .165), .026, .008), .008, WHITE)
    add(lambda Q: chain(Q, [(.06, .360, .170, .060), (.10, .500, .235, .046), (.09, .610, .330, .018)], .02), .03, OCHRE)
    for i, (y, z, r) in enumerate(((.42, .405, .100), (.20, .475, .115), (-.03, .500, .120), (-.25, .455, .115), (-.43, .330, .100))): c = (BLUE, GREEN, OCHRE, GREEN, BLUE)[i]; add(lambda Q, y=y, z=z, r=r: volute(Q, (.055, y, z), r, .075, 1.6, 1, 0., 1), .03, c); add(lambda Q, y=y, z=z, r=r: lock(Q[:, [2, 1, 0]], [(z+.03, y+r*.5, .03, .055), (z+.14, y+r*.7+.02, .02, .040), (z+.20, y+r*.9+.10, .01, .010)]), .03, c)
    from hull import bowpt
    c = bowpt(.66, 0); d = bowpt(.86, 0)-bowpt(.46, 0); a = np.arctan2(d[0], d[1]); O = c+A3([.05, 0, 0])
    carve(p, P, (-.10, -.60, -.80), (.40, .72, .80), .0135, move=lambda V: np.stack([O[0]+V[:, 0]*cos(a)+V[:, 1]*sin(a)-.30*V[:, 2]**2, O[1]-V[:, 0]*sin(a)+V[:, 1]*cos(a), V[:, 2]], 1)); return p
def turtle():
    """통제영 귀선의 거북 머리. 앞벽 위로 곧게 내민다"""
    p = Part('Head_B'); P = []; add = lambda g, k, c, *o: P.append((g, k, c, *o))
    def skin(Q): a = np.arctan2(np.abs(Q[:, 2]), Q[:, 1]+.05); row = np.floor(Q[:, 0]*9); u = (a*3.0+.5*(row % 2)) % 1-.5; v = (Q[:, 0]*9) % 1; return .014*np.clip(1-(u*1.8)**2-(v-.3)**2*1.6, 0, 1)**.7
    add(lambda Q: chain(Q, [(-1.25, -.18, 0, .33), (-.80, -.10, 0, .33), (-.35, .0, 0, .31)], .1)-skin(Q)*ss(-.25, -.05, Q[:, 1]), .05, lambda Q: np.where((Q[:, 1] < -.18)[:, None], A3(OCHRE), A3(GREEN)*(1.25-.7*((Q[:, 0]*9) % 1))[:, None]))
    add(lambda Q: ell(Q, (-.05, .06, 0), (.42, .30, .40)), .10, GREEN); add(lambda Q: ell(Q, (.30, .03, 0), (.36, .19, .31)), .10, GREEN); add(lambda Q: ell(Q, (.60, .02, 0), (.13, .15, .17)), .06, DEEP)
    add(lambda Q: ell(Q, (.44, -.165, 0), (.50, .085, .270), -.10), .02, RED, 'cut'); add(lambda Q: ell(Q, (.20, -.270, 0), (.44, .105, .300), -.12), .05, GREEN); add(lambda Q: ell(Q, (.34, -.215, 0), (.40, .060, .200), -.12), .02, RED, 'cut')
    add(lambda Q: chain(Q, [(.69, -.03, .06, .030), (.60, -.090, .185, .032), (.40, -.100, .275, .034), (.16, -.125, .325, .036), (.00, -.170, .345, .038), (.15, -.235, .305, .032), (.40, -.285, .225, .030), (.60, -.310, .080, .030), (.61, -.310, 0, .030)], .02), .02, OCHRE)
    add(lambda Q: chain(Q, [(.05, -.23, 0, .07), (.35, -.255, 0, .075), (.55, -.235, 0, .045)], .04), .015, (.38, .10, .07)); add(lambda Q: ell(Q, (.715, .085, .060), (.040, .026, .030)), .01, INK, 'cut')
    eye = A3([.185, .165, .275]); look = unit(A3([.55, .15, .82]))
    def ecol(Q): a = unit(Q-eye)@look; return np.where((a > .78)[:, None], A3(INK), np.where((a > .5)[:, None], A3((.42, .16, .035)), A3(WHITE)))
    add(lambda Q: ell(Q, eye, (.085, .085, .075)), .012, ecol); add(lambda Q: chain(Q, [(.30, .150, .265, .022), (.255, .245, .280, .030), (.150, .275, .300, .034), (.055, .215, .330, .026)], .02), .02, DEEP); add(lambda Q: chain(Q, [(.28, .105, .290, .020), (.175, .070, .340, .022), (.07, .110, .352, .020)], .02), .02, RED)
    for i in range(5): add(lambda Q, i=i: ell(Q, (.24-.16*i, .285+.055*(i in (1, 2, 3)), 0), (.075, .040, .060)), .02, OCHRE)
    for x, z in ((.62, .115), (.50, .205), (.38, .250), (.26, .285)): add(lambda Q, x=x, z=z: cap(Q, (x, -.095, z), (x+.01, -.155, z*.98), .021, .006), .006, WHITE)
    for i, (x, y, z, r) in enumerate(((-.26, .20, .355, .100), (-.30, .01, .385, .110), (-.24, -.18, .365, .100))): c = (BLUE, RED, BLUE)[i]; add(lambda Q, x=x, y=y, z=z, r=r: volute(Q, (x, y, z), r, .065, 1.6, 1, i), .03, c); add(lambda Q, x=x, y=y, z=z, r=r: lock(Q, [(x-.03, y+r*.5, z, .052), (x-.17, y+r*.5+.02, z+.02, .044), (x-.30, y+r*.7+.07, z+.03, .010)]), .03, c)
    O = A3([10.66, 4.62, 0]); carve(p, P, (-1.45, -.60, -.58), (.86, .52, .58), .0145, move=lambda V: V+O); return p, O+A3([.66, -.20, 0])
def tail():
    """배꼬리의 거북 꼬리: 비늘진 널을 겹쳐 뒤로 뻗었다"""
    p = Part('Tail'); y0 = 4.95
    for i in range(6):
        t = i/6; w = .30*(1-t*.80); a, b = A3([-10.50-.40*i, y0-.13*i+.018*i*i*2, 0]), A3([-10.50-.40*(i+1.35), y0-.13*(i+1.35)+.018*(i+1.35)**2*2, 0]); d = unit(b-a); u = np.cross((0, 0, 1), d); u = u if u[1] > 0 else -u
        p.sweep('paint', [[q+u*.03+(0, 0, -ww), q+u*(.075-.02*abs(e))+(0, 0, -ww*.0), q-u*.03, q-u*.03+(0, 0, -ww)] for q, ww, e in ((a+(b-a)*e, w*(1-e**3*.85), e) for e in np.linspace(0, 1, 6))], A3(GREEN)*(1.3-.1*i)); p.sweep('paint', [[q+u*.075, q+u*.03+(0, 0, ww), q-u*.03+(0, 0, ww), q-u*.03] for q, ww, e in ((a+(b-a)*e, w*(1-e**3*.85), e) for e in np.linspace(0, 1, 6))], A3(GREEN)*(1.3-.1*i))
    return p
