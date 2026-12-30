# singijeon.py가 끝에 부른다. usdz와 blend를 내보내고, SHOT이 있으면 그 이름으로 한 장 그려 본다
if E == 'all':
    # usdz의 재질은 꼭짓점의 빛깔을 곱하지 못하고 그림 한 장의 칸을 나누어 쓰지 못한다. 그래서 색, 거칠기, 요철을 그림에 바로 잇고 다 쓴 뒤에 되돌린다
    BACK, NRM = [], []
    for m in bpy.data.materials:
        T = m.node_tree; b = T.nodes['Principled BSDF']; I = {k: bpy.data.images[f'{m.name}_{k}'] for k in ('color', 'orm', 'normal')}; tex = {n.image.name: n for n in T.nodes if n.type == 'TEX_IMAGE'}
        a = np.empty(N * N * 4, 'f4'); I['color'].pixels.foreach_get(a); a = a.reshape(N, N, 4); s = a[..., :3]; q = np.where(s < .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4) * .80; o = np.empty(N * N * 4, 'f4'); I['orm'].pixels.foreach_get(o); o = o.reshape(N, N, 4); add = []
        for k, im in (('Base Color', img(m.name + '_usd', q[::-1])), ('Roughness', img(m.name + '_rough', np.repeat(o[::-1, :, 1:2], 3, 2), True))):
            n = T.nodes.new('ShaderNodeTexImage'); n.image = im; add.append(n); BACK.append((T, b.inputs[k].links[0].from_socket, b.inputs[k])); T.links.new(n.outputs[0], b.inputs[k])
        # 요철과 함께 모두 반으로 줄인 사본을 써서 용량을 낮춘다
        nt = next(n for n in T.nodes if n.type == 'TEX_IMAGE' and n.image == I['normal']); v = np.empty(N * N * 4, 'f4'); I['normal'].pixels.foreach_get(v); c = img(m.name + '_nrm', v.reshape(N, N, 4)[::-1, :, :3], True); nt.image = c; NRM.append((nt, I['normal'], c))
        for im in (c, *(n.image for n in add)):
            w = min(N, 512); im.scale(w, w); im.filepath_raw = f'{TMP}/{im.name}.png'; im.file_format = 'PNG'; im.save(); im.pack(); im.filepath_raw = im.filepath = f'//{im.name}.png'
        BACK.append((T, b.inputs['Metallic'].links[0].from_socket, b.inputs['Metallic'])); T.links.remove(b.inputs['Metallic'].links[0]); b.inputs['Metallic'].default_value = float(o[..., 2].mean()); BACK.append((T, None, add))
    outward.fix(); bpy.ops.wm.usd_export(filepath=HERE + '/singijeon.usdz', selected_objects_only=True, use_instancing=True, export_animation=False, export_custom_properties=False, convert_world_material=False)
    for T, s, d_ in BACK:
        if s: T.links.new(s, d_)
        else:
            for n in d_: im = n.image; T.nodes.remove(n); bpy.data.images.remove(im)
    for nt, im, c in NRM: nt.image = im; bpy.data.images.remove(c)
# 들판과 해와 카메라
from mathutils import Vector
W = bpy.data.worlds.new('Sky'); SC.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.50, .66, .90, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .75
S_ = coll('Scene'); me = bpy.data.meshes.new('Ground'); me.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)]); gm = bpy.data.materials.new('Ground'); gm.use_nodes = True; gb = gm.node_tree.nodes['Principled BSDF']; gb.inputs['Base Color'].default_value = (.40, .31, .20, 1); gb.inputs['Roughness'].default_value = .95; me.materials.append(gm); S_.objects.link(bpy.data.objects.new('Ground', me))
su = bpy.data.lights.new('Sun', 'SUN'); su.energy = 4.2; su.angle = .009; su.color = (1, .93, .82); so = bpy.data.objects.new('Sun', su); so.rotation_euler = Vector((-.45, .62, -.75)).to_track_quat('-Z', 'Y').to_euler(); S_.objects.link(so)
def look(n, a, b, lens): c = bpy.data.cameras.new(n); c.lens = lens; o = bpy.data.objects.new(n, c); o.location = a; o.rotation_euler = (Vector(b) - Vector(a)).to_track_quat('-Z', 'Y').to_euler(); S_.objects.link(o); return o
CAM = {'cart': look('CamCart', (3.2, -3.4, 1.9), (-.15, 0, .75), 45), 'all': look('CamAll', (6.5, -9.5, 4.2), (.8, 0, .7), 38), 'bench': look('CamBench', (.7, -6.0, 2.2), (.7, -3.2, .70), 30), 'rack': look('CamRack', (.4, -2.2, 1.5), (.4, 3.2, 1.0), 34)}; SC.camera = CAM['cart']; SC.render.resolution_x, SC.render.resolution_y = 1300, 800; SC.view_settings.view_transform = 'AgX'
bpy.ops.object.select_all(action='DESELECT'); bpy.context.preferences.filepaths.save_version = 0
if E == 'all': outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=HERE + '/singijeon.blend', compress=True)
if os.environ.get('SHOT'):
    SC.render.engine = 'BLENDER_EEVEE_NEXT' if os.environ.get('EEVEE') else 'CYCLES'; SC.cycles.samples = 24; SC.cycles.use_denoising = False; SC.render.image_settings.file_format = 'JPEG'
    for k in os.environ.get('CAM', 'cart').split(','): SC.camera = CAM[k]; SC.render.filepath = f"{os.environ['SHOT']}_{k}.jpg"; bpy.ops.render.render(write_still=True)
