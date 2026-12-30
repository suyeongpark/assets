"""성당 안의 간접광을 미리 셈해 web/src/light.bin.gz로 저장한다. 1.25m마다 놓은 점에서 사방으로 빛줄기를 쏘아, 여섯 방향에서 오는 빛을 네 갈래로 나눠 적는다.
갈래: 0 = +y쪽 창, 1 = -y쪽 창, 2 = 제단과 정면 쪽의 창과 문, 3 = 등불. 화면은 시각마다 갈래의 세기를 바꿔 더한다. 벽에서 되비친 빛도 두 번까지 넣는다"""
import time
import numpy as np
from math import pi
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from kit import IMG, SIZE
import pack
ALB = dict(Plaster=.78, BrickIn=.42, BrickRib=.40, BrickGray=.36, Tile=.66, Marble=.76, White=.8, Granite=.5, Pew=.10, WoodDark=.06, Wood=.22, Carpet=.08, Cloth=.8, Gold=.45, Paint=.3, Pipe=.6, Bronze=.12, DoorRed=.06)
def bake(WEB, OBJ, lamps, rings):
    t0 = time.time(); V, F, A = [], [], []; W = []; tex = None
    from PIL import Image; import io
    g = np.asarray(Image.open(io.BytesIO(IMG['glass'].packed_file.data)).convert('L').resize((256, 256), Image.BOX)).astype(float)/255; g = (g**2.2)
    for o in OBJ:
        G = o.parent.name
        if G not in ('In', 'InOrgan', 'Glass', 'Out'): continue
        me = o.data; m = me.materials[0].name; k = len(V); M = o.matrix_world
        if m in ('Crystal', 'Lamp', 'Brass', 'Iron', 'Wax', 'Flame'): continue
        V += [tuple(M @ v.co) for v in me.vertices]; me.calc_loop_triangles(); uv = me.uv_layers[0].data if me.uv_layers else None
        for t in me.loop_triangles:
            F.append([k+i for i in t.vertices])
            if G == 'Glass': n = t.normal; u = np.mean([uv[l].uv for l in t.loops], 0); L = g[min(255, int((1-u[1])*256)), min(255, int(u[0]*256))]*.6+.10; A.append(-(1+(0 if n.y > .5 else 1 if n.y < -.5 else 2)+L*.5))
            else: A.append(ALB.get(m, .3) if G != 'Out' else 0.)
    B = BVHTree.FromPolygons(V, F, all_triangles=True); A = np.array(A); ST = 1.25; X = np.arange(1.9, 61.95, ST); Y = np.arange(-12.5, 12.6, ST); Zz = np.arange(1.15, 18.7, ST); nx, ny, nz = len(X), len(Y), len(Zz); P = np.stack(np.meshgrid(X, Y, Zz, indexing='ij'), -1).reshape(-1, 3); NR = 384; print('빛 점', len(P), '면', len(F), flush=True)
    i = np.arange(NR)+.5; ph = np.arccos(1-2*i/NR); th = pi*(1+5**.5)*i; D = np.stack([np.cos(th)*np.sin(ph), np.sin(th)*np.sin(ph), np.cos(ph)], 1); DV = [Vector(d) for d in D]; AX = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float); C = np.maximum(0, D@AX.T)*4/NR; ax = np.argmax(np.abs(D), 1)*2
    HI = np.full((len(P), NR), -1, int); HP = np.zeros((len(P), NR, 3), 'f4'); HN = np.zeros((len(P), NR, 3), 'f4'); back = np.zeros(len(P))
    for a, p in enumerate(P):
        v = Vector(p)
        for b, d in enumerate(DV):
            h = B.ray_cast(v, d)
            if h[0] is None: continue
            HI[a, b] = h[2]; HP[a, b] = h[0]; n = h[1]
            if n.dot(d) > 0: back[a] += 1
            HN[a, b] = n if n.dot(d) < 0 else -n
    print('빛줄기', round(time.time()-t0), '초', flush=True); al = np.where(HI >= 0, A[HI], 0.); direct = np.zeros((len(P), 6, 4)); isg = al < 0
    for k in range(3): q = isg & (np.floor(-al)-1 == k); direct[:, :, k] = np.where(q, (np.mod(-al, 1.))*2, 0.)@C
    door = (HI < 0) & (HP[..., 0] == 0) & (P[:, None, 0] < 16) & (D[None, :, 0] < -.2) & (np.abs(D[None, :, 2]) < .5); direct[:, :, 2] += (door*1.2)@C
    LP = np.array(list(lamps)+list(rings)+[[52.6, 3.5, 11.0, 4.], [52.6, -3.5, 11.0, 4.], [12.4, 2.2, 12.6, 1.6], [12.4, -2.2, 12.6, 1.6]])      # 끝의 넷은 제단과 오르간을 비추는, 2층 띠에 숨긴 등
    for a, p in enumerate(P):
        d = LP[:, :3]-p; r = np.linalg.norm(d, axis=1); 
        for j in np.argsort(r)[:14]:
            if r[j] > 14: break
            u = d[j]/max(r[j], .3); h = B.ray_cast(Vector(p), Vector(u), max(.01, r[j]-.55))
            if h[0] is None: direct[a, :, 3] += LP[j, 3]*np.maximum(0, AX@u)/max(r[j], .9)**2*1.6
    x, y = P[:, 0], abs(P[:, 1]); bad = (back > NR*.30) | (x < 9.9) & (y > 2.5) | (x < 41.4) & (y > 11.05)      # 벽 속과, 정면 벽과 측랑 벽의 바깥에 놓인 점은 버리고 안쪽의 점으로 채운다
    def fill(E):
        G = E.reshape(nx, ny, nz, 24).copy(); ok = (~bad).reshape(nx, ny, nz)
        for _ in range(5):
            s = np.zeros_like(G); c = np.zeros(ok.shape)
            for ax_ in range(3):
                for sh in (1, -1):
                    q = np.roll(ok, sh, ax_); e = np.roll(G, sh, ax_); sl = [slice(None)]*3; sl[ax_] = 0 if sh == 1 else -1; q = q.copy(); q[tuple(sl)] = False; s += e*q[..., None]; c += q
            n = ~ok & (c > 0); G[n] = s[n]/c[n][:, None]; ok |= n
        return G
    E = direct.copy(); hp = HP.reshape(-1, 3); f = (hp-[X[0], Y[0], Zz[0]])/ST; f = np.clip(f, 0, [nx-1.001, ny-1.001, nz-1.001]); i0 = f.astype(int); w = f-i0; hn = HN.reshape(-1, 3); sg = np.stack([np.where(hn[:, k] >= 0, 2*k, 2*k+1) for k in range(3)], 1); n2 = hn**2; alb = np.where(isg | (HI < 0), 0, al).reshape(-1)
    for bounce in range(3):
        G = fill(E).reshape(nx, ny, nz, 6, 4); R = np.zeros((len(hp), 4))
        for c in range(8):
            dx, dy, dz = c & 1, c >> 1 & 1, c >> 2 & 1; k = (w[:, 0] if dx else 1-w[:, 0])*(w[:, 1] if dy else 1-w[:, 1])*(w[:, 2] if dz else 1-w[:, 2])
            for a in range(3): R += (k*n2[:, a])[:, None]*G[i0[:, 0]+dx, i0[:, 1]+dy, i0[:, 2]+dz, sg[:, a]]
        R *= alb[:, None]; R = R.reshape(len(P), NR, 4); E = direct+np.einsum('pri,rd->pdi', R, C)
    G = fill(E).reshape(nx, ny, nz, 6, 4); mx = np.percentile(G.reshape(-1, 4), 99.7, 0); Q = np.round(np.sqrt(np.clip(G/mx, 0, 1))*255).astype(np.uint8); K = pack.Pack(); K.D.update(n=[nx, ny, nz], o=[float(X[0]), float(Y[0]), float(Zz[0])], st=ST, mx=[round(float(v), 4) for v in mx]); K.put('e', 'u1', Q.transpose(3, 2, 1, 0, 4).ravel()); K.save(WEB+'/light.bin.gz'); print('빛', nx, ny, nz, '막힌 점', int(bad.sum()), mx.round(3), '가운데', G[25, 10, 1].round(3).tolist(), round(time.time()-t0), '초', flush=True)
