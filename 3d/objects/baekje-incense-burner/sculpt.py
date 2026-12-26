"""향로 전체를 빚어 web/src/burner.bin.gz에 담는다.  python sculpt.py [출력]   (Q=숫자: 격자를 성기게, ONLY=phoenix,lid,bowl,dragon)
부분마다 점(위치, 방향), 가려짐, 볼록함, 새김 좌표를 함께 담는다. 용의 바닥이 0, 뚜껑과 몸체가 만나는 곳이 337mm, 꼬리 끝이 618mm"""
import gzip, json, struct, sys, time
from forge import *
import phoenix, lid, bowl, dragon, figures
BASE = dict(phoenix=507.7, lid=337., bowl=337., dragon=0.); Q = float(os.environ.get('Q', 1)); ONLY = os.environ.get('ONLY', 'phoenix,lid,bowl,dragon').split(','); T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:6.0f}s', *a, flush=True)
def bend(b): return None if not b else lambda p: (lambda x, y, z: np.stack([x * np.cos(b * x * .5) - 0 * y, y + np.sin(b * x) * x * .5, z], -1))(*np.moveaxis(np.asarray(p, float), -1, 0))
def edge(m): return lambda P: (lambda e: 1 + 1.6 * ((e[:, 2] > 0) & (e[:, 1] < 1.7)) + 3. * ((np.abs(P[:, 1]) < 17) & (np.hypot(P[:, 0], P[:, 2]) > 89)))(m.engrave(P))   # 산잎과 꽃잎의 테두리, 아가리 띠에 면을 몰아 준다
def even(P, T, N, a=.10, b=.6, e=None):                                           # 큰 면에 닿은 점은 면의 넓이로 고른 방향을 쓴다: 넓은 면에 뾰족한 그늘이 지지 않게
    f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); A = np.linalg.norm(f, axis=1) / 2; W = np.zeros_like(N, 'f8'); m = np.zeros(len(P)); [(np.add.at(W, T[:, i], f * A[:, None]), np.maximum.at(m, T[:, i], A)) for i in range(3)]; W = unit(W); g = ss(a, b, m) * ss(.2, .6, (W * N).sum(1)); g = g if e is None else g * (1 - .8 * ((e[:, 2] > 0) & (e[:, 1] < 1.7))); return unit(N * (1 - g[:, None]) + W * g[:, None])
def finish(name, c, h, goal, A=None, t=(0, 0, 0), err=.4, wt=None, eng=None, keep=.002, e1=.35):   # 그물, 부스러기 버리기, 면 줄이기, 점마다 재기, 자리로 옮기기
    P, N, T = c.mesh(h * Q); n0 = len(T); P, N, T, a, b = largest(P, N, T, keep); w = None if wt is None else wt(P); P, T = slim(P, T, goal, err, w); o = c.probe(P, h * .7, e1, e1 * 4); A = np.eye(3) if A is None else A; o[:, 1:4] = even(P, T, unit(o[:, 1:4]), e=None if eng is None else eng(P)); P2 = P @ A.T + t; N2 = unit(o[:, 1:4] @ np.linalg.inv(A)); f = np.linalg.det(A) < 0; T = T[:, ::-1] if f else T
    if n0 > 4e5 or a < b: say(f'  {name}: {n0} -> {len(T)}  덩이 {a}/{b}')
    return dict(name=name, P=P2.astype(f32), N=N2.astype(f32), T=T, cv=o[:, 4:6], local=P)
def pose(d, F, sink=0.):                                                # 자리의 축에 크기, 뒤집기, 기울임을 얹는다
    t, M = F; up = d.get('up', .45); yv = unit(lerp(M[:, 1], V(0, 1, 0), up)); xv = unit(np.cross(yv, M[:, 2])); zv = np.cross(xv, yv); M = np.column_stack([xv, yv, zv]) @ rot((0, 0, 1), d.get('roll', 0)); return M @ np.diag([-1. if d.get('flip') else 1., 1, 1]) * d['s'], t + M[:, 2] * (d.get('lift', 0) - sink)
def lid_figures():
    o = []
    for d in figures.lid_list(lid.TIERS):
        c = d['f'](d['k']); c.warp = bend(d.get('bend', 0)); c = refresh(d, c)
        if 'tip' in d: a, h, w, l = d['tip']; q = lid.TIERS[3]; u = np.radians(a) * q['R']; r = float(np.interp(h, *spline(q['rad'], 10).T)) + 1.2; ang = a + np.degrees((l + .7 * np.sin(h * .28)) / q['R']); R = np.radians(ang); xv = V(np.cos(R), 0, -np.sin(R)); zv = V(np.sin(R), 0, np.cos(R)); M = np.column_stack([-xv, (0, 1, 0), -zv]); A, t = M * d['s'], V(np.sin(R) * r, h - .6, np.cos(R) * r)
        else: F = lid.frame(d['a'], d['y'], 0, d['tier']); A, t = pose(d, F, 0)
        o.append((d, c, A, t))
    return o
def refresh(d, c):                                                      # 휘기를 넣어 다시 빚는다
    if c.warp is None: return c
    w = c.warp; init = Clay.__init__
    def patched(s, *a, **k): init(s, *a, **k); s.warp = w
    Clay.__init__ = patched
    try: return d['f'](d['k'])
    finally: Clay.__init__ = init
def bowl_figures():
    o = []
    for d in figures.bowl_list(bowl.prof): c = d['f'](d['k']); c.warp = bend(d['bend']); c = refresh(d, c); A, t = pose(d, bowl.frame(d['a'], d['y'])); A = A @ np.diag([1, 1, .72]); o.append((d, c, A, t))
    return o
SIZE = {'악사': (.115, 21000), '사람': (.15, 9000), '짐승': (.17, 6600), '새': (.16, 4300), '산': (.2, 2400), '물': (.15, 4300)}
def part(name):
    say(name); G = []
    if name == 'phoenix': c = phoenix.phoenix(); G = [finish('봉황', c, .16, 190000, err=.5, wt=lambda P: 1 + 2.5 * (P[:, 1] > 72) * (P[:, 2] > -8))]; G[0]['E'] = phoenix.engrave(G[0]['P']) * (8, 1, 1); cl = [(c, None, (0, 0, 0))]
    if name == 'dragon': c = dragon.dragon(); G = [finish('용', c, .26, 270000, keep=.0004, wt=lambda P: 1 + 3. * (P[:, 1] > 186))]; G[0]['E'] = dragon.engrave(G[0]['P']); cl = [(c, None, (0, 0, 0))]
    if name in ('lid', 'bowl'):
        m = lid if name == 'lid' else bowl; lid.build() if name == 'lid' else None; c = getattr(m, name)(); G = [finish({'lid': '뚜껑', 'bowl': '몸체'}[name], c, .24, 250000 if name == 'lid' else 140000, err=.3, wt=edge(m), eng=m.engrave)]; G[0]['E'] = m.engrave(G[0]['P']); cl = [(c, None, (0, 0, 0))]
        for d, k, A, t in (lid_figures if name == 'lid' else bowl_figures)(): h, n = SIZE[d['group']]; n = 11500 if '말 탄' in d['name'] or d['name'] in ('코끼리', '포수') else n; g = finish(d['name'], k, h / d['s'], n, A, t, e1=.22); g['d'] = d; G.append(g); cl.append((k, A, t))
    lo = np.min([g['P'].min(0) for g in G], 0); hi = np.max([g['P'].max(0) for g in G], 0); D = Dark(lo, hi, .8 if name != 'dragon' else 1.0); [D.add(*q) for q in cl]; say('  가려짐')
    for g in G: g['ao'] = D.ao(g['P'], g['N'])
    return G
# ── 담기
def zig(a): return np.where(a >= 0, a * 2, -a * 2 - 1)
def planes(a, by): h = 1 << (8 * by - 1); d = zig((np.diff(np.asarray(a, 'i8'), prepend=0) + h) % (2 * h) - h); return b''.join(((d >> (8 * i)) & 255).astype('u1').tobytes() for i in range(by))
def octa(n): n = n / np.abs(n).sum(1, keepdims=True); x, y = n[:, 0].copy(), n[:, 1].copy(); m = n[:, 2] < 0; x2, y2 = (1 - np.abs(y)) * np.where(x >= 0, 1, -1), (1 - np.abs(x)) * np.where(y >= 0, 1, -1); return np.where(m, x2, x), np.where(m, y2, y)
def pack(name, G):
    P, N, AO, CV, E, T, ids, nv, nt = [], [], [], [], [], [], [], 0, 0
    for g in G:
        o, t = order(g['P'], g['T']); p = g['P'][o]; P.append(p); N.append(g['N'][o]); AO.append(g['ao'][o]); CV.append(g['cv'][o]); E.append(g['E'][o] if 'E' in g else np.zeros((len(o), 3), f32)); T.append(t + nv); d = g.get('d', {}); ids.append(dict(name=g['name'], group=d.get('group', ''), i=nt * 3, n=len(t) * 3, c=[round(float(x), 2) for x in (p.min(0) + p.max(0)) / 2 + (0, BASE[name], 0)], r=round(float(np.linalg.norm(p.max(0) - p.min(0)) / 2), 2), a=round(float(d['a'] if 'a' in d else d['tip'][0] if 'tip' in d else 0), 1), y=round(float(d.get('y', 0)), 1))); nv += len(o); nt += len(t)
    P, N, AO, CV, E, T = (np.concatenate(x) for x in (P, N, AO, CV, E, T)); lo, hi = P.min(0), P.max(0); q = np.round((P - lo) / (hi - lo) * 65535).astype('i8'); ox, oy = octa(N); raw = b''.join(planes(q[:, i], 2) for i in range(3)) + b''.join(planes(np.round((v * .5 + .5) * 4095), 2) for v in (ox, oy)) + planes(np.round(np.clip(AO, 0, 1) ** .7 * 255), 1) + b''.join(planes(np.round(np.clip(CV[:, i] * k * .5 + .5, 0, 1) * 255), 1) for i, k in ((0, 3.2), (1, 1.6)))
    m = E[:, 2] > 0; e = np.stack([np.where(m, np.round((E[:, 0] - (E[m, 0].mean() if m.any() else 0)) * 32), 0), np.where(m, np.round(np.clip(E[:, 1], 0, 30) * 512) + 1, 0)], 1); raw += b''.join(planes(np.clip(e[:, i], -32767, 32767), 2) for i in (0, 1)) if m.any() else b''
    f = T.ravel().astype('i8'); high = np.maximum.accumulate(np.r_[-1, f])[:-1] + 1; code = high - f; raw += b''.join(((code >> (8 * i)) & 255).astype('u1').tobytes() for i in range(4)); return dict(name=name, y=BASE[name], nv=nv, nt=nt, lo=[float(x) for x in lo], hi=[float(x) for x in hi], eng=bool(m.any()), items=ids), raw
if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else D + '/web/src/burner.bin.gz'; H, R, at = [], [], 0; cache = os.path.join(tempfile.gettempdir(), 'burner_parts'); os.makedirs(cache, exist_ok=True); import pickle
    for n in ('phoenix', 'lid', 'bowl', 'dragon'):
        f = f'{cache}/{n}_{Q}.pkl'
        if n in ONLY: r = pack(n, part(n)); pickle.dump(r, open(f, 'wb'))
        elif os.path.exists(f): r = pickle.load(open(f, 'rb'))
        else: continue
        h, raw = r; h['at'], h['len'] = at, len(raw); at += len(raw); H.append(h); R.append(raw); say(f"  {n}: 점 {h['nv']} 면 {h['nt']} 압축 {len(gzip.compress(raw, 6)) / 1e6:.2f}MB")
    j = json.dumps(dict(parts=H, holes=dict(up=lid.HOLES_UP, low=lid.HOLES_LOW)), ensure_ascii=False, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(out, 'wb').write(gzip.compress(struct.pack('<I', len(j)) + j + b''.join(R), 9, mtime=0)); say(os.path.getsize(out) / 1e6, 'MB', sum(h['nt'] for h in H))
