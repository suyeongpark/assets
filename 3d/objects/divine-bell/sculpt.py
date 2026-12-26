"""종 전체를 빚어 web/src/bell.bin.gz에 담는다.  python sculpt.py [출력]   (ONLY=sangdae,frame,...: 그 부분만 다시)
부분마다 점(위치, 방향), 가려짐, 볼록함과 삼각형을 가깝게 볼 때와 멀리 볼 때의 두 벌로 담고, 놓일 자리(돌리는 각, 뒤집기)를 함께 적는다"""
import gzip, json, struct, sys, time, pickle
import pattern as pt, figure as fg, dragon as dr, bell
from bell import *
T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:6.0f}s', *a, flush=True); rad = np.radians
# 자리: 유곽 48도(±45, ±135), 공양자상 ±47, ±133, 당좌 ±90
FR, FQ, FW, FH = 943., 1974., 790., 636.; GR = 1100.; GA = 47.; WINDOW = dict(frame=(-24, 24, FQ, FQ + FH))
def hole(c, B, Rr, q0): return (rad(c) + B.x0 / Rr, rad(c) + (B.x0 + (B.w - 1) * B.s) / Rr, q0 + B.y0, q0 + B.y0 + (B.h - 1) * B.s)
def two(B, a0, q0, Rr, goal, err=.5, step=2, wt=None, skirt=8., name=''): return [drape(B, a0, q0, Rr, step, goal, err, wt=wt, skirt=skirt, name=name), drape(B, a0, q0, Rr, step * 2, goal // 8, 3., wt=wt, skirt=skirt, name=name)]
def make(n):
    if n == 'sangdae': W = R(2750.) * pi / 4; B = pt.sangdae(W, 276); return dict(lod=two(B, 0, 2612, R(2750.), 86000, name='상대'), put=[[45 * k, 0] for k in range(8)], hole=[hole(45 * k, B, R(2750.), 2612) for k in range(8)])
    if n == 'hadae': W = R(160.) * pi / 4; B = pt.hadae(W, 322); return dict(lod=two(B, 0, 2, R(160.), 112000, name='하대'), put=[[45 * k, 0] for k in range(8)], hole=[hole(45 * k, B, R(160.), 2) for k in range(8)])
    if n == 'frame':
        B = pt.frame(FW, FH, 150); L = pt.lotus(60)
        for y in (232, 392, 552):
            for x in (-157, 0, 157): k = float(R(FQ + y) / FR); w = int(round(L.w / k)); i = int(round((x - B.x0) / B.s - w * L.s / B.s / 2)); j0 = int(round((y - 64) / B.s)); hh = int(L.h * L.s / B.s); ww = int(w * L.s / B.s); X, Y = np.meshgrid(np.arange(ww) / ww * (L.w - 1.01), np.arange(hh) / hh * (L.h - 1.01)); B.F[j0:j0 + hh, i:i + ww] = np.maximum(B.F[j0:j0 + hh, i:i + ww], bil(L.F, X.ravel(), Y.ravel()).reshape(hh, ww))
        return dict(lod=two(B, rad(45), FQ, FR, 165000, name='유곽'), put=[[90 * k, 0] for k in range(4)], hole=[hole(45 + 90 * k, B, FR, FQ) for k in range(4)])
    if n in ('fig0', 'fig1'):
        v = int(n[-1]); B = fg.gongyang(v, .6, 1.5); o = B.body[1]; flip = v == 1; hd = lambda x, y: 1 + 5. * np.exp(-(((x - o[0] - 0) / 48) ** 2 + ((y - o[1] - 330) / 58) ** 2)) + 1.2 * ((np.abs(x - o[0]) < 150) & (y > o[1]) & (y < o[1] + 420)); B.F = np.maximum(B.F, -.8)
        return dict(lod=two(B, rad(-GA) if v == 0 else rad(-GA), 706, GR, 170000, err=.5, wt=hd, name='공양자상'), put=[[0, 0], [180, 0]] if v == 0 else [[0, 1], [180, 1]], hole=[hole(c, B, GR, 706) for c in ((-GA, 180 - GA) if v == 0 else (GA, 180 + GA))])
    if n == 'dangjwa': B = pt.dangjwa(255, .8); return dict(lod=two(B, rad(90), 856, R(856.), 48000, name='당좌'), put=[[0, 0], [180, 0]], hole=[hole(c, B, R(856.), 856) for c in (90, 270)])
    if n == 'pipe':
        B = dr.pipe(); g = two(B, 0, 0, dr.TR, 74000, name='음통')
        for x in g: P = x['flat']; a = P[:, 0] / dr.TR; r = dr.TR - 5 + P[:, 2]; s, c = np.sin(a), np.cos(a); m = x['fn']; x['P'] = np.stack([dr.TX + s * r, P[:, 1] + base(-139.), c * r], 1).astype(f32); x['N'] = unit(np.stack([c, 0 * a, -s], 1) * m[:, :1] + V(0, 1, 0) * m[:, 1:2] + np.stack([s, 0 * a, c], 1) * m[:, 2:]).astype(f32)
        return dict(lod=g, put=[[0, 0]], hole=[])
    if n == 'ring':
        r0, r1 = 575., 700.; B = dr.lotus_ring(r0, r1, 28); rm = (r0 + r1) / 2; g = two(B, 0, 0, rm, 44000, name='천판의 꽃잎 테')
        for x in g: P = x['flat']; a = P[:, 0] / rm; r = r0 + P[:, 1]; s, c = np.sin(a), np.cos(a); m = x['fn']; y = crown(r); sl = -2 * (CROWN - 2973) * r / 712 ** 2; l = np.sqrt(1 + sl * sl); U = np.stack([c, 0 * a, -s], 1); W = np.stack([s / l, sl / l, c / l], 1); N = np.stack([-s * sl / l, 1 / l, -c * sl / l], 1); x['P'] = (np.stack([s * r, y, c * r], 1) + N * (P[:, 2:] + .6)).astype(f32); x['N'] = unit(U * m[:, :1] + W * m[:, 1:2] + N * m[:, 2:]).astype(f32); x['T'] = x['T'][:, ::-1]; x['N'] = x['N']
        return dict(lod=g, put=[[0, 0]], hole=[])
    if n == 'dragon':
        c = dr.dragon(); P, N, T = c.mesh(2.6, lo=(-620, -40, -330), hi=(620, 560, 330)); P, N, T, *_ = largest(P, N, T); P = dr.coat(P, N).astype(f32); say('  용', len(T)); o = []; D = Dark(P.min(0), P.max(0), 5.); D.add(c); G0 = None
        for goal, err in ((215000, 1.), (30000, 5.)): p, t = slim(P, T, goal, err, 1 + 1.6 * ((P[:, 0] > 200) & (P[:, 1] > 20))); f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); M = np.zeros((len(p), 3)); [np.add.at(M, t[:, i], f) for i in range(3)]; M = unit(M).astype(f32); q = c.probe(p, 2, 4, 14); ao = D.ao(p, M, far=150.); o.append(dict(name='용뉴', P=p + V(0, CROWN - 4, 0).astype(f32), N=M, T=t, ao=ao, cv=np.clip(q[:, 4] * 2.2 + q[:, 5] * 1.2, -1, 1)))
        return dict(lod=o, put=[[0, 0]], hole=[])
crown = lambda r: 2973 + (CROWN - 2973) * (1 - (r / 712) ** 2); base = lambda x: crown(abs(x)) - 6
# ── 담기
def zig(a): return np.where(a >= 0, a * 2, -a * 2 - 1)
def planes(a, by): h = 1 << (8 * by - 1); d = zig((np.diff(np.asarray(a, 'i8'), prepend=0) + h) % (2 * h) - h); return b''.join(((d >> (8 * i)) & 255).astype('u1').tobytes() for i in range(by))
def octa(n): n = np.where(np.linalg.norm(np.nan_to_num(n), axis=1, keepdims=True) > .5, n, (0., 1., 0.)); n = n / np.abs(n).sum(1, keepdims=True); x, y = n[:, 0].copy(), n[:, 1].copy(); m = n[:, 2] < 0; x2, y2 = (1 - np.abs(y)) * np.where(x >= 0, 1, -1), (1 - np.abs(x)) * np.where(y >= 0, 1, -1); return np.where(m, x2, x), np.where(m, y2, y)
def pack(g):
    o, T = order(g['P'], g['T']); P, N, ao, cv = (g[k][o] for k in ('P', 'N', 'ao', 'cv')); lo, hi = P.min(0), P.max(0); q = np.round((P - lo) / (hi - lo) * 65535).astype('i8'); ox, oy = octa(N); raw = b''.join(planes(q[:, i], 2) for i in range(3)) + b''.join(planes(np.round((v * .5 + .5) * 1023), 2) for v in (ox, oy)) + planes(np.round(np.clip(ao, 0, 1) ** .7 * 127) * 2, 1) + planes(np.round(np.clip(cv * .7 * .5 + .5, 0, 1) * 127) * 2, 1)
    f = T.ravel().astype('i8'); high = np.maximum.accumulate(np.r_[-1, f])[:-1] + 1; code = high - f; raw += b''.join(((code >> (8 * i)) & 255).astype('u1').tobytes() for i in range(3)); return dict(nv=len(P), nt=len(T), lo=[round(float(x), 3) for x in lo], hi=[round(float(x), 3) for x in hi]), raw
ALL = ('sangdae', 'frame', 'fig0', 'fig1', 'dangjwa', 'hadae', 'ring', 'pipe', 'dragon')
if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else D + '/web/src/bell.bin.gz'; ONLY = os.environ.get('ONLY', ','.join(ALL)).split(','); cache = os.path.join(tempfile.gettempdir(), 'divine_bell_parts'); os.makedirs(cache, exist_ok=True); G = {}
    for n in ALL:
        f = f'{cache}/{n}.pkl'
        if n in ONLY or not os.path.exists(f): G[n] = make(n); [g.pop(k, None) for g in G[n]['lod'] for k in ('flat', 'fn')]; pickle.dump(G[n], open(f, 'wb'))
        else: G[n] = pickle.load(open(f, 'rb'))
        say(n, [len(g['T']) for g in G[n]['lod']])
    s = shell([h for n in ALL for h in G[n]['hole']]); G['shell'] = dict(lod=[s], put=[[0, 0]], hole=[]); say('몸통', len(s['T'])); H, Rw, at = [], [], 0
    for n, g in G.items():
        L = []
        for x in g['lod']: h, raw = pack(x); h['at'], h['len'] = at, len(raw); at += len(raw); L.append(h); Rw.append(raw)
        H.append(dict(name=n, label=g['lod'][0]['name'], put=g['put'], lod=L)); say(f"  {n}: {[l['nt'] for l in L]} {sum(len(gzip.compress(r, 6)) for r in Rw[-len(L):]) / 1e6:.2f}MB")
    j = json.dumps(dict(parts=H, holes=[[round(float(v), 5) for v in h] for n in ALL for h in G[n]['hole']]), ensure_ascii=False, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(out, 'wb').write(gzip.compress(struct.pack('<I', len(j)) + j + b''.join(Rw), 9, mtime=0)); say(os.path.getsize(out) / 1e6, 'MB', sum(len(p['put']) * p['lod'][0]['nt'] for p in H), '삼각형(모두 가까이)')
