import * as THREE from 'three';
import { $, q, btn, mark, markView, toggle, timeBar, showTime, cutTo, ready } from '../../../../shared/ui.js';
import { Style } from '../../../../shared/style.js';
import { makeRenderer, orbit, makeComposer, warm, cleanPass, fitWindow, skyLight, flight, glide, skipDark } from '../../../../shared/stage.js';
import { moveKeys } from '../../../../shared/move-keys.js';
import { follow } from '../../../../shared/shader.js';
import { S, setHour, phase, place, SEOUL, LONMIN, DAYS, TERMS, termDay, dateText, today, oldTime, clock, termText } from './time.js';
import { U } from './look.js';
import { uSR } from './metal.js';
import { DIALS, STAND, readDir, sunDir, field, inGnomon, axes } from './shape.js';
import { loadTex } from './tex.js';
import { makeDial, makePocket } from './dial.js';
import { makeYard, makeSky } from './yard.js';
import { makePaths } from './paths.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), off = V3(0, 0, 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), compact = () => innerWidth <= 640;
const renderer = makeRenderer(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .008, 900), ctl = orbit(camera, renderer, { minDistance: .05, maxDistance: 9, rotateSpeed: .6 }), T = ctl.target;
const { comp } = makeComposer(renderer, scene, camera, .10, .5, 1.0); comp.insertPass(cleanPass(), 1); const syncCompact = () => document.body.classList.toggle('compact', compact()); syncCompact(); addEventListener('resize', syncCompact);
const style = new Style({ comp, camera });

// ── 해와 그림자. 그림자 지도는 보는 거리에 맞춰 넓이를 바꾼다(반구 안의 그림자는 지도가 아니라 metal.js의 셰이더가 광선으로 계산한다)
skipDark(); const sun = new THREE.DirectionalLight(0xffffff, 0), RANGE = [.30, .75, 3.2]; let range = 1, tick = 0; sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .0006; scene.add(sun, sun.target);
const tx = await loadTex(), sky = makeSky(), yard = makeYard(scene, S, sun); scene.add(sky.sky); const envLight = skyLight(renderer, scene, sky.sky, sky.env, { size: 256 });
const dials = Object.fromEntries(Object.keys(DIALS).map(k => [k, makeDial(k, tx)])), pocket = makePocket(tx, [.243, .085]), paths = makePaths(scene), F = field(); for (const k in dials) scene.add(dials[k].g); scene.add(pocket.g);

// ── 지금의 상태
let hour = clamp(+(q.get('t') ?? 10.6), 0, 23.999), day = q.has('d') ? (TERMS.indexOf(q.get('d')) >= 0 ? termDay[TERMS.indexOf(q.get('d'))] : clamp(+q.get('d') || 0, 0, DAYS - 1)) : today(), D = dials[q.get('dial')] || dials.작은, playing = false, dull = q.has('cloud') ? 1 : 0, dullTo = dull, useLon = false, useEot = false, open = q.has('open') ? 1 : 0, openTo = open, dirty = true, tags = false;
const PLACES = [['서울', SEOUL.lat], ['제주', 33.50], ['하노이', 21.03], ['싱가포르', 1.35], ['런던', 51.51], ['시드니', -33.87]]; if (q.has('place')) place.lat = (PLACES.find(p => p[0] === q.get('place')) || PLACES[0])[1];
const readAt = () => { const [H, dec] = readDir(S.sun.toArray(), D.d.phi); return { H, dec }; }, canRead = () => S.sun.y > 0 && dull < .5 && open < .001;
const tip = new THREE.Vector3(), tipNow = () => tip.copy(S.sun).multiplyScalar(-D.d.R).add(D.O);
function light() {
  setHour(hour, day); follow(U, S, sun, .4); U.uLow.value = S.low; U.uDull.value = dull; U.uSunC.value.copy(S.col); const pow = S.power * (1 - dull * .985); U.uPow.value = pow; sun.intensity = pow > .001 ? pow : 0;
  sky.uCl.value.set(.52 - .34 * dull, .84 - .36 * dull); sky.uGnd.value.copy(S.col).multiplyScalar(pow * Math.max(0, S.sun.y) * .105).addScaledVector(S.zen, .22).addScaledVector(S.hor, .14 + .12 * dull); if (dull) { const g = sky.uGnd.value; g.lerp(off.setScalar(g.x * .3 + g.y * .6 + g.z * .1), dull); }
  envLight(hour + day * 40 + place.lat * 1000 + Math.round(dull * 6) * 3, 1, S.elev < -8 ? 1 : .2); scene.environmentIntensity = 1.05 + .3 * dull + 5 * S.night; renderer.toneMappingExposure = .82 + .5 * S.night + .25 * dull;
  shade();
}
function shade() { sun.position.copy(S.sun).multiplyScalar(4).add(D.O); sun.target.position.copy(D.O).y -= range > 1 ? .5 : .06; sun.position.y += sun.target.position.y - D.O.y; const c = sun.shadow.camera, r = RANGE[range]; if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = .2; c.far = 9; c.updateProjectionMatrix(); sun.shadow.bias = -.00002 * r; sun.shadow.normalBias = r * .0012; } if (!playing || (tick ^= 1)) renderer.shadowMap.needsUpdate = true; }

// ── 읽은 값. 카드에 옛 시각과 절기, 오늘날 시계와의 차이를 적는다
const text = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; }, sgn = m => (m < 0 ? '-' : '+') + Math.abs(m).toFixed(1).replace('.0', '') + '분', html = (id, s) => { const e = $(id); if (e._s !== s) e.innerHTML = e._s = s; };
function read() {
  const step = playing ? 5 : 1; showTime(hour, `${dateText(day)} · ${phase(hour)}${dull > .5 ? ' · 흐림' : ''}`, step); $('#day').value = day; const near = termDay.findIndex(d => d === day); $('#term').value = near < 0 ? -1 : day;
  const r = readAt(), min = (r.H * 4 + 720 + 1440) % 1440, home = Math.abs(place.lat - SEOUL.lat) < .01, eot = S.at.eot, ok = canRead(); let H = r.H + (useLon ? LONMIN / 4 : 0) - (useEot ? eot / 4 : 0); paths.st.clock = ok && (useLon || useEot) ? H : null;
  if (open > .001) { text('#big', '분해해서 보는 중'); text('#sub', '바늘이 제자리에 있어야 시각을 가리킨다'); }
  else if (S.sun.y <= 0) { text('#big', '읽을 수 없음'); text('#sub', '해가 없으니 그림자도 없다'); }
  else if (dull >= .5) { text('#big', '읽을 수 없음'); text('#sub', '구름에 가려 바늘의 그림자가 생기지 않는다'); }
  else { const o = oldTime(r.H, D.d.ke), up = S.at.L >= 270 || S.at.L < 90; text('#big', o.name); text('#sub', `해시계 ${clock(o.from)}~${clock(o.to)} · ${termText(r.dec, up).text}`); }
  const rows = []; if (ok) { rows.push(['바늘 그림자가 가리키는 시각', clock(min)]); if (useLon) rows.push(['경도 차이(동경 135도 표준시)', sgn(LONMIN)]); if (useEot) rows.push(['균시차', sgn(-eot)]); if (useLon || useEot) rows.push([useLon && useEot ? '고친 시각' : '하나만 고친 시각', clock(min + (useLon ? LONMIN : 0) - (useEot ? eot : 0)), 1]); rows.push(['오늘날 시계', clock(Math.floor(hour * 60 + 1e-6))]); }
  html('#tab', rows.map(([a, b, s]) => `<tr${s ? ' class="sum"' : ''}><td>${a}</td><td>${b}</td></tr>`).join('')); say(r, home, ok, eot, min);
}
const TELL = {
  전체: '오목한 솥 안의 뾰족한 바늘(영침) 끝이 반구의 한가운데다. 그 끝의 그림자가 떨어진 자리에서 세로줄로 시각을, 가로줄로 절기를 읽는다.',
  '눈금 읽기': '바늘 뿌리로 모이는 줄이 시각선이다. 한 시진(두 시간)을 여덟 칸으로 나누어 한 칸이 15분(1각)이다. 가로로 휜 열세 줄은 절기선으로 북쪽 끝이 동지, 남쪽 끝이 하지다.',
  '그림자 끝': '해는 점이 아니라 지름 0.53도의 원반이라 그림자 끝이 조금 번진다. 흐린 끝까지 헤아려 읽으면 한 각의 몇 분의 일까지 가늠할 수 있다.',
  글자: '지평환 바깥 칸에는 24방위, 동쪽과 서쪽에는 절기 이름이 있다. 밖에 서서 읽도록 새겼다. 남쪽에는 이름, 북쪽에는 이 해시계를 쓸 곳의 북극 고도가 있다.',
  영침: '바늘은 하늘의 북극을 향해 북극 고도만큼 기운다. 네 갈래 불꽃 모양 날개가 받치고 끝은 송곳처럼 모인다.',
  '용 다리': '네 다리는 구름을 두른 용이다. 작은 앙부일구는 십자 받침 끝마다 거북 발을 달았다.',
  물받이: '십자 받침에는 홈이 파여 있다. 물을 채워 수평을 맞춘다. 기울면 시각도 절기도 어긋난다.',
  휴대용: '세로 5.6cm의 돌 상자에 지름 2.8cm의 반구와 나침반을 넣은 휴대용이다. 나침반으로 북쪽을 맞춘다. 같은 햇빛을 받으므로 큰 해시계와 같은 시각을 가리킨다.',
  마당: '솥이 하늘을 올려다보는 모양이라 앙부(仰釜)라 한다. 하늘의 반구를 그대로 뒤집어 받은 꼴이다.' };
function say(r, home, ok, eot, min) {
  let s = '', warn = false; if (S.sun.y <= 0) s = '밤에는 쓸 수 없다. 조선은 밤과 흐린 날을 위해 자격루 같은 물시계를 함께 두었다.'; else if (dull >= .5) s = '흐린 날에는 빛이 온 하늘에서 고르게 와 그림자가 지지 않는다.';
  else if (!home && ok) { const H0 = S.H, dt = (r.H - H0) * 4, dd = r.dec - S.at.dec; warn = true; const nm = PLACES.find(p => p[1] === place.lat)?.[0]; s = `${nm}의 위도는 ${Math.abs(place.lat).toFixed(1)}도${place.lat < 0 ? '(남위)' : ''}인데 눈금은 북극고 ${D.d.phi.toFixed(1)}도로 새겼다. 같은 순간에 시각은 ${Math.abs(dt).toFixed(0)}분 ${dt < 0 ? '이르게' : '늦게'}, 해의 적위는 ${Math.abs(dd).toFixed(1)}도 ${dd < 0 ? '낮게' : '높게'} 읽힌다.`; }
  else if (useLon && useEot) s = '두 가지를 모두 고치면 오늘날 시계와 맞는다. 파란 고리는 고친 시각의 자리다.'; else if (useLon) s = `서울의 해는 동경 135도보다 약 ${LONMIN.toFixed(0)}분 늦게 남중한다. 표준시는 135도를 따르므로 그만큼 앞서 간다.`; else if (useEot) s = '지구 길이 타원이고 축이 기울어, 해가 남중하는 때는 한 해 동안 앞뒤로 16분쯤 오간다.';
  else if (D.key === '처음') s = '1434년 혜정교와 종묘 앞에 처음 놓은 앙부일구는 남아 있지 않다. 글을 모르는 백성을 위해 시각마다 동물을 그렸다는 기록을 바탕으로 한 추정이며, 동물 그림은 새로 그렸다. 하루를 100각으로 나눈다.';
  else if (D.key === '큰' && view === '전체') s = '지름 35.1cm. 북극 고도를 37도 20분으로 새겼고 절기를 가리키는 짧은 눈금이 지평환 안쪽에 더 있다.'; else if (D.key === '큰' && view === '글자') s = '지평환 바깥 칸에는 24방위, 동쪽과 서쪽에는 절기 이름이 있다. 밖에 서서 읽도록 새겼다. 남쪽에는 한양북극고도 삼십칠도 이십분(漢陽北極高度弎十七度弍十分)이라 적었다.'; else s = TELL[view] || TELL.전체;
  text('#say', s); $('#say').classList.toggle('warn', warn);
}

// ── 시점. at(): [카메라, 바라보는 곳]. near, far: 다가가고 물러날 수 있는 거리, sway: 좌우로 천천히 흔드는 각도
const at = (x, y, z, r = D.d.R) => V3(x * r, y * r, z * r).add(D.O), wide = () => !compact();
const VIEWS = {
  전체: { near: .22, far: 2.6, sway: .55, at: () => { const k = wide() ? 1 : 1.42, r = Math.max(D.d.R, .115), m = paths.st.day || paths.st.year ? 2 : openTo ? 1 : 0; if (m) { const c = D.d.R / r * (m > 1 ? 1.75 : 1.5) * Math.max(1, m > 1 ? .0985 / D.d.R : 1); return [at(1.6 * k * c, 3.6 * k * c, 7 * k * c, r), at(wide() ? .75 : 0, m > 1 ? .55 : .02, 0, r)]; } return [at(1.6 * k, 4.3 * k, 6.7 * k, r), at(wide() ? .55 : 0, -.75, 0, r)]; } },
  '눈금 읽기': { near: .10, far: .9, sway: .22, top: 1.05, at: () => { const k = wide() ? 1 : 1.3; return [at(.15, 4.0 * k, 1.25 * k), at(wide() ? .32 : 0, -.42, -.12)]; } },
  '그림자 끝': { near: .035, far: .5, sway: .18, top: 1.15, tip: true, at: () => { const s = S.sun.y > .03 ? S.sun : V3(...sunDir(0, 0, place.lat)), P = s.clone().multiplyScalar(-D.d.R).add(D.O); return [P.clone().add(V3(-s.x * .25 + .16, 1.25, .62 + .1 * s.z).multiplyScalar(D.d.R * (wide() ? 1 : 1.15))), P]; } },
  글자: { near: .05, far: .9, sway: .30, at: () => { if (D.d.zoo) return [at(-.22, wide() ? 2.1 : 2.7, -1.0), at(wide() ? -.16 : 0, -.80, .12)]; const w = (1 + D.d.Ro / D.d.R) / 2; return [at(-.18, 1.55, w + .95), at(wide() ? .16 : 0, -.12, w - .02)]; } },
  영침: { near: .06, far: .5, sway: .45, at: () => [at(-1.05, 1.5, -.75), at(.02, -.36, .42)] },
  '용 다리': { near: .08, far: .8, sway: .35, at: () => { const a = D.d.leg * Math.PI / 180, r = D.d.R + (D.d.Ro - D.d.R) * .6, y = -D.d.H * .52, d = V3(Math.sin(a), 0, Math.cos(a)), s = V3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(Math.cos(a) * S.sun.x - Math.sin(a) * S.sun.z < 0 ? -1 : 1), c = d.clone().multiplyScalar(r).add(D.O); c.y += y; const L = D.d.H * (wide() ? 1.75 : 2.3); return [c.clone().addScaledVector(d, L * .34).addScaledVector(s, L * .94).add(V3(0, L * .10, 0)), c.addScaledVector(d, wide() ? .012 : 0).add(V3(0, -.008, 0))]; } },
  물받이: { near: .08, far: .8, sway: .35, at: () => { const y = -D.d.H + (D.d.foot || 0) + .02, c = D.O.clone(); c.y += y; return D.d.cr ? [c.clone().add(V3(.30, .075, .34).multiplyScalar(D.d.R / .0985)), c.add(V3(.030, .01, .035))] : [at(1.9, -.55, 2.0), at(.2, -.8, .2)]; } },
  휴대용: { near: .035, far: .5, sway: .5, at: () => { const c = pocket.O.clone().add(V3(0, -.004, .012)); return [c.clone().add(V3(.035, .125, .105).multiplyScalar(wide() ? 1 : 1.25)), c]; } },
  마당: { near: .6, far: 9, sway: .5, at: () => [V3(1.7, 1.95, wide() ? 5.0 : 6.6), V3(.15, 1.15, 0)] },
};
let view = '', fly = null, auto = q.get('spin') !== '0', az0 = 0, az = 0, phase0 = 0, held = false, time = 0;
const f = fitWindow({ renderer, comp, camera, fov: p => p ? 42 : 32, lift: .40, after: () => document.documentElement.style.setProperty('--ph', $('#panel').offsetHeight + 'px') }), { px, size } = f;
// 카메라가 있을 수 있는 가장 낮은 높이: 반구의 안쪽 면, 지평환, 받침대, 마당
const ground = (x, z) => { const r = Math.hypot(x, z), a = Math.max(Math.abs(x), Math.abs(z)), { R, Ro } = D.d, y = D.O.y; if (open < .02) { if (r < R * .93) return y - Math.sqrt(R * R - r * r) + .012; if (r < Ro + .012) return y + .012; } return a < .315 ? STAND.top + .012 : a < .46 ? .14 : .06; };
const inPin = p => { if (open > .02) return false; const { ax, up } = axes(D.d.phi), R = D.d.R, v = [p.x - D.O.x, p.y - D.O.y, p.z - D.O.z].map(x => x / R), d = v[1] * ax[1] + v[2] * ax[2], a = v[1] * up[1] + v[2] * up[2]; return d > -.05 && d < 1 && inGnomon(F, Math.max(d, .001), a, v[0]) < .012 / R * .8; };
const pk = p => pocket.g.visible && Math.abs(p.x - pocket.O.x) < .026 && Math.abs(p.z - pocket.O.z - .0125) < .038 && p.y < pocket.O.y + .012, solid = p => inPin(p) || pk(p) || yard.solid(p);
const keys = moveKeys({ camera, ctl, ground, solid, box: [-12.2, 12.2, -10.2, 24, 9], walk: .10, max: 3, reach: 2.5, onStart: () => { setAuto(false); fly = null; view = ''; held = true; } });
function go(n, instant) { const v = VIEWS[n]; if (!v) return; if (n === '휴대용' && !pocket.g.visible) pick('작은'); view = n; keys.stop(); held = false; markView(n); const [p, t] = v.at(); fly = flight(camera, T, p, t, instant); if (instant) land(); read(); }
function land() { camera.position.copy(fly.p1); T.copy(fly.t1); fly = null; phase0 = time; az = 0; }
const setAuto = v => { auto = v; spinB?.setAttribute('aria-pressed', v); if (v) { phase0 = time; az = 0; } };
function pick(k) { D = dials[k]; for (const n in dials) dials[n].g.visible = n === k; pocket.g.visible = k !== '처음'; mark('#dials button', b => b.dataset.k === k); dirty = true; if (view) go(view === '휴대용' && k === '처음' ? '전체' : view); }

// ── 조작
for (const n in VIEWS) btn('#views', n, () => go(n)).dataset.v = n;
for (const [k, l, t] of [['작은', '작은 것', '지름 24.1cm, 북극고 37도 39분 15초'], ['큰', '큰 것', '지름 35.1cm, 북극고 37도 20분'], ['처음', '1434년(추정)', '혜정교와 종묘 앞에 놓은 첫 앙부일구를 기록으로 추정한 모습']]) btn('#dials', l, () => cutTo(() => pick(k)), '', t).dataset.k = k;
const tog = (label, k) => toggle('#show', label, paths.st[k] = q.has(k), () => { paths.st[k] = !paths.st[k]; dirty = true; if (k !== 'ray' && view === '전체') go(view); return paths.st[k]; });
tog('햇살', 'ray'); tog('해의 하루 길', 'day'); tog('한 해 길', 'year'); toggle('#show', '이름표', tags = q.has('tags'), () => (tags = !tags)); toggle('#show', '분해', !!open, () => { openTo = openTo ? 0 : 1; go('전체'); return !!openTo; }); toggle('#show', '구름', !!dull, () => !!(dullTo = dullTo ? 0 : 1)); const spinB = toggle('#show', '자동 회전', auto, () => { setAuto(!auto); return auto; });
toggle('#fix .set', '경도 차이', useLon = q.has('lon'), () => { dirty = true; return useLon = !useLon; }); toggle('#fix .set', '균시차', useEot = q.has('eot'), () => { dirty = true; return useEot = !useEot; });
const markPlace = () => mark('#where button', b => +b.dataset.l === place.lat); for (const [n, l] of PLACES) btn('#where .set', n, () => { place.lat = l; dirty = true; markPlace(); if (view === '그림자 끝') queueMicrotask(() => go(view)); }, '', `위도 ${l}도`).dataset.l = l; markPlace();
$('#fold').onclick = () => { const c = $('#card').classList.toggle('fold'); $('#fold').textContent = c ? '펴기' : '접기'; $('#fold').setAttribute('aria-expanded', !c); }; if (compact()) $('#fold').click();
{ const s = $('#term'), o = new Option('절기', -1); o.disabled = true; s.append(o); [18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].forEach(k => s.append(new Option(TERMS[k], termDay[k]))); s.onchange = () => { day = +s.value; dirty = true; }; $('#day').max = DAYS - 1; $('#day').oninput = e => { day = +e.target.value; dirty = true; }; }
timeBar({ playing: q.get('play') !== '0' && !matchMedia('(prefers-reduced-motion:reduce)').matches, onPlay: v => { playing = v; dirty = true; }, onHour: h => { hour = h; dirty = true; } });
ctl.addEventListener('start', () => { held = true; });

// ── 이름표
const box = $('#tags'), TAGS = () => { const d = D.d, R = d.R, w = (R + d.Ro) / 2, { ax } = axes(d.phi), a = legA(), y = p => V3(...p), L = [['영침(시각을 가리키는 바늘)', y(ax.map(v => v * R * .45)), [-120, -120]], ['영침 끝 = 반구의 중심', V3(0, 0, 0), [40, -150]], ['시각선', y(sunDir(-32, -3, d.phi)).multiplyScalar(-R), [130, -90]], ['절기선 13줄', y(sunDir(36, 10, d.phi)).multiplyScalar(-R), [-170, -80]], ['지평환', V3(-w * .8, 0, w * .6), [-150, 10]], ['24방위', V3(d.Ro * .93, 0, d.Ro * .06), [110, -30]], [d.post ? '받침(알 수 없음)' : '용을 새긴 다리', a.clone().setY(-d.H * .42), [120, 20]]]; if (d.cr) L.push(['십자 받침과 물홈', V3(0, -d.H + d.foot + d.cr[2], 0).addScaledVector(V3(Math.sin(d.leg * Math.PI / 180 - Math.PI / 2), 0, Math.cos(d.leg * Math.PI / 180 - Math.PI / 2)), d.cr[4] * .62), [-150, 60]]); if (d.foot) L.push(['거북 발', a.clone().multiplyScalar(1.04).setY(-d.H + d.foot * .5), [110, 50]]); return L; }, legA = () => { const a = D.d.leg * Math.PI / 180, r = (D.d.R + D.d.Ro) / 2; return V3(Math.sin(a) * r, 0, Math.cos(a) * r); };
let shown = false; const pv = V3(0, 0, 0); function drawTags() { const on = tags && open < .02 && !fly; if (!on) { if (shown) box.replaceChildren(); shown = false; return; } const L = TAGS(); if (!shown || box.childElementCount !== L.length * 2) { box.replaceChildren(...L.flatMap(l => { const i = document.createElement('i'), e = document.createElement('div'); e.textContent = l[0]; return [i, e]; })); shown = true; } const k = compact() ? .5 : 1; L.forEach(([, p, [dx, dy]], n) => { pv.copy(p).add(D.O).project(camera); const i = box.children[n * 2], e = box.children[n * 2 + 1], x = (pv.x + 1) / 2 * innerWidth, y = (1 - pv.y) / 2 * innerHeight, w = e.offsetWidth, X = clamp(x + dx * k, w / 2 + 6, innerWidth - w / 2 - 6), Y = clamp(y + dy * k, 50, innerHeight - $('#panel').offsetHeight - 40), vis = pv.z < 1 && x > 0 && x < innerWidth && y > 0 && y < innerHeight - $('#panel').offsetHeight - 20; i.style.display = e.style.display = vis ? '' : 'none'; e.style.transform = `translate(${X - w / 2}px,${Y - 12}px)`; i.style.width = Math.hypot(X - x, Y - y) + 'px'; i.style.transform = `translate(${x}px,${y}px) rotate(${Math.atan2(Y - y, X - x)}rad)`; }); }

// ── 한 장면씩
const UP = V3(0, 1, 0), oldTip = V3(0, 0, 0); let t0 = performance.now(), readAtT = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - t0) / 1000); t0 = now; time += dt; px.tick(dt); U.uT.value = time;
  if (playing) { hour += dt * (S.elev < -6 ? 1.6 : .22); if (hour >= 24) { hour -= 24; day = (day + 1) % DAYS; } dirty = true; }
  if (dull !== dullTo) { dull = clamp(dull + Math.sign(dullTo - dull) * dt * 1.1, 0, 1); dirty = true; } if (open !== openTo) { open = clamp(open + Math.sign(openTo - open) * dt * .9, 0, 1); D.place(open * open * (3 - 2 * open)); dirty = true; }
  update(now); const v = VIEWS[view];
  if (fly) { const k = glide(fly, dt, 1.5, camera, T, d => Math.min(.5, d * .16)); if (k >= 1) land(); }
  else if (!keys.free && v) {
    if (v.tip && S.sun.y > .03) { tipNow(); if (oldTip.lengthSq()) { off.subVectors(tip, T); if (off.length() < D.d.R * 1.6 && playing || !held) { camera.position.add(off); T.copy(tip); } } } oldTip.copy(tip);
    if (auto && !held) { const w = v.sway * Math.sin((time - phase0) * .16), a = w - az; az = w; camera.position.sub(T).applyAxisAngle(UP, a).add(T); }
  }
  ctl.minDistance = v?.near ?? .05; ctl.maxDistance = v?.far ?? 9; ctl.maxPolarAngle = v?.top ?? 1.62; ctl.enabled = !fly; keys.move(dt); if (!fly) ctl.update();
  { const p = camera.position, g = ground(p.x, p.z); if (p.y < g) p.y = g; for (let i = 0; i < 40 && !keys.free && solid(p); i++) p.y += .004; if (!fly) camera.lookAt(T); }
  const dist = camera.position.distanceTo(D.O), r = dist < .62 ? 0 : dist < 2.4 ? 1 : 2; if (r !== range) { range = r; shade(); } if (yard.trees.update(dt, camera)) renderer.shadowMap.needsUpdate = true; drawTags(); if (!sun.intensity) renderer.shadowMap.needsUpdate = false; comp.render(dt);
}
let season = -1; function update(now) { if (!dirty) return; dirty = false; light(); { const s = ((day - 60 + DAYS) % DAYS) / DAYS * 4, i = Math.floor(s) % 4; if (i !== season) { season = i; yard.trees.setSeason(['봄', '여름', '가을', '겨울'][i]); } } if (!playing || now - readAtT > 90) { read(); readAtT = now; } else dirty = true; paths.update(D, { h: hour, a: S.at, sun: S.sun, lit: canRead() }); }

size(); view = VIEWS[q.get('v')] ? q.get('v') : '전체'; D = dials[D.key]; for (const n in dials) { dials[n].g.visible = n === D.key; } pocket.g.visible = D.key !== '처음'; mark('#dials button', b => b.dataset.k === D.key); if (open) { dials[D.key].place(1); }
setHour(hour, day); update(0); go(view, true); yard.trees.update(0, camera); await warm(renderer, scene, camera, comp); comp.render(); if (q.has('az')) { const v = VIEWS[view]; camera.position.sub(T).applyAxisAngle(UP, +q.get('az') * v.sway).add(T); held = true; }
if (import.meta.env.VITE_TEST) window.__sun = { S, dials, get D() { return D; }, camera, ctl, renderer, scene, comp, uSR, place, set: (h, d, lat = SEOUL.lat) => { hour = h; day = d; place.lat = lat; playing = false; dirty = true; update(0); }, readAt, THREE, U, yard, termDay };
requestAnimationFrame(t => { t0 = t; frame(t); ready(); });
