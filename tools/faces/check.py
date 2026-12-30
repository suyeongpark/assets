"""꺼낸 장면(out/<이름>.bin)에서 뒤집힌 면을 계산으로 찾는다: python check.py [이름…]      이름이 없으면 꺼낸 것 모두

세 가지를 센다.
  닫힘  구멍 없이 닫힌 조각은 면의 도는 방향으로 부피를 셈하면 양수여야 한다. 음수면 안팎이 뒤집혔다
  거울  크기를 음수로 놓은 물체는 모든 면이 뒤집힌다. 여럿을 한 번에 그리는 메시(InstancedMesh)는 three.js가 바로잡지 못한다
  보임  열린 조각은 둘레에서 바라보아, 맨 먼저 보이는 면이 뒷면인 조각을 찾는다. 앞면만 그리는 면의 뒷면은 화면에서 구멍으로 보인다
'보임'에는 실내에서만 보라고 만든 벽처럼 일부러 그렇게 둔 것도 섞인다. look.mjs로 찍어 보고 가린다
"""
import collections
import json
import pathlib
import struct
import sys
import numpy as np
from embreex.mesh_construction import TriangleMesh
from embreex.rtcore_scene import EmbreeScene
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

OUT = pathlib.Path(__file__).parent/'out'
FRONT, BACK, LIMIT = 0, 1, 9_000_000      # three.js의 FrontSide와 BackSide, 한 장면에 담을 삼각형 수
ROUNDS, VIEWS, RAYS = 14, 90_000, 6      # 되풀이하는 수, 한 번에 볼 조각 수, 한 자리에서 쏘는 수

unit = lambda v: v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-20)
normals = lambda T: np.cross(T[:, 1]-T[:, 0], T[:, 2]-T[:, 0])


class Scene:
    def __init__(s, path):
        b = path.read_bytes(); n = struct.unpack('<I', b[:4])[0]; s.head = json.loads(b[4:4+n]); s.data = memoryview(b)[4+n:]
        s.meshes, s.shapes, s.cut = s.head['meshes'], [s.shape(q) for q in s.head['shapes']], {}

    def read(s, r, kind='<f4'): return np.frombuffer(s.data[r[0]:r[0]+r[1]*4], kind).copy()

    def shape(s, q):
        """점, 삼각형, 삼각형마다 쓰는 재질의 번호"""
        V = np.nan_to_num(s.read(q['pos']).reshape(-1, 3).astype(float)); F = s.read(q['idx'], '<u4').astype(int) if q['idx'] else np.arange(len(V)); mat = np.zeros(len(F)//3, int)
        for a, n, m in q['groups']: mat[a//3:None if n < 0 else (a+n)//3] = m or 0
        a, n = q['range']; F = F[a:None if n < 0 else a+n]; F = F[:len(F)//3*3].reshape(-1, 3); mat = mat[a//3:a//3+len(F)]; ok = (F < len(V)).all(1); return V, F[ok], mat[ok]

    def places(s, m): return s.read(m['at']).reshape(-1, 4, 4)

    def single(s, m):
        """앞면만 그리는 삼각형"""
        side = np.array([q['side'] for q in m['mats']]); return side[np.minimum(s.shapes[m['shape']][2], len(side)-1)] == FRONT

    def pieces(s, m):
        """삼각형마다 조각의 번호(앞면만 그리는 것이 아니면 -1)와, 조각마다 닫혔는지"""
        key = m['shape'], tuple(q['side'] for q in m['mats'])
        if key not in s.cut: V, F, _ = s.shapes[m['shape']]; k = np.nonzero(s.single(m))[0]; L = np.full(len(F), -1); ids, l, closed = split(V, F[k]) if len(k) else ([], [], np.zeros(0, bool)); L[k[ids]] = l; s.cut[key] = L, closed
        return s.cut[key]


def split(V, F):
    """변을 서로 반대로 지나는 이웃끼리 한 조각으로 묶는다. 모든 변에 그런 이웃이 있으면 닫힌 조각이다"""
    size = np.ptp(V, 0).max() or 1; q, same = np.unique(np.round(V/size*4e5).astype(np.int64), axis=0, return_inverse=True); T = same.reshape(-1)[F]
    ids = np.nonzero((T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 2] != T[:, 0]))[0]; T = T[ids]; m = len(T)
    if not m: return ids, np.zeros(0, int), np.zeros(0, bool)
    a, b = T.T.ravel(), np.roll(T, -1, 1).T.ravel(); face = np.tile(np.arange(m), 3); go, back = a*len(q)+b, b*len(q)+a; o = np.argsort(go, kind='stable'); j = np.minimum(np.searchsorted(go[o], back), len(o)-1); hit = go[o][j] == back
    n, label = connected_components(coo_matrix((np.ones(hit.sum(), np.int8), (face[hit], face[o[j[hit]]])), shape=(m, m)), directed=False); closed = np.ones(n, bool); closed[label[face[~hit]]] = False; return ids, label, closed


def solids(s):
    """닫힌 조각의 부피와 거울로 놓인 물체"""
    done, rows, count = set(), [], 0
    for m in s.meshes:
        V, F, _ = s.shapes[m['shape']]; key = m['shape'], tuple(q['side'] for q in m['mats'])
        if not len(F) or FRONT not in key[1]: continue
        if m['mirrored']: rows.append(('거울', m['mirrored'], m, None, 0))
        if key in done: continue
        done.add(key); L, closed = s.pieces(m); k = L >= 0; l, n = L[k], len(closed); I = s.places(m)
        if not n or not len(I): continue
        T = (V@I[0][:3, :3]+I[0][3, :3])[F[k]]; N = normals(T)*(-1 if m['flipped'] else 1); area = np.bincount(l, np.linalg.norm(N, axis=1)/2, n); C = T.mean(1); mid = np.stack([np.bincount(l, C[:, i], n) for i in range(3)], 1)/np.maximum(np.bincount(l, minlength=n), 1)[:, None]
        volume = np.bincount(l, np.einsum('ij,ij->i', C-mid[l], N)/6, n); good = closed & (abs(volume) > 1e-4*np.maximum(area, 1e-30)**1.5); wrong = good & (volume < 0); count += int(good.sum())
        if wrong.any(): i = np.argmax(np.where(wrong, area, 0)); rows.append(('닫힘', int(wrong.sum()), m, mid[i], area[i]**.5))
    return rows, count


def sight(s, rng):
    """장면을 통째로 놓고, 시점에서 막힘 없이 갈 수 있는 자리에서 조각을 바라본다"""
    use = [m for m in s.meshes if not all(q['clear'] or q['side'] == BACK for q in m['mats']) and len(s.shapes[m['shape']][1])]
    if not use: return [], 0
    main = collections.Counter(m['scene'] for m in use if m['shown']).most_common(1)[0][0]; T, owner, piece, single, flip, first, total, base = [], [], [], [], [], [], 0, 0
    for m in sorted((m for m in use if m['scene'] == main), key=lambda m: len(s.shapes[m['shape']][1])):
        V, F, _ = s.shapes[m['shape']]; I = s.places(m); I = I[::max(1, -(-len(I)*len(F)//400_000))]; L, closed = s.pieces(m)
        for M in I: T.append((V@M[:3, :3]+M[3, :3])[F].astype(np.float32)); piece.append(np.where(L >= 0, L+base, -1)); first.append(base); owner.append(m); single.append(s.single(m)); flip.append(np.full(len(F), -1 if m['flipped'] else 1, np.int8)); base += len(closed); total += len(F)
        if total > LIMIT: break
    of = np.repeat(np.arange(len(T)), [len(t) for t in T]); T, piece, single, flip = (np.concatenate(q) for q in (T, piece, single, flip)); N = normals(T)*flip[:, None]; world = EmbreeScene(); TriangleMesh(world, T); k = piece >= 0
    low = np.full((base, 3), np.inf, np.float32); high = -low
    for i in range(3): np.minimum.at(low, piece[k], T[k, i]); np.maximum.at(high, piece[k], T[k, i])
    size = np.linalg.norm(np.where(np.isfinite(high-low), high-low, 0), axis=1); have = np.nonzero(high[:, 0] >= low[:, 0])[0]; first = np.array(first)
    mine = np.searchsorted(first, have, 'right')-1; o = np.lexsort((rng.random(len(have)), mine)); turn = np.empty(len(have), int); n = np.unique(mine[o], return_counts=True)[1]; turn[o] = np.concatenate([np.arange(x) for x in n]) if len(n) else []      # 물체마다 고르게 뽑는다
    pick = have[turn < max(60, VIEWS//max(1, len(n)))]; pick = pick[np.argsort(-size[pick])][:VIEWS]; tri = np.nonzero(k)[0]; tri = tri[np.argsort(piece[tri], kind='stable')]; a, b = (np.searchsorted(piece[tri], np.arange(base), q) for q in ('left', 'right'))
    shoot = lambda o, d, q='INTERSECT': world.run(o.astype(np.float32), d.astype(np.float32), query=q); eyes = np.array(s.head['eyes'] or np.zeros((0, 3))).reshape(-1, 3); front, back = np.zeros(base), []
    for _ in range(ROUNDS):
        e, z, D = np.arcsin(rng.uniform(.05, .97, len(pick))), rng.uniform(0, 2*np.pi, len(pick)), size[pick]; cam = (low[pick]+high[pick])/2+np.stack([np.cos(e)*np.cos(z), np.sin(e), np.cos(e)*np.sin(z)], 1)*(D*rng.uniform(.8, 2.5, len(pick)))[:, None]
        free = shoot(cam, np.tile([0, 1, 0], (len(cam), 1))) < 0      # 하늘이 트였거나, 시점까지 곧게 이어지는 자리
        if len(eyes): d = eyes[rng.integers(len(eyes), size=len(cam))]-cam; free |= shoot(cam, unit(d), 'DISTANCE') > np.linalg.norm(d, axis=1)*.999
        p = np.repeat(pick[free], RAYS); cam = np.repeat(cam[free], RAYS, 0); d = unit(T[tri[a[p]+(rng.random(len(p))*(b[p]-a[p])).astype(int)]].mean(1)-cam); h = shoot(cam, d); ok = h >= 0; h, d = h[ok], d[ok]; ok = single[h] & (piece[h] >= 0); h, away = h[ok], np.einsum('ij,ij->i', N[h], d)[ok] > 0
        back.append(h[away]); np.add.at(front, piece[h[~away]], 1)
    back = np.concatenate(back); two = layered(np.unique(back), T, N, of, single); two = np.isin(back, two); behind = np.bincount(piece[back[~two]], minlength=base); front += np.bincount(piece[back[two]], minlength=base); bad = np.nonzero((behind >= 6) & (behind > .85*(behind+front)))[0]; by = collections.defaultdict(list)
    for i in bad[np.argsort(-size[bad])]: by[id(owner[np.searchsorted(first, i, 'right')-1])].append(i)
    meshes = {id(m): m for m in owner}; return [('보임', len(q), meshes[k], (low[i]+high[i])/2, size[i]) for k, L in by.items() for q in [L] for i in L[:3]], int((behind+front > 0).sum())


def layered(ids, T, N, of, single):
    """같은 자리에 반대로 도는 면이 겹친 삼각형. 천이나 얇은 판을 두 겹으로 만든 것이라 흠이 아니다"""
    if not len(ids): return ids
    near = np.nonzero(np.isin(of, np.unique(of[ids])) & single)[0]; C, U = T.mean(1), unit(N); size = np.linalg.norm(np.ptp(T[ids], axis=1), axis=1); d, i = cKDTree(C[near]).query(C[ids], k=min(16, len(near))); q = near[np.asarray(i).reshape(len(ids), -1)]
    facing = np.einsum('ij,ikj->ik', U[ids], U[q]) < -.97; flat = abs(np.einsum('ij,ikj->ik', U[ids], C[q]-C[ids][:, None])) < np.maximum(2e-4, size*.004)[:, None]; return ids[(facing & flat & (np.asarray(d).reshape(len(ids), -1) < size[:, None]*.6)).any(1)]


def main():
    names = sys.argv[1:] or sorted(p.stem for p in OUT.glob('*.bin')); found = 0
    for name in names:
        s = Scene(OUT/f'{name}.bin'); a, closed = solids(s); b, seen = sight(s, np.random.default_rng(0)); found += len(a)+len(b); print(f'== {name}: 닫힌 조각 {closed}개, 바라본 조각 {seen}개, 의심 {len(a)+len(b)}줄', flush=True)
        for kind, n, m, at, size in a+b: print(f"  {kind} {n}개 | {m['name'][:60]} | {m['mats'][0]['name']} | "+('' if at is None else ','.join(f'{v:.2f}' for v in at)+f',{size:.2f}'))
    return 1 if found else 0


if __name__ == '__main__': sys.exit(main())
