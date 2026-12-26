"""빚은 동상을 삼각형 수를 줄인 그물로 만든다. 오래 걸리므로 결과를 CACHE 폴더(환경 변수)에 두고 다시 쓴다."""
import bpy, os, numpy as np, inspect, hashlib, time
import sculpt, statues
CACHE = os.environ.get('CACHE'); Q = float(os.environ.get('COARSE', 1))      # COARSE=2면 두 배 성기게(미리보기)
# 이름: (빚는 함수, 칸 크기[m], 삼각형 수, 재질)
CAST = dict(YiHead=('yi_head', .0068, 46000, 'BronzeDark'), YiBody=('yi_body', .0125, 108000, 'BronzeDark'), SejongHead=('sejong_head', .0070, 38000, 'BronzeGold'), SejongBody=('sejong_body', .0115, 72000, 'BronzeGold'), Book=('book', .0078, 36000, 'BronzeGold'), Screen=('screen', .0125, 50000, 'BronzeGold'))
def raw(fn, h):
    k = hashlib.md5((inspect.getsource(sculpt)+inspect.getsource(statues)+f'{fn}{h}').encode()).hexdigest()[:12]; p = CACHE and f'{CACHE}/{fn}_{k}.npz'
    if p and os.path.exists(p): d = np.load(p); return d['v'], d['q'], d['o']
    t = time.time(); f = getattr(statues, fn)(); v, q = sculpt.mesh(f, h); n = np.zeros_like(v); a, b, c, d = v[q].transpose(1, 0, 2); m = np.cross(c-a, d-b); [np.add.at(n, q[:, i], m) for i in range(4)]; n /= np.linalg.norm(n, axis=1)[:, None]+1e-12
    o = sculpt.occlusion(f, v, n); print('빚음', fn, len(v), round(time.time()-t, 1), 's', flush=True)
    if p: np.savez(p, v=v, q=q, o=o)
    return v, q, o
def cast(name, mats, coll):
    fn, h, tri, m = CAST[name]; v, q, o = raw(fn, h*Q); me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(q.size); me.loops.foreach_set('vertex_index', q.ravel().astype(np.int32)); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(q), 4, np.int32)); me.update()
    c = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); k = np.ones((len(v), 4), np.float32); k[:, :3] = (.25+.75*np.clip(o, 0, 1)**1.3)[:, None]; c.data.foreach_set('color', k.ravel())
    ob = bpy.data.objects.new(name, me); coll.objects.link(ob); d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tri/(2*len(q))); d.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); new = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.clear(); ob.data = new; bpy.data.meshes.remove(me); new.name = name; new.materials.clear(); new.materials.append(mats(m)); new.shade_smooth(); return ob
