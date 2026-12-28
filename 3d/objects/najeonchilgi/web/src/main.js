import * as THREE from 'three';
import { $, q, btn, mark, markView, toggle, timeBar, cutTo, ready } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { makeRenderer, orbit, makeComposer, warm, cleanPass, fitWindow, flight, glide } from '../../../../shared/stage.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { loadInlay, bakeMap, najeon, U, irid, LEAF, STAMEN, HEART, PETAL } from './inlay.js';
import { W, D, H, LID, BODY, GAP, LIP, TRAY, buildBody, buildLid, buildTray } from './box.js';
import { makeRoom, LIGHTS } from './room.js';
import { makePiece, THICK, ZOOM } from './piece.js';
import { makeCut } from './cut.js';
import { STEPS, TELL, PIECE, NAMES, MARKS } from './tell.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, wide = () => innerWidth > 640 && innerWidth > innerHeight * .9, UP = V3(0, 1, 0), RD = Math.PI / 180;
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .004, 30), ctl = orbit(camera, renderer, { minDistance: .03, maxDistance: 2, rotateSpeed: .6 }), T = ctl.target;
const { comp } = makeComposer(renderer, scene, camera, .10, .45, 1.0); comp.insertPass(cleanPass(), 1);
const style = new Style({ comp, camera });
const K = await loadInlay(); bakeMap(renderer); const room = makeRoom(renderer, scene);

// ── 상자
const own = { uLay: { value: new THREE.Vector4(1, 1, 1, 1) }, uFin: { value: new THREE.Vector4(1, 1, 1, 1) } }, mat = najeon(own), matNow = najeon(own, true), boxG = new THREE.Group(), body = new THREE.Mesh(buildBody(), mat), lid = new THREE.Mesh(buildLid(), mat), tray = new THREE.Mesh(buildTray(), mat); boxG.add(body, lid, tray); scene.add(boxG);
for (const m of [body, lid, tray]) m.castShadow = m.receiveShadow = true;
const fresh = { uLay: { value: new THREE.Vector4(1, 1, 1, 1) }, uFin: { value: new THREE.Vector4(1, 1, 1, 0) } }, pieceG = makePiece(fresh), cutG = makeCut(K, fresh); pieceG.visible = cutG.visible = false; scene.add(pieceG, cutG); pieceG.position.set(0, .115, 0); pieceG.rotation.set(.30, -.18, 0);
function place(o) {                                                          // o: 열린 정도. 뚜껑을 들어 옆에 놓고, 속상자를 꺼내 놓는다
  const f = wide(), a = ease(o / .72), b = ease((o - .28) / .72), up = (k, h) => Math.sin(Math.min(1, k * 1.0) * Math.PI) ** .7 * h, L = f ? [-.375, 0, .035, .22] : [0, 0, -.285, 0], R = f ? [.315, 0, .215, -.22] : [0, 0, .262, 0], y0 = (BODY + GAP) * .001, t0 = (BODY + LIP + .1) * .001;
  lid.position.set(L[0] * ease((a - .25) / .75), y0 * (1 - a) + up(a, .13), L[2] * ease((a - .25) / .75)); lid.rotation.y = L[3] * a; tray.position.set(R[0] * ease((b - .3) / .7), t0 * (1 - b) + TRAY.h * .001 * b + up(b, .10), R[2] * ease((b - .3) / .7)); tray.rotation.y = R[3] * b; renderer.shadowMap.needsUpdate = true;
}
// 면 위의 자리(mm)를 장면의 자리로. 뚜껑은 닫혀 있을 때의 자리다
const FACE = Object.fromEntries(K.faces.map((f, i) => [f.name, i])), OUT = [V3(0, 1, 0), V3(0, 0, 1), V3(0, 0, -1), V3(-1, 0, 0), V3(1, 0, 0), V3(0, 0, 1), V3(0, 0, -1), V3(-1, 0, 0), V3(1, 0, 0)];
function onFace(f, u, v, off = 0) { const X = W / 2, Z = D / 2, y = f < 5 ? BODY + GAP + v : v, k = f === 0 ? [u - X, H, Z - v] : f === 1 || f === 5 ? [u - X, y, Z] : f === 2 || f === 6 ? [X - u, y, -Z] : f === 3 || f === 7 ? [-X, y, u - Z] : [X, y, Z - u]; return V3(...k).multiplyScalar(.001).addScaledVector(OUT[f], off); }
const nearest = (f, kind, u, v) => { let b = 1e9, r = 0; for (let i = K.faces[f].from; i < K.faces[f].to; i++) if ((K.R[i * 8 + 3] | 0) === kind) { const d = Math.hypot(K.R[i * 8] - u, K.R[i * 8 + 1] - v); if (d < b) { b = d; r = i; } } return [K.R[r * 8], K.R[r * 8 + 1]]; };

// ── 옛 장석의 자리와 원래 크기의 테두리
const line = (pts, c, o = 1) => { const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); return l; }, markG = new THREE.Group(), bigG = new THREE.Group(); scene.add(markG, bigG);
for (const [, f, u, v, w, h] of MARKS) { const i = FACE[f], r = w < 15, n = r ? 24 : 4, P = Array.from({ length: n }, (_, k) => r ? [Math.cos(k / n * 6.2832) * w / 2, Math.sin(k / n * 6.2832) * w / 2] : [[-1, -1], [1, -1], [1, 1], [-1, 1]][k].map((s, a) => s * [w, h][a] / 2)).map(([x, y]) => onFace(i, u + x, v + y, .0012)); markG.add(line(P.flatMap((p, k) => [p, P[(k + 1) % n]]), 0xffc060)); }
{ const x = .2375, z = .125, y = .255, c = .040, yl = .187, P = [[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z]], M = P.map(p => [p[0], yl, p[2]]), Q = P.map(p => [p[0] - Math.sign(p[0]) * c, y, p[2] - Math.sign(p[2]) * c]), S = P.map(p => [p[0], yl + .028, p[2]]), E = []; for (const R of [P, M, S, Q]) R.forEach((p, i) => E.push(V3(...p), V3(...R[(i + 1) % 4]))); P.forEach((p, i) => E.push(V3(...p), V3(...S[i]), V3(...S[i]), V3(...Q[i]))); bigG.add(line(E, 0xd8c8a8, .55)); bigG.position.y = .001; }

// ── 상태
let step = clamp(+(q.get('t') ?? 8), 0, 8), playing = false, open = q.has('open') ? 1 : 0, openTo = open, marks = q.has('marks'), big = q.has('big'), sweep = q.has('sweep'), dirty = true, view = '', fly = null, auto = q.get('spin') !== '0', az0 = 0, phase0 = 0, held = false, time = 0, picked = { kind: PETAL, T: 352 };
const setStep = s => { step = s; dirty = true; };
function applyStep() { const c = k => clamp(step - k, 0, 1); own.uLay.value.set(c(0), c(1), c(2), c(3)); own.uFin.value.set(c(4), c(5), c(6), c(7)); for (const m of [body, lid, tray]) m.material = step > 7.9999 ? matNow : mat; const i = Math.min(8, Math.ceil(step - 1e-6)); $('#hour').value = step; $('#clock b').textContent = view === '한 조각' ? '자개 한 조각' : view === '단면' ? '단면' : STEPS[i][0]; $('#clock span').textContent = view === '한 조각' || view === '단면' ? '' : STEPS[i][2]; document.querySelectorAll('.marks span').forEach((m, k) => m.classList.toggle('on', k === i)); }

// ── 시점. at(): [카메라, 바라보는 곳]. near, far: 다가가고 물러날 거리, sway: 좌우로 천천히 흔드는 각도
const far = (p, t, k) => [t.clone().add(p.sub(t).multiplyScalar(k)), t], flowerAt = (f, u, v, d, k = .55) => { const [x, y] = nearest(FACE[f], f === 'top' && v < 24 ? HEART : STAMEN, u, v), c = onFace(FACE[f], x, y), n = OUT[FACE[f]]; return [c.clone().addScaledVector(n, d).add(V3(k * d * .55, n.y ? 0 : k * d * .45, n.y ? d * k * 1.1 : 0)), c]; };
const VIEWS = {
  전체: { near: .20, far: 1.8, sway: .60, at: () => far(V3(-.36, .43, .74), V3(0, .083, 0), wide() ? 1 : 1.95) },
  앞면: { near: .10, far: 1.6, sway: .42, at: () => far(V3(.05, .13, .66), V3(wide() ? .008 : 0, .097, .06), wide() ? 1.1 : 1.98) },
  '뚜껑 무늬': { near: .10, far: 1.6, sway: .30, at: () => far(V3(0, .70, .32), V3(0, .19, .004), wide() ? 1 : 1.75) },
  '국화 한 송이': { near: .022, far: .5, sway: .50, at: () => flowerAt('bodF', 150, 92, wide() ? .058 : .066) },
  '모란 띠': { near: .022, far: .5, sway: .45, at: () => flowerAt('top', 190, 13, wide() ? .072 : .085, .8) },
  모서리: { near: .03, far: .7, sway: .45, at: () => far(V3(.262, .262, .205), V3(.146, .182, .076), wide() ? .92 : 1.15) },
  '열어 보기': { near: .15, far: 2.1, sway: .40, open: true, at: () => wide() ? [V3(-.11, .86, 1.05), V3(-.048, .045, .048)] : [V3(-.28, 1.40, 1.02), V3(0, .05, -.01)] },
  '한 조각': { near: .07, far: 1.0, sway: .60, piece: true, at: () => far(V3(-.05, .325, .30), V3(0, .101, .012), wide() ? 1.10 : 1.9) },
  단면: { near: .07, far: 1.3, sway: .38, cut: true, at: () => wide() ? far(V3(-.05, .265, .50), V3(.026, .050, .035), 1.05) : far(V3(-.09, .245, .46), V3(.004, .040, .035), 2.15) },
};
const f = fitWindow({ renderer, comp, camera, fov: p => p ? 36 : 30, lift: .42, after: (w, h) => { const P = $('#panel').offsetHeight; document.documentElement.style.setProperty('--ph', P + 'px'); if (wide()) { camera.setViewOffset(w, h, w > 1000 ? 105 : 60, P * .42, w, h); camera.updateProjectionMatrix(); } } }), { px, size } = f;
// 카메라가 있을 수 없는 곳: 상자, 뚜껑, 속상자, 단면 토막의 속. inv로 물체 안의 자리를 구한다
const pv = V3(0, 0, 0), M = .006, within = (o, p, w, y0, y1, d) => { pv.copy(p).sub(o.position).applyAxisAngle(UP, -o.rotation.y); return Math.abs(pv.x) < w / 2 + M && Math.abs(pv.z) < d / 2 + M && pv.y > y0 - M && pv.y < y1 + M; };
const solid = p => boxG.visible ? within(body, p, W * .001, 0, BODY * .001, D * .001) && !(open > .7 && p.y > .02 && Math.abs(p.x) < .145 && Math.abs(p.z) < .073) || within(lid, p, W * .001, 0, LID * .001, D * .001) || within(tray, p, TRAY.w * .001 + .008, -TRAY.h * .001, .003, TRAY.d * .001 + .008) : cutG.visible ? within(cutG, p, cutG.userData.w, 0, cutG.userData.h, .13) : pieceG.visible ? p.distanceTo(pieceG.position) < .055 : false, ground = (x, z) => Math.abs(x) < .66 && Math.abs(z) < .42 ? .010 : -.09;
const keys = moveKeys({ camera, ctl, ground, solid, box: [-2.2, 2.2, -2.2, 2.2, 1.8], walk: .06, max: .7, reach: 1, onStart: () => { setAuto(false); fly = null; view = ''; held = true; } });
function go(n, instant) {
  const v = VIEWS[n]; if (!v) return; const kind = v.piece ? 2 : v.cut ? 1 : 0, was = pieceG.visible ? 2 : cutG.visible ? 1 : 0; view = n; keys.stop(); held = false; markView(n); if (v.open) openTo = 1; else if (n !== '전체') openTo = 0; syncOpen(); dirty = true;
  const [p, t] = v.at(), move = () => { boxG.visible = !kind; cutG.visible = kind === 1; pieceG.visible = kind === 2; if (kind) { open = openTo; place(open); } fly = flight(camera, T, p, t, instant || kind !== was); if (instant || kind !== was) land(); renderer.shadowMap.needsUpdate = true; reach(); }; kind !== was && !instant ? cutTo(move) : move(); read();
}
function land() { camera.position.copy(fly.p1); T.copy(fly.t1); fly = null; phase0 = time; az0 = 0; }
const setAuto = v => { auto = v; spinB?.setAttribute('aria-pressed', v); if (v) { phase0 = time; az0 = 0; held = false; } }, reach = () => room.reach(openTo && boxG.visible ? (wide() ? .37 : .44) : .30);

// ── 조작
$('.marks').append(...STEPS.map((s, i) => { const e = document.createElement('span'); e.textContent = s[1]; e.dataset.n = i; e.onclick = () => { setPlay(false); target = i; }; return e; })); let target = null;
for (const n in VIEWS) btn('#views', n, () => { if (n === '한 조각' && view !== n) picked = { kind: PETAL, T: U.uPT.value }; go(n); }).dataset.v = n;
const setLight = (n, keep) => { room.set(n, keep); mark('#lights button', b => b.dataset.l === n); padPut(); }; for (const n in LIGHTS) btn('#lights', n, () => setLight(n), '', LIGHTS[n].tip).dataset.l = n;
const openB = toggle('#show', '뚜껑 열기', !!openTo, () => { openTo = openTo ? 0 : 1; go(openTo ? '열어 보기' : '전체'); reach(); return !!openTo; }), syncOpen = () => openB.setAttribute('aria-pressed', !!openTo);
const sweepB = toggle('#show', '빛 돌리기', sweep, () => (sweep = !sweep)); toggle('#show', '장석 자리', marks, () => { marks = !marks; if (marks && (!boxG.visible || openTo)) { openTo = 0; go('전체'); } read(); return marks; }); toggle('#show', '원래 크기', big, () => { big = !big; if (big) go('전체'); read(); return big; }); const spinB = toggle('#show', '자동 회전', auto, () => { setAuto(!auto); return auto; });
$('#fold').onclick = () => { const c = $('#card').classList.toggle('fold'); $('#fold').textContent = c ? '펴기' : '접기'; $('#fold').setAttribute('aria-expanded', !c); }; if (innerWidth <= 640) $('#fold').click();
const setPlay = timeBar({ playing: false, onPlay: v => { if (v) { target = null; if (step > 7.99) step = 0; if (!boxG.visible) go('전체'); } playing = v; dirty = true; }, onHour: h => { target = null; setStep(clamp(h, 0, 8)); } }); $('#thk').oninput = e => { U.uPT.value = +e.target.value; picked = { ...picked, T: +e.target.value }; };
// 빛: 원 안의 점이 빛이 오는 쪽이다. 가운데로 갈수록 높다. 화면에서 오른쪽 단추로 끌어도 옮겨진다
const pad = $('#pad'), dot = $('#pad i'), LIM = [.08, 1.45]; function padPut() { const r = (1 - (room.st.el - LIM[0]) / (LIM[1] - LIM[0])) * 46 + 2; dot.style.left = 50 + Math.sin(room.st.az) * r + '%'; dot.style.top = 50 + Math.cos(room.st.az) * r + '%'; pad.setAttribute('aria-valuetext', `높이 ${Math.round(room.st.el / RD)}도, 방향 ${Math.round(room.st.az / RD)}도`); }
const setDir = (az, el) => { room.st.az = az; room.st.el = clamp(el, ...LIM); room.aim(); padPut(); }, stopSweep = () => { if (sweep) { sweep = false; sweepB.setAttribute('aria-pressed', false); } }, fromPad = e => { const b = pad.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5, r = Math.min(.48, Math.hypot(x, y)); stopSweep(); setDir(Math.atan2(x, y), LIM[0] + (1 - Math.max(0, r - .02) / .46) * (LIM[1] - LIM[0])); };
pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); fromPad(e); }); pad.addEventListener('pointermove', e => { if (e.buttons) fromPad(e); }); pad.addEventListener('keydown', e => { const k = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .07], ArrowDown: [0, -.07] }[e.code]; if (k) { e.preventDefault(); e.stopPropagation(); stopSweep(); setDir(room.st.az + k[0], room.st.el + k[1]); } });
const cv = renderer.domElement; let down = null; cv.addEventListener('contextmenu', e => e.preventDefault()); cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, b: e.button, az: room.st.az, el: room.st.el, far: 0 }; }); addEventListener('pointermove', e => { if (!down) return; down.far = Math.max(down.far, Math.hypot(e.clientX - down.x, e.clientY - down.y)); if (down.b === 2) { stopSweep(); setDir(down.az + (e.clientX - down.x) * .006, down.el - (e.clientY - down.y) * .005); } });
// 자개를 누르면 그 조각을 크게 본다
const rayc = new THREE.Raycaster(), hitPiece = e => { if (!boxG.visible || step < 7) return null; pv.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, 0); rayc.setFromCamera(pv, camera); const h = rayc.intersectObjects([body, lid, tray], false)[0]; if (!h) return null; const g = h.object.geometry, F = g.attributes.aF, P = g.attributes.aP, f = Math.round(F.getX(h.face.a)); if (f > 8) return null; const b = h.barycoord, u = P.getX(h.face.a) * b.x + P.getX(h.face.b) * b.y + P.getX(h.face.c) * b.z, v = P.getY(h.face.a) * b.x + P.getY(h.face.b) * b.y + P.getY(h.face.c) * b.z; return K.pick(f, u, v); };
addEventListener('pointerup', e => { const d = down; down = null; if (!d || d.b || d.far > 5 || e.target !== cv) return; const p = hitPiece(e); if (p) { picked = p; U.uPT.value = p.T; go('한 조각'); } }); ctl.addEventListener('start', () => { held = true; });

// ── 설명 상자
const text = (s, t) => { const e = $(s); if (e.textContent !== t) e.textContent = t; }, rows = a => { $('#tab').innerHTML = a.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join(''); }, num = n => n.toLocaleString('ko-KR');
function read() {
  const piece = view === '한 조각', c = $('#card'); c.classList.toggle('piece', piece); text('#ttl', piece ? '왜 빛깔이 바뀌나' : view === '단면' ? '층의 차례' : '나전국화넝쿨무늬상자'); let s = piece ? PIECE : TELL[view] || TELL.전체;
  if (marks && !piece && view !== '단면') s = '지금은 장석이 하나도 없다. 노란 표시는 X선 사진에 못과 메운 구멍이 나타난 자리로, 옛 경첩, 자물쇠, 들쇠가 있던 곳으로 짐작한다. 앞뒤가 엇갈린 것으로 보아 뚜껑과 몸체의 방향이 바뀌었을 수 있다.'; else if (big && !piece && view !== '단면') s = '선으로 그린 상자는 영국박물관의 나전 경함(47.5 x 25 x 25.5cm)이다. 이 상자는 본디 그만한 경함이었는데 널을 잘라 작은 상자로 고친 것으로 짐작한다.';
  text('#say', s); if (piece) ray(); else if (view === '단면') rows([['나무', '침엽수, 약 8mm'], ['천', '삼베로 봄, 약 0.5mm'], ['골회', '약 0.6mm'], ['자개와 칠', '약 0.3mm']]); else rows([['크기', '33.0 x 18.5 x 19.4cm'], ['시대', '고려 후기(13세기로 추정)'], ['국화', `약 770송이 · 모형 ${num(K.info.국화)}`], ['연주문', `약 1,670개 · 모형 ${num(K.info.연주)}`], ['자개', `약 45,000조각 · 모형 ${num(K.info.자개)}`], ['금속 선', '황동, 굵기 0.3mm'], ['소장', '국립고궁박물관(보물)']]);
}
// 지금 보는 각도에서 세지는 파장. 판(1.63)과 막(1.43, 30nm)을 오가는 거리의 차이가 파장의 정수배일 때 세진다
const nrm = V3(0, 0, 0); let lastRay = '';
function ray() {
  nrm.set(0, 1, 0).applyQuaternion(pieceG.quaternion); const c = clamp(pv.copy(camera.position).sub(pieceG.position).normalize().dot(nrm), .05, 1), th = Math.acos(c), si = Math.sin(th), t = U.uPT.value, c1 = Math.sqrt(1 - (si / 1.63) ** 2), c2 = Math.sqrt(1 - (si / 1.43) ** 2), opd = 2 * (1.63 * t * c1 + 1.43 * 30 * c2), tag = `${picked.i}|${Math.round(th / RD)}|${Math.round(t)}`; if (tag === lastRay && $('#ray svg').childElementCount) return; lastRay = tag;
  const L = [1, 2, 3, 4, 5].map(m => [m, opd / m]).filter(a => a[1] > 395 && a[1] < 700), css = v => `rgb(${irid(v).map(x => Math.round(255 * clamp(x * .95, 0, 1) ** .4545)).join()})`, col = css(t * c1), y0 = 66, h = clamp(t * .105, 20, 56), a = Math.min(th, 1.22), tn = Math.tan(a), ti = Math.tan(Math.asin(si / 1.63)), x0 = 118, dx = h * ti, up = 60, R = (x, y, x1, y1, w, o, k) => `<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="${k}" stroke-width="${w}" opacity="${o}" fill="none"/>`; let g = '';
  for (let i = 0; i * h + y0 < 168; i++) { g += `<rect x="0" y="${(y0 + i * h).toFixed(1)}" width="284" height="${(h - 3).toFixed(1)}" fill="#d9d2c4" opacity="${(.17 - i * .025).toFixed(3)}"/>`; for (let k = -1; k < 6; k++) g += `<rect x="${k * 64 + (i % 2) * 32}" y="${(y0 + i * h).toFixed(1)}" width="1.5" height="${(h - 3).toFixed(1)}" fill="#0b0d12"/>`; }
  for (let i = 0; i < 3; i++) { const yb = y0 + i * h, xs = x0 + 2 * dx * i; if (yb > 166) break; if (i) { for (let j = 0; j < i; j++) g += R(x0 + dx * j, y0 + h * j, x0 + dx * (j + 1), y0 + h * (j + 1), 1.4, .75, '#fff') + R(x0 + dx * (2 * i - j - 1), y0 + h * (j + 1), x0 + dx * (2 * i - j), y0 + h * j, 1.6, .8, col); } g += R(xs, y0, xs + up * tn, y0 - up, 2.2, .95 - i * .15, col); }
  g += R(x0 - up * tn, y0 - up, x0, y0, 1.8, 1, '#fff') + `<path d="M${x0} ${y0}V8" stroke="#ffffff60" stroke-dasharray="3 3"/><text x="${x0 + 4}" y="15" fill="#fff" font-size="10.5" opacity=".8">${Math.round(th / RD)}°</text><text x="6" y="${(y0 + h * .5 + 3).toFixed(0)}" fill="#fff" font-size="10.5" opacity=".85">${Math.round(t)}nm</text>`; $('#ray svg').innerHTML = g; $('#sw').style.background = col; $('#thk').value = t; $('#thk').style.background = `linear-gradient(90deg,${Array.from({ length: 23 }, (_, i) => css((290 + i * 10) * c1)).join()})`; $('#ray label b').textContent = Math.round(t) + 'nm';
  rows([...(picked.i ? [['누른 조각', NAMES[picked.kind] + (picked.kind === PETAL ? '' : '(모양은 꽃잎으로 대신)')]] : []), ['보는 각도', Math.round(th / RD) + '도'], ['층 사이의 길 차이', num(Math.round(opd)) + 'nm'], ['세지는 파장', L.map(a => `${Math.round(a[1])}nm(1/${a[0]})`).join(', ') || '눈에 안 보임']]);
}

// ── 이름표
const box = $('#tags'); let shown = ''; const cam = V3(0, 0, 0);
function drawTags() {
  let L = []; if (!fly && cutG.visible) { const u = cutG.userData; L = [...u.zones.map(([t, p]) => [t, p, [0, -58]]), ...u.layers.map(([t, p], i) => [t, p, wide() ? [112, 34 - i * 36] : [0, 64 - i * 30]])]; if (!wide()) L = L.slice(6); } else if (!fly && marks && boxG.visible && open < .02) L = MARKS.filter(m => m[0] !== '두정 구멍' || 1).map(m => { const i = FACE[m[1]]; return [m[0], onFace(i, m[2], m[3], .001), [m[2] < K.faces[i].w / 2 ? -70 : 70, -70 - (m[4] < 15 ? m[2] * .25 : 0)], OUT[i]]; });
  if (big && boxG.visible && !fly && !marks) L = [['영국박물관 나전 경함의 크기', V3(.2375, .215, .125), [40, -46]]];
  const sig = L.map(l => l[0]).join(); if (sig !== shown) { box.replaceChildren(...L.flatMap(l => { const i = document.createElement('i'), e = document.createElement('div'); e.textContent = l[0]; return [i, e]; })); shown = sig; }
  L.forEach(([, p, [dx, dy], n], k) => { const ok = !n || cam.copy(camera.position).sub(p).normalize().dot(n) > .12; pv.copy(p).project(camera); const i = box.children[k * 2], e = box.children[k * 2 + 1], x = (pv.x + 1) / 2 * innerWidth, y = (1 - pv.y) / 2 * innerHeight, w = e.offsetWidth, X = clamp(x + dx, w / 2 + 6, innerWidth - w / 2 - (wide() && y + dy < $('#card').offsetHeight + 44 ? 346 : 6)), Y = clamp(y + dy, 46, innerHeight - $('#panel').offsetHeight - 40), vis = ok && pv.z < 1 && x > 0 && x < innerWidth && y > 0 && y < innerHeight - $('#panel').offsetHeight - 20; i.style.display = e.style.display = vis ? '' : 'none'; e.style.transform = `translate(${X - w / 2}px,${Y - 12}px)`; i.style.width = Math.hypot(X - x, Y - y) + 'px'; i.style.transform = `translate(${x}px,${y}px) rotate(${Math.atan2(Y - y, X - x)}rad)`; });
}

// ── 한 장면씩
let t0 = performance.now(), n = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - t0) / 1000); t0 = now; time += dt; n++; px.tick(dt); room.tick(time); if (room.st.p.k === 2 && n % 3 === 0) renderer.shadowMap.needsUpdate = true;
  if (playing) { step += dt * (step > 5 && step < 6 ? .17 : .27); dirty = true; if (step >= 8) { step = 8; setPlay(false); } } else if (target !== null) { const d = target - step; step = Math.abs(d) < dt * 1.6 ? target : step + Math.sign(d) * dt * 1.6; if (step === target) target = null; dirty = true; }
  if (open !== openTo) { open = clamp(open + Math.sign(openTo - open) * dt * .55, 0, 1); place(open); }
  if (sweep) setDir(room.st.az + dt * .42, .62 + .34 * Math.sin(time * .23)); if (dirty) { dirty = false; applyStep(); }
  markG.visible = marks && boxG.visible && open < .02; bigG.visible = big && boxG.visible; const v = VIEWS[view];
  if (fly) { if (glide(fly, dt, 1.5, camera, T, d => Math.min(.12, d * .14)) >= 1) land(); }
  else if (!keys.free && v && auto && !held) { const w = v.sway * Math.sin((time - phase0) * .22), a = w - az0; az0 = w; camera.position.sub(T).applyAxisAngle(UP, a).add(T); }
  ctl.minDistance = v?.near ?? .03; ctl.maxDistance = v?.far ?? 2; ctl.maxPolarAngle = 1.60; ctl.enabled = !fly; keys.move(dt); if (!fly) ctl.update();
  { const p = camera.position, g = ground(p.x, p.z); if (p.y < g) p.y = g; for (let i = 0; i < 60 && !keys.free && solid(p); i++) p.add(pv.copy(p).sub(T).normalize().multiplyScalar(.003)); if (!fly && !keys.free) camera.lookAt(T); }
  if (pieceG.visible && n % 3 === 0) ray(); drawTags(); comp.render(dt);
}
if (q.has('T')) { picked = { kind: PETAL, T: clamp(+q.get('T') || 352, 290, 510) }; U.uPT.value = picked.T; }
size(); place(open); setLight(LIGHTS[q.get('light')] ? q.get('light') : '전시실'); if (q.has('laz') || q.has('lel')) setDir(+(q.get('laz') ?? room.st.az / RD) * RD, +(q.get('lel') ?? room.st.el / RD) * RD); go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); if (q.has('open')) { openTo = open = 1; place(1); syncOpen(); } applyStep(); if (q.has('az')) { const v = VIEWS[view]; camera.position.sub(T).applyAxisAngle(UP, +q.get('az') * v.sway).add(T); held = true; } if (q.get('play') === '1') setPlay(true);
await warm(renderer, scene, camera, comp); comp.render();
if (import.meta.env.VITE_TEST) window.__nj = { K, U, room, camera, ctl, own, scene, renderer, comp, THREE };
requestAnimationFrame(t => { t0 = t; frame(t); ready(); });
