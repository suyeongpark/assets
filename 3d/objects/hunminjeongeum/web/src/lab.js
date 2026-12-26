import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { noiseTex } from '../../../../shared/noise.js';
import { strokes, compose } from './jamo.js';
import { PAPER, GLYPH } from './paper.js';
// 글자의 원리: 한지 판 앞에 획 조각과 입의 단면을 세운다. 판의 가운데가 (0, .25, 0), 앞이 +z
const std = o => new THREE.MeshStandardMaterial(o), EM = .23, TH = .055;
export const SHAPES = {        // 입의 모양. tongue: 혀 윤곽의 점들(혀뿌리 앞에서 혀끝을 돌아 뒤로), g: 겹쳐 보일 획, lips: 입술을 다문 정도
  ㄱ: { name: 'ㄱ 어금닛소리(아음)', text: '혀뿌리가 목구멍을 막는 모양입니다. 혀의 뒤쪽이 올라가 여린입천장에 붙으면 숨이 막혔다가 터집니다.', orig: '牙音ㄱ、象舌根閉喉之形', tongue: [[2.7, 3.6], [2.15, 4.35], [2.9, 4.75], [4.1, 5.35], [5.35, 6.02], [6.2, 5.5], [6.35, 3.6], [5.2, 2.75], [3.6, 2.95]], g: [['b', 3.05, 5.75, 6.05, 5.75], ['b', 6.05, 5.75, 6.05, 2.9]], lips: 0, mark: [5.5, 6.05] },
  ㄴ: { name: 'ㄴ 혓소리(설음)', text: '혀끝이 윗잇몸에 닿는 모양입니다. 앞은 세로로 서고 몸은 낮게 눕습니다.', orig: '舌音ㄴ、象舌附上腭之形', tongue: [[2.75, 3.7], [1.95, 5.0], [2.12, 6.02], [3.0, 5.35], [4.3, 4.72], [5.7, 4.5], [6.15, 3.4], [5.2, 2.75], [3.7, 2.95]], g: [['b', 2.3, 6.15, 2.3, 4.25], ['b', 2.3, 4.25, 5.6, 4.25]], lips: 0, mark: [2.12, 6.12] },
  ㅁ: { name: 'ㅁ 입술소리(순음)', text: '다문 입의 모양입니다. 한자 口(입 구)와 같은 꼴로 썼습니다.', orig: '脣音ㅁ、象口形', tongue: [[2.7, 3.7], [1.98, 4.75], [2.6, 5.2], [3.9, 5.25], [5.2, 4.95], [6.0, 4.3], [6.15, 3.2], [5.2, 2.75], [3.7, 2.95]], g: [['b', -.05, 6.5, 1.75, 6.5], ['b', -.05, 4.7, 1.75, 4.7], ['b', -.05, 6.5, -.05, 4.7], ['b', 1.75, 6.5, 1.75, 4.7]], lips: 1, mark: [.75, 5.6] },
  ㅅ: { name: 'ㅅ 잇소리(치음)', text: '이의 모양입니다. 혀끝이 윗니 뒤에 다가가 좁은 틈으로 숨이 샙니다.', orig: '齒音ㅅ、象齒形', tongue: [[2.7, 3.7], [1.92, 4.95], [2.25, 5.78], [3.3, 5.7], [4.7, 5.05], [5.85, 4.5], [6.15, 3.3], [5.2, 2.75], [3.7, 2.95]], g: [['b', 1.72, 6.55, .85, 4.95], ['b', 1.72, 6.55, 2.6, 4.95]], lips: 0, mark: [1.72, 5.75] },
  ㅇ: { name: 'ㅇ 목구멍소리(후음)', text: '목구멍의 모양입니다. 위에서 본 목구멍처럼 둥급니다.', orig: '喉音ㅇ、象喉形', tongue: [[2.7, 3.6], [2.05, 4.45], [2.7, 4.8], [3.9, 4.85], [5.1, 4.7], [5.9, 4.1], [6.1, 3.2], [5.2, 2.7], [3.7, 2.9]], g: [['o', 6.85, 2.2, .95]], lips: 0, mark: [6.85, 2.2] },
};
export const ADD = [['ㄱ', 'ㅋ'], ['ㄴ', 'ㄷ', 'ㅌ'], ['ㅁ', 'ㅂ', 'ㅍ'], ['ㅅ', 'ㅈ', 'ㅊ'], ['ㅇ', 'ㆆ', 'ㅎ']];
const ADDN = { ㅋ: 1, ㄷ: 1, ㅌ: 1, ㅂ: 2, ㅍ: 2, ㅈ: 1, ㅊ: 1, ㆆ: 1, ㅎ: 1 };
const ease = u => { u = Math.min(1, Math.max(0, u)); return 1 - (1 - u) ** 3; };

export function makeLab(P) {
  const lab = new THREE.Group(), pieces = new THREE.Group(), head = new THREE.Group(); lab.add(pieces, head); lab.visible = false; const HU = { uFib: P.U.uFib, uNz: P.U.uNz, uAtlas: P.U.uAtlas, uRows: P.U.uRows };
  const paper = std({}); paper.onBeforeCompile = s => { Object.assign(s.uniforms, HU); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', 'vec3 transformed=position; vP=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;\n' + GLYPH(P.D) + '#define FOX 0.\n' + PAPER).replace('#include <map_fragment>', 'float hg; vec2 q=vP.xy*100.+vec2(40.,30.); vec3 c=hanji(q,33.,9.,hg)*vec3(1.04,1.05,1.08); vec2 e=vec2(.41,.265)-abs(vP.xy); float d=min(e.x,e.y)*100.; c*=mix(.78,1.,smoothstep(0.,2.5,d)); diffuseColor.rgb=mix(c,vec3(.20,.07,.03),smoothstep(.05,.02,abs(d-1.2))*.7);'); };
  const board = new THREE.Mesh(new RoundedBoxGeometry(.82, .53, .012, 3, .003), paper); board.position.set(0, .25, -.006); board.receiveShadow = true; lab.add(board);
  const wood = std({ color: 0x2a140a, roughness: .45 }); for (const [w, h, x, y] of [[.86, .022, 0, .526], [.86, .022, 0, -.026], [.022, .574, -.42, .25], [.022, .574, .42, .25]]) { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, .034, 3, .005), wood); m.position.set(x, y, 0); m.castShadow = m.receiveShadow = true; lab.add(m); }
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), std({ color: 0x1a1714, roughness: 1 })); wall.position.set(0, .3, -.20); wall.receiveShadow = true; lab.add(wall);

  // ── 획 조각. 먹빛 옻칠. part마다 살짝 다른 빛깔, 더해진 획은 붉다가 먹빛이 된다
  const INK = [0x0d0b0a, 0x0c1420, 0x14100a, 0x3a0a06].map(c => new THREE.Color(c)), RED = new THREE.Color(0xa3200f); let list = [], time = 0;
  function piece(s) {                                               // 네모 크기 1, y 아래로
    let g; if (s[0] === 'b') { const [, x0, y0, x1, y1, w] = s, L = Math.hypot(x1 - x0, y1 - y0) + w; g = new RoundedBoxGeometry(L, w, TH, 4, w * .16); g.rotateZ(-Math.atan2(y1 - y0, x1 - x0)); g.translate((x0 + x1) / 2, -(y0 + y1) / 2, 0); }
    else if (s[0] === 'd') { const r = s[3], b = .012; g = new THREE.LatheGeometry([[0, -TH / 2], [r - b, -TH / 2], [r, -TH / 2 + b], [r, TH / 2 - b * 1.4], [r - b * .5, TH / 2 - b * .5], [r - b * 1.6, TH / 2], [0, TH / 2 + b * .6]].map(p => new THREE.Vector2(...p)), 48); g.rotateX(Math.PI / 2); g.translate(s[1], -s[2], 0); }
    else { const [, x, y, rx, ry, w] = s, sh = new THREE.Shape(), b = .01; sh.absellipse(0, 0, rx + w / 2 - b, ry + w / 2 - b, 0, Math.PI * 2); const h = new THREE.Path(); h.absellipse(0, 0, rx - w / 2 + b, ry - w / 2 + b, 0, Math.PI * 2); sh.holes.push(h); g = new THREE.ExtrudeGeometry(sh, { depth: TH - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 48 }); g.translate(x, -y, -TH / 2 + b); }
    const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ roughness: .42, clearcoat: .5, clearcoatRoughness: .3 })); m.castShadow = m.receiveShadow = true; return m;
  }
  const clear = () => { for (const p of list) { pieces.remove(p.m); p.m.geometry.dispose(); p.m.material.dispose(); } list = []; };
  // at: 판 위의 가운데(m), size: 글자 네모의 크기(m), fresh(s, i): 새로 더해지는 획이면 순서, 아니면 -1
  function glyph(st, at, size, fresh = () => -1, delay = 0) {
    st.forEach((s, i) => { const m = piece(s), n = fresh(s, i); m.scale.setScalar(size); m.position.set(at[0] - size / 2, at[1] + size / 2, TH / 2 * size + .0006); m.updateMatrix(); pieces.add(m); list.push({ m, z: m.position.z, x: m.position.x, y: m.position.y, t0: time + delay + (n < 0 ? 0 : .35 + n * .45), fresh: n >= 0, from: n < 0 ? .06 : .22, part: s.part || 0 }); });
  }
  // ── 입의 단면. 단위 1 = 3.2cm, 얼굴은 왼쪽을 본다
  const K = .0385, V = pts => pts.map(p => new THREE.Vector2(...p)), blob = (pts, n = 90, t = .5) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), true, 'catmullrom', t).getSpacedPoints(n).slice(0, -1).map(p => new THREE.Vector2(p.x, p.y));
  head.scale.setScalar(K); head.position.set(-.215, .035, 0); const flesh = (c, r = .62) => { const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: .25, clearcoatRoughness: .5 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, HU); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', 'vec3 transformed=position; vP=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform sampler2D uNz;').replace('#include <map_fragment>', 'diffuseColor.rgb*=.86+.22*texture2D(uNz,vP.xy*.13).r+.10*texture2D(uNz,vP.xy*.9).g;'); }; return m; };
  const ext = (shape, depth, mat, z, b = .09) => { const g = new THREE.ExtrudeGeometry(shape, { depth: depth - b * 2, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 4, curveSegments: 24 }); g.translate(0, 0, z + b); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; head.add(m); return m; };
  const FACE = [[3.0, 11.5], [1.75, 10.6], [1.35, 9.4], [1.42, 8.75], [1.1, 8.1], [.45, 7.15], [.32, 6.85], [.62, 6.62], [1.05, 6.55], [.98, 6.3]], LOW = [[1.0, 4.95], [1.12, 4.6], [.95, 4.15], [1.15, 3.55], [1.9, 3.15], [3.4, 2.75], [4.6, 2.2], [4.95, 1.3], [4.9, 0], [8.9, 0], [9.0, 2.2], [9.35, 4.2], [10.05, 6.3], [10.1, 8.6], [9.0, 10.8], [6.9, 12.0], [4.8, 12.1]];
  const face = new THREE.Shape(); face.setFromPoints(blob([...FACE, [1.25, 5.95], [1.35, 5.6], [1.25, 5.25], ...LOW], 260));
  const air = V([[1.05, 6.78], [.72, 7.0], [1.35, 7.55], [2.1, 8.1], [3.6, 8.45], [5.3, 8.2], [6.5, 7.6], [7.2, 6.6], [7.42, 5.0], [7.4, 3.2], [7.55, 1.6], [7.5, 0.25], [6.2, 0.25], [6.25, 1.5], [6.45, 2.6], [5.6, 2.3], [4.2, 2.45], [2.6, 3.1], [1.95, 3.9], [1.72, 4.75], [1.2, 5.2], [1.3, 5.62], [1.2, 6.0], [1.68, 6.2], [2.3, 6.55], [3.6, 6.72], [5.0, 6.62], [5.9, 6.2], [6.45, 5.6], [6.75, 5.72], [6.5, 6.35], [5.8, 6.98], [4.6, 7.3], [3.0, 7.25], [1.9, 6.95]]);
  const airS = new THREE.Path(new THREE.SplineCurve([...air, air[0]]).getPoints(260).slice(0, -1)); face.holes.push(airS); ext(face, .9, flesh(0xcf9a72), .0, .07);
  { const back = new THREE.Shape(); back.setFromPoints(blob([...FACE, [1.35, 5.95], [1.45, 5.6], [1.35, 5.25], ...LOW], 200)); ext(back, .16, flesh(0x5b1f1a, .8), .0, .04); }
  const bone = std({ color: 0xe9dfc6, roughness: .4 }), tooth = (up, x, y) => { const s = new THREE.Shape(); const k = up ? -1 : 1; s.moveTo(x - .22, y); s.bezierCurveTo(x - .26, y + k * .35, x - .1, y + k * .75, x + .02, y + k * .8); s.bezierCurveTo(x + .14, y + k * .7, x + .24, y + k * .3, x + .2, y); s.closePath(); return ext(s, .55, bone, .22, .05); }; tooth(true, 1.72, 6.35); tooth(false, 1.80, 4.55);
  { const s = new THREE.Shape(); s.setFromPoints(blob([[1.9, 6.6], [2.6, 6.85], [3.8, 6.98], [4.9, 6.9], [4.9, 6.98], [3.8, 7.08], [2.6, 6.98]], 60)); ext(s, .94, bone, .0, .03); }
  const lipM = flesh(0xb35a4c, .5), lips = [[[1.0, 6.5], [.62, 6.25], [.72, 5.86], [1.12, 5.8], [1.45, 6.05], [1.4, 6.45]], [[1.05, 4.75], [.72, 5.0], [.78, 5.32], [1.15, 5.36], [1.45, 5.1], [1.4, 4.8]]].map(p => { const s = new THREE.Shape(); s.setFromPoints(blob(p, 50)); return ext(s, 1.02, lipM, 0, .12); });
  const tongueM = flesh(0xb84a48, .42); let pts = SHAPES.ㄱ.tongue.map(p => [...p]), goalPts = SHAPES.ㄱ.tongue, lip = 0, lipGoal = 0, tongue = null; const tongueGeo = () => { const s = new THREE.Shape(); s.setFromPoints(blob(pts, 84, .5)); const g = new THREE.ExtrudeGeometry(s, { depth: .42, bevelSize: .2, bevelThickness: .24, bevelOffset: -.2, bevelSegments: 5, curveSegments: 8 }); g.translate(0, 0, .30); return g; };
  tongue = new THREE.Mesh(tongueGeo(), tongueM); tongue.castShadow = tongue.receiveShadow = true; head.add(tongue);
  const glow = new THREE.Mesh(new THREE.TorusGeometry(.42, .045, 10, 40), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); glow.position.z = 1.35; head.add(glow);

  let mode = null, still = true;
  const api = {
    group: lab, get moving() { return !still; },
    organ(c) { clear(); mode = 'organ'; head.visible = true; const S = SHAPES[c]; goalPts = S.tongue; lipGoal = S.lips; still = false; const w = .34, o = S.g.map(q => q[0] === 'o' ? ['o', q[1], -q[2], q[3], q[3], w] : ['b', q[1], -q[2], q[3], -q[4], w]); glow.position.x = S.mark[0]; glow.position.y = S.mark[1];
      o.forEach((s, i) => { const k = 1; const m = piece(s.map((v, j) => j ? v * k : v)); m.scale.set(K, K, K * 6); m.position.set(head.position.x, head.position.y, 1.42 * K); pieces.add(m); list.push({ m, z: 1.42 * K + .006, x: m.position.x, y: m.position.y, t0: time + .9 + i * .22, fresh: true, from: .16, part: 0, stay: true }); });
      glyph(strokes(c), [.275, .30], .20, (s, i) => i, .9); },
    add(row, step) { clear(); mode = 'add'; head.visible = false; still = false; const R = ADD[row], n = R.length, W = .25; R.forEach((c, i) => { if (i > step) return; const st = strokes(c), k = ADDN[c] || 0, prev = i ? strokes(R[i - 1]) : [], isNew = s => c === 'ㅋ' ? s === st[2] : c === 'ㄷ' ? s === st[0] : c === 'ㅌ' ? s === st[3] : c === 'ㅈ' ? s === st[0] : c === 'ㅊ' ? s === st[0] : c === 'ㆆ' ? s === st[0] : c === 'ㅎ' ? s === st[0] : c === 'ㅂ' ? s === st[0] || s === st[1] : c === 'ㅍ' ? s === st[0] || s === st[3] : false; glyph(st, [(i - (n - 1) / 2) * W, .255], .20, (s, j) => i === step && i > 0 && isNew(s) ? 0 : -1); }); },
    vowel(c) { clear(); mode = 'vowel'; head.visible = false; still = false; const st = strokes(c); let k = 0; glyph(st, [0, .255], .36, s => s[0] === 'd' ? 1 + k++ : 0); if (c === 'ㆍ') { list.forEach(p => p.t0 = time + .2); } },
    build(o) { clear(); mode = 'build'; head.visible = false; still = false; const st = compose(o); glyph(st, [0, .25], .36, s => s.part); list.forEach(p => p.plain = true); },
    skip() { list.forEach(p => p.t0 = -9); pts = goalPts.map(p => [...p]); lip = lipGoal; },
    tick(dt) {
      time += dt; let busy = false; const c = new THREE.Color();
      for (const p of list) { const u = (time - p.t0) / .55, e = ease(u); if (u < 3.6) busy = true; p.m.visible = u > 0; p.m.position.set(p.x, p.y, p.z + (1 - e) * p.from); const k = p.fresh ? 1 - Math.min(1, Math.max(0, (u - 1.6) / 1.8)) : 0; p.m.material.color.copy(c.copy(INK[p.part] || INK[0]).lerp(RED, p.stay ? .92 : p.plain ? 0 : k * .95)); }
      if (head.visible) { let d = 0; for (let i = 0; i < pts.length; i++) for (const a of [0, 1]) { const g = goalPts[i][a] - pts[i][a]; d = Math.max(d, Math.abs(g)); pts[i][a] += g * (1 - Math.exp(-dt * 5)); } const l = lipGoal - lip; lip += l * (1 - Math.exp(-dt * 6)); if (d > .004 || Math.abs(l) > .003) { busy = true; tongue.geometry.dispose(); tongue.geometry = tongueGeo(); lips[0].position.y = -lip * .17; lips[1].position.y = lip * .29; } glow.scale.setScalar(1 + .12 * Math.sin(time * 3)); }
      const r = busy || !still; still = !busy; return r;
    },
  }; return api;
}
