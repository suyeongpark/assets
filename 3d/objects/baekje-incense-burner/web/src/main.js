import * as THREE from 'three';
import { $, q, btn, mark, markView, toggle, cutTo, ready } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { say, t as txt } from '../../../../shared/locale.js';
import { makeRenderer, orbit, makeComposer, warm, cleanPass, fitWindow, flight, glide } from '../../../../shared/stage.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { U, PROJ } from './metal.js';
import { makeBurner } from './burner.js';
import { makeSmoke, makeFlow } from './smoke.js';
import { makeRoom, LIGHTS } from './room.js';
import { FIND } from './story.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = x => x * x * (3 - 2 * x), compact = () => innerWidth <= 640, wide = () => innerWidth > 640;
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .006, 30), ctl = orbit(camera, renderer, { minDistance: .03, maxDistance: 2.6, rotateSpeed: .55, maxPolarAngle: 1.75 }), T = ctl.target; scene.background = new THREE.Color(0);
const { comp, bloom } = makeComposer(renderer, scene, camera, .16, .55, 1.0); comp.insertPass(cleanPass(), 1); const syncCompact = () => document.body.classList.toggle('compact', compact()); syncCompact(); addEventListener('resize', syncCompact);
const style = new Style({ comp, camera });
const room = makeRoom(scene, renderer, U), burner = await makeBurner(), { parts } = burner; scene.add(burner.group); const smoke = makeSmoke(scene, burner.H), flow = makeFlow(burner.H, U); scene.add(flow);

// ── 상태. open: 분해, cut: 단면, dig: 발견 이야기의 장(-1이면 아님)
let light = LIGHTS[q.get('light')] ? q.get('light') : '전시실', open = q.has('open') ? 1 : 0, openTo = open, cut = q.has('cut') ? 1 : 0, cutTo_ = cut, dig = -1, mud = 0, mudTo = 0, sink = 0, sinkTo = 0, picked = null, glow = 0, dirty = true, auto = q.get('spin') !== '0', time = 0;
smoke.power = clamp(+(q.get('power') ?? .6), 0, 1); smoke.wind = clamp(+(q.get('wind') ?? .12), 0, 1); const L0 = V3(0, 0, 0);
function setLight(n, keep) { if (!keep) light = n; const L = room.set(n); smoke.light.uCol.value.set(...L.smoke); smoke.light.uAmb.value.set(...L.amb); smoke.light.uL.value.set(...(n === '전시실' ? LIGHTS[n].a.p : L.key.p)); mark('#lights button', b => !keep && b.dataset.l === n); dirty = true; bloom.strength = n === '촛불' ? .15 : .12; }
const LIFT = { phoenix: 228, lid: 150, bowl: 62, dragon: 0 };
function pose() { const o = ease(open); for (const k in LIFT) parts[k].o.position.y = LIFT[k] * o; for (const k in smoke.off) smoke.off[k] = LIFT[k] * o; const e = open > .02; smoke.on.chest = smoke.on.up = e || dig >= 0 ? 0 : 1; smoke.on.coal = e && dig < 0 ? 1 : 0; const c = ease(cut); burner.setCut(cut > .001); U.uCut.value = .118 * (1 - c) + .0002; U.uCutY.value = .2425; smoke.cut = cut > .6; if (dig < 0) room.aim(o); flow.visible = cut > .9 && open < .02; flow.material.uniforms.uO.value = clamp((cut - .9) * 10, 0, 1); burner.group.position.y = -sink; dirty = true; }

// ── 시점. at(): [카메라, 바라보는 곳]   turn: 끝없이 돌기, 아니면 sway만큼 좌우로
const ph = () => wide() ? 1 : 1.42, VIEWS = {
  전체: { turn: 1, near: .16, far: 2.6, at: () => { const o = openTo, k = ph() * (1 + .40 * o), x = wide() ? .085 : 0; const c = Math.cos(.50), n = Math.sin(.50); return [V3(1.47 * k * n + x * c, .435 + .17 * o, 1.47 * k * c - x * n), V3(x * c, .312 + .115 * o, -x * n)]; } },
  봉황: { sway: .24, near: .07, far: 1.2, at: () => { const y = openTo * .228, k = ph(); return [V3(.122 * k, .598 + y, .310 * k), V3(wide() ? .020 : 0, .566 + y, wide() ? -.010 : 0)]; } },
  산: { turn: 1, near: .06, far: 1.4, at: () => { const y = openTo * .15, k = ph(); return [V3(.09 * k, .475 + y, .50 * k), V3(wide() ? .028 : 0, .414 + y, 0)]; } },
  악사: { turn: 1, near: .05, far: .9, at: () => { const y = openTo * .15, k = ph(); return [V3(-.02, .497 + y, .235 * k), V3(wide() ? .014 : 0, .472 + y, 0)]; } },
  연꽃: { turn: 1, near: .06, far: 1.2, at: () => { const y = openTo * .062, k = ph(); return [V3(.13 * k, .292 + y, .37 * k), V3(wide() ? .024 : 0, .290 + y, 0)]; } },
  용: { sway: .36, near: .07, far: 1.2, at: () => { const k = ph(), x = wide() ? .03 : 0; return [V3(.405 * k, .206, .115 * k), V3(x * .27, .170, .026 - x * .95)]; } },
  받침: { sway: 1.0, near: .07, far: 1.2, at: () => { const k = ph(); return [V3(-.28 * k, .215 * k, -.30 * k), V3(0, .025, 0)]; } } };
const WARM = new THREE.Color(0xffcf96); let view = '', fly = null, az = 0, phase = 0, held = false, sway = .6, turn = false;
const { px, size } = fitWindow({ renderer, comp, camera, fov: p => p ? 38 : 30, lift: .5, after: () => { document.documentElement.style.setProperty('--ph', $('#panel').offsetHeight + 'px'); PROJ.value = camera.projectionMatrix; } });
const topY = () => dig >= 0 ? .06 : .02, ground = (x, z) => Math.hypot(x, z) < .27 && dig < 0 ? topY() : dig >= 0 ? .16 : -.8, W0 = V3(0, 0, 0), solid = p => burner.inside(W0.copy(p).setY(p.y + sink), .010);
const keys = moveKeys({ camera, ctl, ground, solid, box: [-3.2, 3.6, -2.4, 4.5, 2.1], walk: .06, max: 1.2, reach: 1.2, onStart: () => { setAuto(false); fly = null; view = ''; held = true; } });
const setAuto = v => { auto = v; spinB?.setAttribute('aria-pressed', v); if (v) { phase = 0; az = 0; } };
function moveTo(p, t, instant, o) { keys.stop(); held = false; sway = o.sway || .5; turn = !!o.turn; ctl.minDistance = o.near ?? .03; ctl.maxDistance = o.far ?? 2.6; fly = flight(camera, T, p, t, instant); if (instant) land(); }
function land() { camera.position.copy(fly.p1); T.copy(fly.t1); fly = null; phase = 0; az = 0; }
function go(n, instant) { const v = VIEWS[n]; if (!v) return; if (dig >= 0) endDig(); view = n; markView(n); moveTo(...v.at(), instant, v); if (picked) { picked = null; card(); } }

// ── 찾아보기: 그 인물 앞으로 다가가 잠깐 빛나게 한다
const byName = (part, name) => parts[part].items.find(i => i.name === name), MUSIC = FIND[0][1], ALL = FIND.flatMap(([, l]) => l);
function find(f, instant) { foldC = false;
  if (dig >= 0) endDig(); if (cutTo_) setCut(0); const it = byName(f[1], f[2]); picked = f; view = ''; markView(''); U.uPick.value = it.key; glow = it.r > .06 ? .55 : 1.25; const y = openTo * LIFT[f[1]] * .001, k = compact() ? 1.35 : 1; let c = it.c.clone(), d;
  if (f[2] === '봉황' || f[2] === '용') { const [p, t] = VIEWS[f[2]].at(); moveTo(p, t, instant, VIEWS[f[2]]); return card(); }
  c.y += y; const a = it.a * Math.PI / 180, tip = /봉우리의 새/.test(f[2]), D = clamp(it.r * 4.7, .058, .15) * k; d = tip ? V3(Math.sin(a + 1.0), .10, Math.cos(a + 1.0)) : V3(Math.sin(a), f[1] === 'bowl' ? -.12 : .16, Math.cos(a)); if (MUSIC.includes(f)) d.set(Math.sin(a + .30), .12, Math.cos(a + .30)); d.normalize(); const p = c.clone().addScaledVector(d, D), r = V3(Math.cos(a), 0, -Math.sin(a)), s = V3(c.x, c.y, c.z).addScaledVector(r, wide() ? D * .10 : 0).setY(c.y); for (let i = 0; i < 30 && solid(p); i++) p.addScaledVector(d, .004); moveTo(p, s, instant, { sway: .42, near: .035, far: .6 }); card();
}
// ── 발견 이야기
function showDig(i) { foldC = false; const first = dig < 0; dig = i; picked = null; const f = () => { if (first) { if (cut) { cut = cutTo_ = 0; cutB.setAttribute('aria-pressed', false); } open = openTo = 0; openB.setAttribute('aria-pressed', false); } room.showPit(i < 2); mudTo = [.86, .52, 0][i]; sinkTo = [.225, .012, 0][i]; if (first || i === 2) { mud = i === 2 ? .52 : .86; sink = i === 2 ? 0 : .225; } setLight(i < 2 ? '햇빛' : '전시실', true); if (i < 2) digLight(); pose(); view = ''; markView(''); const k = ph(), x = wide() ? .10 : 0; if (i === 0) moveTo(V3(.50 * k + x, .55 * k, .62 * k), V3(x, .13, 0), first, { sway: .4, near: .15, far: 1.3 }); if (i === 1) moveTo(V3(-.42 * k + x, .60, .92 * k), V3(x, .28, 0), false, { sway: .4, near: .15, far: 1.4 }); if (i === 2) moveTo(V3(.34 * k + x, .46, 1.12 * k), V3(x, .33, 0), true, { sway: .4, near: .15, far: 1.5 }); }; first || i === 2 ? cutTo(f) : f(); digB.setAttribute('aria-pressed', true); card(); }
function digLight() { room.key.position.set(-1.0, 2.5, 1.7); room.key.intensity = room.key.userData.i = 30; room.key.decay = 2; room.key.angle = .42; room.key.penumbra = .9; room.key.color.set(0xfff2e0); const c = room.key.shadow.camera; c.near = 1; c.far = 5; room.key.shadow.bias = -.0002; scene.environmentIntensity = .42; scene.background.set(0x050403); dirty = true; }
function endDig() { dig = -1; mud = mudTo = sink = sinkTo = 0; U.uMud.value = 0; room.showPit(false); setLight(light); pose(); digB.setAttribute('aria-pressed', false); card(); }

// ── 카드
let foldC = false;
const note = k => k ? `<p class="n">${txt(k)}</p>` : '', about = (k, n) => `<h3>${txt('card.' + k)}</h3><p>${txt('card.' + k + 'Text')}</p>` + note(n);
// 찾아보기의 것이면 [이름, 부분, 물체, 덧붙임], 향로를 직접 눌러 고른 나머지는 ['', 부분, 물체, '', 제목의 이름, 설명의 이름]
const figure = ([id, , , more, name, text]) => `<h3>${txt(id ? 'findName.' + id : name)}</h3><p>${txt(id ? 'findText.' + id : text)}</p>` + note(more && 'findNote.' + id);
addEventListener('lang', () => card());
function card() {
  const c = $('#card'), head = t => `<h2>${t}<button id="fold">${txt(foldC ? 'ui.unfold' : 'ui.fold')}</button></h2>`; let h;
  if (dig >= 0) { const i = dig + 1; h = head(txt('dig.head', { i })) + `<h3>${txt('dig.' + i)}</h3><p>${txt('digText.' + i)}</p><p class="n">${txt('digNote.' + i)}</p><div class="set">${dig > 0 ? '<button data-g="-1">' + txt('dig.back') + '</button>' : ''}${dig < 2 ? '<button data-g="1">' + txt('ui.next') + '</button>' : ''}<button data-g="0">${txt('dig.end')}</button></div>`; }
  else { const sec = cutTo_ && !openTo ? about('cut', 'card.cutNote') : openTo ? about('open') : picked ? figure(picked) : about('whole');
    h = head(txt('card.find')) + sec + FIND.map(([t, l]) => `<small>${txt('findGroup.' + t)}</small><div class="set">${l.map(f => `<button data-f="${f[0]}" aria-pressed="${picked === f}">${txt('find.' + f[0])}</button>`).join('')}</div>`).join(''); }
  c.innerHTML = h; c.classList.toggle('fold', foldC); $('#fold').onclick = () => { foldC = !foldC; card(); }; c.querySelectorAll('[data-f]').forEach(b => b.onclick = () => find(ALL.find(f => f[0] === b.dataset.f))); c.querySelectorAll('[data-g]').forEach(b => b.onclick = () => +b.dataset.g ? showDig(dig + +b.dataset.g) : go('전체'));
}

// ── 이름표: 단면과 분해에서 부분을 가리킨다
const TAGS = [['chest', () => V3(-.0066, .5813, .0144), 1, 0], ['way', () => V3(0, .545, .004), 1, 1], ['up', () => hole('up', 3), 1, 1], ['low', () => hole('low', 2), 1, 1], ['ash', () => V3(0, .288, -.045), 1, 0], ['joint', () => V3(0, .249, 0), 1, 0], ['phoenix', () => V3(.012, .56 + .228, .0), 2, 0], ['lid', () => V3(.075, .40 + .15, .02), 2, 0], ['bowl', () => V3(.08, .285 + .062, .03), 2, 0], ['base', () => V3(.02, .13, .03), 2, 0]].map(([t, p, m, l]) => { const e = document.createElement('div'); e.className = 'tag' + (l ? ' l' : ''); e.innerHTML = '<i></i><span></span>'; say(e.lastChild, 'tag.' + t); $('#tags').append(e); return { e, p: p(), m }; });
function hole(k, i) { const [a, h] = burner.H.holes[k][i], r = { up: 52, low: 75 }[k], s = a * Math.PI / 180; return V3(Math.min(-.001, Math.sin(s) * r * .001), .337 + h * .001, Math.cos(s) * r * .001); }
const pv = V3(0, 0, 0); function tags() { const m = dig >= 0 ? 0 : cut > .95 && open < .02 ? 1 : open > .95 && cut < .02 ? 2 : 0; for (const t of TAGS) { const on = t.m === m; t.e.style.opacity = +on; if (!on) continue; pv.copy(t.p).project(camera); t.e.style.transform = `translate(${((pv.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - pv.y) / 2 * innerHeight).toFixed(1)}px)`; if (Math.abs(pv.x) > .98 || Math.abs(pv.y) > .96) t.e.style.opacity = 0; } }

// ── 조작
for (const n in VIEWS) btn('#views', 'view.' + n, () => go(n)).dataset.v = n; for (const n in LIGHTS) btn('#lights', 'light.' + n, () => cutTo(() => { if (dig >= 0) endDig(); setLight(n); })).dataset.l = n;
const setOpen = v => { openTo = v; openB.setAttribute('aria-pressed', !!v); if (dig >= 0) endDig(); if (picked) picked = null; go(v ? '전체' : view || '전체'); card(); return !!v; }, setCut = v => { cutTo_ = v; cutB.setAttribute('aria-pressed', !!v); if (dig >= 0) endDig(); if (v) { picked = null; view = ''; markView(''); const k = ph(), x = wide() ? 1 : 0; moveTo(V3(1.02 * k, .50, .16 * k), V3(0, .405 + openTo * .09, .0 - x * .07), false, { sway: .5, near: .10, far: 2 }); } card(); return !!v; };
const openB = toggle('#see', 'word.분해', !!openTo, () => setOpen(openTo ? 0 : 1)), cutB = toggle('#see', 'view.단면', !!cutTo_, () => setCut(cutTo_ ? 0 : 1)), digB = toggle('#see', 'dig.button', false, () => { if (dig >= 0) { go('전체'); return false; } showDig(0); return true; });
const spinB = toggle('#etc', 'ui.spin', auto, () => { setAuto(!auto); return auto; }); $('#power').value = smoke.power; $('#wind').value = smoke.wind; $('#power').oninput = e => { smoke.power = +e.target.value; }; $('#wind').oninput = e => { smoke.wind = +e.target.value; };
ctl.addEventListener('start', () => { fly = null; held = true; }); ctl.addEventListener('end', () => { held = false; phase = 0; az = 0; if (!keys.free) turn = turn && true; });
let down = null; renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY, performance.now()]; }); renderer.domElement.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || performance.now() - down[2] > 400 || keys.free || dig >= 0) return; const it = burner.pick({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, camera); if (!it || it.name === '뚜껑' || it.name === '몸체') return; const f = ALL.find(f => f[2] === it.name && f[1] === it.part); find(f || ['', it.part, it.name, 0, 'item.' + label(it), it.group && 'group.' + it.group]); });
const label = it => it.name.replace(/ (둘|셋|넷|다섯|위\d|가운데\d|사이\d|아래\d|\d+)$/, '').replace('봉우리의 새', '봉황을 올려다보는 새').replace('나는 새', '하늘을 나는 새').replace(/^나는$/, '나는 새');

// ── 매 순간
function tick(dt) {
  time += dt; U.uT.value = time; room.flick(time); let moving = false; const run = (v, to, s) => { if (v === to) return v; moving = true; return v < to ? Math.min(to, v + dt * s) : Math.max(to, v - dt * s); };
  open = run(open, openTo, .55); cut = run(cut, cutTo_, .8); sink = run(sink, sinkTo, .14); mud = run(mud, mudTo, .30); if (moving) pose(); U.uMud.value = mud; glow = Math.max(picked ? .035 : 0, glow - dt * .5); U.uGlowK.value = Math.min(1, glow);
  if (fly) { glide(fly, dt, 1.7, camera, T, d => Math.min(.10, d * .12)); if (fly.u >= 1) { land(); } } else if (!keys.free) {
    if (auto && !held) { phase += dt; const w = turn ? az + dt * .16 * Math.min(1, phase) : sway * Math.sin(phase * .16 / Math.max(.3, sway) * 1.0), d = w - az; az = w; const p = camera.position, x = p.x - T.x, z = p.z - T.z, X = turn ? 0 : 0, c = Math.cos(d), s = Math.sin(d); if (turn) { const tx = T.x, tz = T.z; for (const v of [p, T]) { const a = v.x, b = v.z; v.x = a * c + b * s; v.z = b * c - a * s; } } else { p.x = T.x + x * c + z * s; p.z = T.z + z * c - x * s; } }
    ctl.update(dt); } else ctl.update(dt); keys.move(dt);
  if (!keys.free) { const p = camera.position; for (let i = 0; i < 40 && solid(p); i++) { const r = Math.hypot(p.x, p.z) + 1e-5; p.x += p.x / r * .004; p.z += p.z / r * .004; } const g = ground(p.x, p.z) + .012; if (p.y < g) p.y = g; } camera.lookAt(T); camera.updateMatrixWorld();
  { const f = camera.position.distanceTo(T); smoke.thin = clamp((T.y - parts.phoenix.o.position.y * .001 - .53) / .03, 0, 1) * clamp((.62 - f) / .2, 0, 1); }   // 봉황을 가까이 볼 때는 연기를 옅게
  if (room.now === '전시실') { const u = clamp((.24 - T.y) / .05, 0, 1) * clamp((T.y - .08) / .05, 0, 1); room.side.intensity = room.side.userData.i * (1 + 1.5 * u); room.side.color.set(0xd2dff2).lerp(WARM, u); }   // 몸체 그늘에 든 용의 머리에 옆빛을 보탠다
  smoke.tick(dt, camera); tags(); burner.cull(camera, dirty || cut > 0 || open > 0, renderer.domElement.height); if (dirty) { renderer.shadowMap.needsUpdate = true; dirty = false; }
}
foldC = compact(); card();
new ResizeObserver(() => $('#panel').style.setProperty('--card', $('#card').offsetHeight + 'px')).observe($('#card'));      // 휴대폰의 언어 단추가 카드에 가리지 않게
setLight(light); pose(); size(); go(VIEWS[q.get('v')] ? q.get('v') : '전체', true); if (q.has('cut')) { setCut(1); fly && (fly.u = 1, land()); } if (q.has('find')) find(ALL.find(f => f[0] === q.get('find')), true); if (q.has('dig')) { showDig(0); if (+q.get('dig')) showDig(+q.get('dig')); mud = mudTo; sink = sinkTo; pose(); if (fly) { fly.u = 1; land(); } }
// 자른 재질은 숨긴 물체에 입혀 두어 첫 화면 뒤에 준비되게 한다
{ const d = new THREE.Group(); d.visible = false; for (const p of Object.values(parts)) { const m = new THREE.Mesh(p.mesh.geometry, p.cut); m.customDepthMaterial = p.depth; m.castShadow = m.receiveShadow = true; d.add(m); } scene.add(d); pose(); (await warm(renderer, scene, camera, comp)).rest.then(() => scene.remove(d)); }
smoke.warm(+(q.get('age') ?? 6)); let last = 0, hold = q.has('still');
if (import.meta.env.VITE_TEST) window.__b = { camera, ctl, T, smoke, burner, room, renderer, parts, U, go, find: n => find(ALL.find(f => f[0] === n), true), tick, comp, solid, set: (p, t) => { fly = null; held = true; auto = false; camera.position.set(...p); T.set(...t); }, FIND: ALL.map(f => f[0]), VIEWS, get az() { return az; } };
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; if (!hold) px.tick(dt); tick(hold ? 0 : dt); comp.render(dt); if (!frame.on) { frame.on = 1; ready(); } } requestAnimationFrame(frame);
