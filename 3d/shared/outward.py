"""뒤집힌 면 바로잡기. 모델 스크립트가 파일을 내보내기 직전에 부른다.

    sys.path.append(HERE+'/../../shared'); import outward
    outward.fix(); bpy.ops.export_scene.gltf(...)

구멍 없이 닫힌 조각은 부피의 부호로 면이 밖을 보는지 알 수 있다. 음수인 조각을 찾아 면을 돌려놓는다. 여러 번 불러도 된다.
그대로 두는 것: 한쪽이 열린 판(어느 쪽이 겉인지 알 수 없다), 다른 조각의 속에 든 빈 굴(안을 보는 것이 맞다), 이름을 skip에 적은 메시
"""
import bpy, numpy as np


def _parts(a, b, n):
    """모서리 a-b로 이어진 점들의 묶음 번호"""
    l = np.arange(n)
    while True:
        m = np.minimum(l[a], l[b]); k = l.copy()
        for i in (a, b, l[a], l[b]): np.minimum.at(k, i, m)
        while (k[k] != k).any(): k = k[k]
        if (k == l).all(): return np.unique(l, return_inverse=True)[1].reshape(-1)
        l = k


def _inside(P, T):
    """점 P마다, 닫힌 삼각형들 T(n, 3, 3)의 속에 있는지. 비스듬한 반직선이 만나는 횟수가 홀수면 속이다"""
    d = np.array([.5377, .3129, .7829]); a, u, v = T[:, 0], T[:, 1]-T[:, 0], T[:, 2]-T[:, 0]; h = np.cross(d, v); k = (u*h).sum(1); ok = abs(k) > 1e-14; a, u, v, h, k = a[ok], u[ok], v[ok], h[ok], k[ok]; out = []
    for p in P:
        s = p-a; x = (s*h).sum(1)/k; q = np.cross(s, u); y = q@d/k; out.append(((x >= 0) & (y >= 0) & (x+y <= 1) & ((v*q).sum(1)/k > 0)).sum() % 2 == 1)
    return np.array(out)


def inverted(V, lv, st, num):
    """뒤집힌 닫힌 조각을 찾는다. (돌려놓을 면의 번호, 그 조각의 수, 빈 굴이라 그대로 둘 면의 번호)      V 점, lv 면을 도는 점 번호를 이어 붙인 것, st와 num 면마다 lv에서 시작하는 자리와 개수"""
    nl, nf = len(lv), len(st); none = np.zeros(0, int), 0, np.zeros(0, int)
    if nf < 4: return none
    # 자리가 같은 점은 하나로 본다. 면마다 점을 따로 둔 메시도 이어진 것으로 센다
    w = np.unique(np.round((V-V.min(0))/(np.ptp(V, 0).max() or 1)*2e5).astype(int), axis=0, return_inverse=True)[1].reshape(-1); n = w.max()+1; face = np.repeat(np.arange(nf), num); nxt = np.arange(nl)+1; nxt[st+num-1] = st; a, b = w[lv], w[lv[nxt]]; e = a != b
    part = _parts(a[e], b[e], n); c = part.max()+1; fp = part[w[lv[st]]]
    key, rev = a[e]*n+b[e], b[e]*n+a[e]; o = np.sort(key); cnt = lambda k: np.searchsorted(o, k, 'right')-np.searchsorted(o, k); hole = np.zeros(c, bool); np.logical_or.at(hole, part[a[e]], cnt(key) != cnt(rev))
    # 면을 첫 점에서 부채꼴로 나눈다
    i = np.arange(nl); t = (i > st[face]) & (i < (st+num-1)[face]); T = np.stack([V[lv[st[face[t]]]], V[lv[i[t]]], V[lv[i[t]+1]]], 1); tp = fp[face[t]]; ctr = np.stack([np.bincount(tp, T[:, :, k].mean(1), c) for k in range(3)], 1)/np.bincount(tp, minlength=c).clip(1)[:, None]
    X = T-ctr[tp][:, None]; vol = np.bincount(tp, (X[:, 0]*np.cross(X[:, 1], X[:, 2])).sum(1)/6, c); area = np.bincount(tp, np.linalg.norm(np.cross(T[:, 1]-T[:, 0], T[:, 2]-T[:, 0]), axis=1)/2, c)
    solid = ~hole & (abs(vol) > 1e-4*area**1.5); bad = np.flatnonzero(solid & (vol < 0)); good = np.flatnonzero(solid & (vol > 0))
    if not len(bad): return none
    lo, hi = np.full((c, 3), np.inf), np.full((c, 3), -np.inf); np.minimum.at(lo, tp, T.min(1)); np.maximum.at(hi, tp, T.max(1)); flip, caves = [], []
    for p in bad:
        cave = False
        for g in good[((lo[good] <= lo[p]) & (hi[good] >= hi[p])).all(1)]:
            Q = T[tp == p].reshape(-1, 3); Q = Q[np.unique(np.r_[Q.argmin(0), Q.argmax(0), np.linspace(0, len(Q)-1, 6).astype(int)])]
            if _inside(Q, T[tp == g]).all(): cave = True; break
        (caves if cave else flip).append(p)
    return np.flatnonzero(np.isin(fp, flip)), len(flip), np.flatnonzero(np.isin(fp, caves))


def turn(parts):
    """블렌더를 거치지 않고 파일을 직접 쓰는 스크립트용. 한 물체를 이루는 [(V, F, N)]을 함께 보고, 뒤집힌 조각의 삼각형 F(n, 3)와 점의 법선 N(없으면 None)을 그 자리에서 고친다. 고친 조각의 수를 준다"""
    parts = [p for p in parts if len(p[1])]
    if not parts: return 0
    k = np.cumsum([0]+[len(V) for V, *_ in parts]); T = np.concatenate([F+o for (_, F, _), o in zip(parts, k)]); B, n, _ = inverted(np.concatenate([V for V, *_ in parts]).astype(float), T.ravel(), np.arange(len(T))*3, np.full(len(T), 3)); at = 0
    for V, F, N in parts:
        i = B[(B >= at) & (B < at+len(F))]-at; at += len(F)
        if N is not None and len(i): u = np.unique(F[i]); N[u] = -N[u]
        F[i] = F[i][:, ::-1]
    return n


def fix(skip=()):
    """장면의 모든 메시에서 뒤집힌 닫힌 조각을 돌려놓는다. 고친 조각의 수를 준다"""
    done = {}
    for me in bpy.data.meshes:
        if me.name in skip or me.library or not me.users: continue
        me.validate(clean_customdata=False)      # 겹친 면이 있으면 열린 조각으로 보인다. glb로 내보낼 때도 지우는 것이라 먼저 지운다
        a = {k: np.empty(n*w, t) for k, n, w, t in (('co', len(me.vertices), 3, 'f4'), ('vertex_index', len(me.loops), 1, 'i4'), ('loop_start', len(me.polygons), 1, 'i4'), ('loop_total', len(me.polygons), 1, 'i4'))}
        for c, k in ((me.vertices, 'co'), (me.loops, 'vertex_index'), (me.polygons, 'loop_start'), (me.polygons, 'loop_total')): c.foreach_get(k, a[k])
        V, lv, st, num = a['co'].reshape(-1, 3).astype(float), a['vertex_index'], a['loop_start'], a['loop_total']; F, n, cave = inverted(V, lv, st, num)
        if len(me.materials) > 1:      # 다른 재질의 조각과 점이 맞닿으면 한 덩어리로 보여 놓치므로, 재질마다 나누어 한 번 더 본다
            at = np.empty(len(st), 'i4'); me.polygons.foreach_get('material_index', at); at[F] = at[cave] = -1; G = [F]
            for k in np.unique(at[at >= 0]):
                f = np.flatnonzero(at == k); c = num[f]; s = np.cumsum(c)-c; x, m, _ = inverted(V, lv[np.repeat(st[f]-s, c)+np.arange(c.sum())], s, c); G.append(f[x]); n += m
            F = np.concatenate(G)
        if not n: continue
        N = None
        if me.has_custom_normals:      # 직접 넣은 법선은 면을 돌리면 뜻이 달라지므로 새 차례에 맞추어 다시 넣는다
            N = np.empty(len(me.loops)*3, 'f4'); me.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3)
            for f in F: p = me.polygons[f]; s, k = p.loop_start, p.loop_total; N[s:s+k] = -N[s:s+k][np.r_[0, np.arange(k-1, 0, -1)]]
        for f in F: me.polygons[f].flip()
        me.update()
        if N is not None: me.normals_split_custom_set(N.tolist())
        done[me.name] = n
    if done: print(f'뒤집힌 조각 {sum(done.values())}개를 바로잡음:', ', '.join(f'{k} {v}' for k, v in sorted(done.items(), key=lambda x: -x[1])[:8]), flush=True)
    return sum(done.values())
