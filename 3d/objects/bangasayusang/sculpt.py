"""형상을 빚어 web/src/statue.bin.gz에 담는다. python sculpt.py [거칠기 배율=1] [세모 수]
numpy와 C 컴파일러(cc)가 필요하다. 담는 것: 겉(정점, 법선, 가려짐, 볼록함), 내형토의 겉, 거푸집, 단면에 쓸 거리 그림."""
import ctypes, gzip, json, sys, time
from sdf import *
from sdf import lib, ptr
from figure import figure
K = float(sys.argv[1]) if len(sys.argv) > 1 else 1.; WANT = int(sys.argv[2]) if len(sys.argv) > 2 else 640000; T0 = time.time(); say = lambda *a: print('%6.1fs' % (time.time() - T0), *a, flush=True)
THICK = 1.0; HI = np.array([95.] * 3)                                     # 청동의 두께(cm). 공개된 조사의 평균 10mm

def biggest(V, T, least=1):                                              # 이어진 덩어리 가운데 큰 것만 남긴다. least: 가장 큰 것의 이 비율까지
    p = np.empty(len(V), 'i4'); T = np.ascontiguousarray(T, 'i4'); lib().parts(ptr(T), ctypes.c_int64(len(T)), len(V), ptr(p))
    n = np.bincount(p, minlength=len(V)); ok = (n >= n.max() * least)[p]; r = np.cumsum(ok) - 1; return V[ok], r[T[ok[T[:, 0]]]]
def order(V, T):                                                         # 가까운 것끼리 모아 압축과 그리기가 잘 되게 한다
    def z(P): q = clip((P - V.min(0)) / np.ptp(V, 0).max() * 1023, 0, 1023).astype('u8'); o = np.zeros(len(q), 'u8'); [o.__ior__(((q[:, k] >> b) & 1) << np.uint64(3 * b + k)) for b in range(10) for k in range(3)]; return o
    T = T[np.argsort(z(V[T].mean(1)), kind='stable')]; u, first = np.unique(T.ravel(), return_index=True); s = u[np.argsort(first)]; r = np.zeros(len(V), 'i8'); r[s] = np.arange(len(s)); return s, r[T]
def facing(V, T): n = np.zeros_like(V, 'f8'); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); [np.add.at(n, T[:, k], f) for k in range(3)]; return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
def rub(V, T, times):                                                    # 흙을 손으로 문지른 듯 고른다. times: 점마다 고르는 횟수
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); m = np.bincount(e[:, 0], minlength=len(V))[:, None].clip(1)
    for i in range(times.max()): a = np.stack([np.bincount(e[:, 0], V[e[:, 1], k], len(V)) for k in range(3)], 1) / m; V = np.where((times > i)[:, None], V * .4 + a * .6, V)
    return V.astype('f4')
def normals(f, V, e): N = grad(f, V, e); return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9)

# ── 담기: 앞 값과의 차이를 바이트로 나누어 gzip이 잘 줄이게 한다
out, meta = [], {}
def put(n, a): b = np.ascontiguousarray(a).tobytes(); meta[n] = [{'uint8': 'u1'}[a.dtype.name], sum(map(len, out)), a.size]; out.append(b); r = -len(b) % 4; out.append(b'\0' * r)
def planes(n, a, k=2): a = np.asarray(a, 'i8'); d = np.diff(a, axis=0, prepend=0); d = ((d << 1) ^ (d >> 63)).astype('u4'); put(n, np.stack([(d >> 8 * i) & 255 for i in range(k)]).astype('u1'))   # 줄마다 앞 줄과의 차이(지그재그), 낮은 바이트부터
def pack(n, V, N, T, *extra):
    s, T = order(V, T); V, N = V[s], N[s]; planes(n + '_v', np.round((V - LO) / SPAN * 65535).T.reshape(3, -1).T); a = N / np.abs(N).sum(1, keepdims=True); f = N[:, 1] < 0; o = a[:, [0, 2]].copy(); o[f] = ((1 - np.abs(a[:, [2, 0]])) * np.where(a[:, [0, 2]] >= 0, 1, -1))[f]; planes(n + '_n', np.round(o * 2047))
    t = T.ravel(); h = np.maximum.accumulate(np.concatenate([[-1], t]))[:-1] + 1; c = h - t; put(n + '_t', np.stack([(c >> 8 * i) & 255 for i in range(3)]).astype('u1')); meta[n + '_n0'] = [len(V), len(T)]
    for k, e in zip(('a', 'w', 'x'), extra): d = np.round(clip(e[s], 0, 1) * 255).astype('i8'); put(n + '_' + k, (np.diff(d, prepend=0) & 255).astype('u1'))

F = figure(); say('형상')
V, T = mesh(F, (-25, -.3, -22), (21, 96, 29), .08 * K, 1, (((-7, 7, .05 * K),), ((68, 92, .05 * K),), ((3, 14, .055 * K),))); say('격자', len(V), len(T)); V, T = biggest(V, T); V[:, 1] = np.maximum(V[:, 1], 0); say('한 덩어리', len(V), 'y', V[:, 1].min(), V[:, 1].max())
S = .25; o = np.array([-25., -1, -22]); dims = np.array([185, 389, 209]); X = [o[k] + S * np.arange(dims[k]) for k in range(3)]; G = np.empty(dims, F4)
for i in range(dims[0]): P = np.stack(np.meshgrid(X[0][i:i + 1], X[1], X[2], indexing='ij'), -1).reshape(-1, 3); G[i] = F(P).reshape(dims[1:])
G = clip(G, -3, 9); inside = G < 0; vol = ((G < 0) & (G > -THICK)).sum() * S ** 3; say('부피 cm3', inside.sum() * S ** 3, '청동', vol, '무게 kg', vol * 8.7 / 1000)
hd = (V[:, 1] > 71) & (V[:, 2] > -1) & (np.abs(V[:, 0]) < 9); hand = (V[:, 1] > 62) & (V[:, 1] <= 76) & (V[:, 0] < -2) & (V[:, 2] > 2.5) | (np.abs(V[:, 1] - 39) < 6) & (V[:, 2] > 5) & (np.abs(V[:, 0] - 5) < 8)
w = np.where(hd, 4.5 + 9 * ((V[:, 1] > 73.5) & (V[:, 1] < 87.5) & (V[:, 2] > 5)), np.where(hand, 2.5, 1.)).astype(F4); V, T = simplify(V, T, WANT * 2, w); N = normals(F, V, .03); A = sheltered(G, o, S, V, N, 24); say('한 번 줄임', len(V), len(T))
w = np.where((V[:, 1] > 71) & (V[:, 2] > -1) & (np.abs(V[:, 0]) < 9), 4.5, 1.) * np.where((V[:, 1] > 73.5) & (V[:, 1] < 87.5) & (V[:, 2] > 5) & (np.abs(V[:, 0]) < 6.6), 4., 1.) * np.where((np.abs(V[:, 1] - 39) < 6) & (V[:, 2] > 5) & (np.abs(V[:, 0] - 5) < 8) | (V[:, 1] > 62) & (V[:, 0] < -2) & (V[:, 2] > 2.5) & (V[:, 1] < 74), 2.0, 1.) * (.08 + .92 * ss(.0, .10, A)); V, T = simplify(V, T, WANT, w); V[:, 1] = np.maximum(V[:, 1], 0)
N = np.where(((V[:, 1] > 71) & (V[:, 2] > -1))[:, None], normals(F, V, .055), normals(F, V, .025)); A = sheltered(G, o, S, V, N, 96); r = .32; hd = (V[:, 1] > 71) & (V[:, 2] > -1); cv = 1 + F(V - N * r) / r; cc = 1 - F(V + N * r) / r; C = .5 + .5 * clip(cv, 0, 1) * 1.0 - .5 * clip(cc, 0, 1); C, A = np.where(hd[:, None], rub(np.stack([C, A, A], 1), T, hd * 3), np.stack([C, A, A], 1)).T[:2]; say('겉', len(V), len(T), '가려짐', A.min(), A.mean(), '볼록함', np.percentile(C, [1, 10, 50, 90, 99]))
LO = np.array([-24., 0, -24]); SPAN = 100.; meta.update(lo=LO.tolist(), span=SPAN, thick=THICK, weight=vol * 8.7 / 1000); pack('s', V, N, T, A, C)
c = Field(); c.add(F); c.push((5, [-THICK], ((-90, -90, -90), (90, 150, 90)))); c.keep((5, [0, 60.0, 0, 60, 59.9, 60, *np.eye(3).ravel(), .02], ((-90, -90, -90), (90, 150, 90))), 0); v, t = mesh(c, (-23, -.5, -20), (20, 95, 27), .30, 1); v, t = biggest(v, t, .004); v = rub(v, t, np.where((v[:, 1] > 71) & (v[:, 2] > 3), 160, 6)); v, t = simplify(v, t, 70000); n = facing(v, t); pack('c', v, n, t); say('내형토', len(v), len(t))   # 내형토
m = Field(); m.add(tube([(-.5, 0, 1, 24.5, 24.5), (-.5, 14, 1, 23.5, 23.5), (-1, 34, 1.5, 24.5, 21.5), (-1, 48, -1, 21.5, 19), (-.5, 66, -.5, 18.5, 17), (0, 84, 1.5, 14, 14.5), (0, 95, 1.5, 10.5, 11.5), (0, 99, 1.5, 5, 5.5)], n=20)); m.add(tube([(6, 0, 16, 14), (6, 10, 14, 12)]), 6); m.keep((5, [0, 60, 0, 80, 60, 80, *np.eye(3).ravel(), .02], ((-90, -90, -90), (90, 150, 90))), 0); v, t = mesh(m, (-32, -.6, -30), (32, 104, 36), .8, 1); v, t = simplify(v, t, 14000); n = normals(m, v, .1); pack('m', v, n, t); say('거푸집', len(v), len(t))
q = np.round(clip(G / 1.6, -1, 1) * 127 + 128).astype('u1'); e = q.transpose(2, 1, 0); meta['grid'] = dict(o=o.tolist(), s=S, n=dims.tolist()); put('g', (np.diff(e.astype('i2'), axis=2, prepend=128) & 255).astype('u1'))   # z, y, x 차례(x가 가장 빠르다), x 방향의 차이로
j = json.dumps(meta).encode(); j += b' ' * (-len(j) % 4); f = os.path.join(HERE, 'web/src/statue.bin.gz'); raw = np.array([len(j)], '<u4').tobytes() + j + b''.join(out); open(f, 'wb').write(gzip.compress(raw, 9, mtime=0)); say('담음', len(raw), os.path.getsize(f), {k: len(gzip.compress(b, 9)) for k, b in zip([k for k in meta if isinstance(meta[k], list) and meta[k] and meta[k][0] == 'u1'], out[::2])})
