// 동물이 되어 돌아다니기. 움직임, 부딪힘, 따라가는 카메라, 키보드와 조이스틱, 발밑 그림자를 맡는다. 모두 미터로 셈한다
// 동물의 모양은 ../hero/에 있다. Hero의 KIND.mode가 'fly'면 날고 'walk'면 걷는다. 흐름은 docs/implementations/character.md
//
// ── 쓰는 법. three-mesh-bvh를 페이지에 설치하고 vite.config.js의 dedupe에 더한다
//   import { Character } from '../../../../shared/character/index.js';      부딪힐 도형을 만드는 도구는 chunks.js에 있다
//   import { Kestrel } from '../../../../shared/hero/index.js';
//   const hero = new Character({ Hero: Kestrel, label: '황조롱이 모드', box: '#scenes', scene, camera, renderer, ctl, sun, std, comp,
//     solid: { meshes, ground, round }, start, limit, onStart, onStop });
//   첫 화면 뒤에 한 번   hero.prepare()
//   화면마다             if (hero.on) hero.update(dt); else 원래의 카메라 움직임
//   시점 단추에서        hero.leave()
//   fitWindow의 fov는 hero.on일 때 hero.fov를 돌려주게 한다. 그러지 않으면 창 크기가 바뀔 때 화각이 한 번 튄다
//   켜면 페이지의 조작판(#panel)을 첫 줄(.row)만 남기고 접는다. 시각 막대가 첫 줄에 있어야 한다
//   주소에 ch를 붙이면 켠 채로 연다(?ch=1, 동물의 눈으로 보려면 ?ch=2)
//   켜 있는 동안 hero.veil은 카메라에서 이만큼[m] 안의 잎을 그리지 말라는 값. 페이지가 잎의 재질에 넘긴다(나는 동물만)
//
// ── 옵션: 모두
//   Hero      동물의 모양(../hero/의 클래스)
//   label     단추의 글
//   box       단추를 붙일 곳
//   float     단추를 늘 조작판 위에 띄운다(줄이 늘어나 조작판이 높아질 때)
//   scene camera renderer ctl sun std   페이지의 것
//   comp      합성(다시 그릴 판의 종류를 미리 데운다)
//   emit      밤에도 어렴풋이 보이게 더할 빛의 코드
//   unit      장면의 길이 1이 몇 미터인지(기본 1). 1이 아니면 몸을 축척에 맞춘 그룹(hero.base)에 넣고, 카메라와 조작기는 미터로 셈하는
//             대역(hero.camera, hero.ctl)으로 움직인 뒤 페이지의 것에 옮겨 적는다. 여기에 넘기는 자리와 함수는 모두 미터다
//   clip      카메라의 가장 가까운 거리(near)를 둘레가 트였을 때 이만큼[m]까지 늘린다. 아주 먼 데까지 그리는 장면에서 깊이의 자릿수를 아낀다
//   sunless() 햇빛이 들지 않는 방 안이면 true(해의 그림자를 드리우지 않는다)
//   mate      한 페이지에 동물을 둘 둘 때, 둘째를 만들며 첫째 Character를 넘긴다. 옵션과 부딪힐 것(solid)을 물려받으므로 다른 것만 적는다.
//             한쪽을 켜면 다른 쪽은 꺼지고, 나가면 처음 켜기 전의 화면으로 돌아간다. 모델은 처음 누를 때 만든다.
//             페이지는 onStart()에서 this를 지금의 hero로 적어 둔다
//   before()  켜기 바로 전에 할 일. 물속처럼 새가 날 수 없는 화면에서 카메라를 옮겨 두고 true를 돌려주면, 켜기 전의 화면에서 옮겨 가지 않고
//             바로 시작한다
//   onStart() onStop()   켜고 끌 때 페이지가 할 일
//
// ── 옵션: 시작할 자리와 다닐 곳
//   start()   처음 자리 { at: [x, y, z], yaw }. yaw는 0이 +x, 양수가 -z 쪽
//   home(was) 보던 화면(카메라 was) 대신 정해 둔 데서 시작할 때 그 자리 { at, yaw, op }를 돌려준다. op는 카메라가 더 내려다보는 각(음수면
//             올려다본다). 그 밖에는 null. 걷는 동물은 그 자리의 바닥에 맞춘다
//   off(x, y, z)     처음 자리로 삼지 않을 곳이면 true(석탑 위)
//   limit     [x0, x1, z0, z1, 천장]. 가까워지면 부드럽게 돌려세운다
//   ban(x, z, y)     걷는 동물이 가지 않을 곳, 새가 내려앉지 않을 곳이면 true(물, 바깥, 파도가 덮칠 바위)
//
// ── 옵션: 부딪힐 것 solid
//   meshes    부딪힐 Mesh, 또는 [도형, 행렬, 높이] 목록(돌려주는 함수도 된다). 높이를 주면 그보다 위에 있는 삼각형은 버린다(cell이 있을 때).
//             넷째 값은 보이는 것과 다른 도형으로 부딪힐 때 준다. 대신 부딪히는 판이면 보이는 도형, 틈을 메운 상자처럼 보이지 않는 것이면 null.
//             벽을 타는 발이 보이는 면에 닿게 한다
//   cell      주면 작은 도형들을 이 크기[m]의 칸으로 합친다
//   area      [x0, x1, z0, z1] 밖의 도형은 버린다(cell이 있을 때)
//   chunks()  넓은 도시처럼 부딪힐 것이 많을 때, 가까이 갔을 때 하나씩 만들 칸 { box, make(), lid, bar, wire } 목록이나 생성기.
//             make()는 미터로 놓인 도형을 돌려준다. 칸을 만드는 도구로 chunks.js의 split, herd, cover가 있다
//             lid   1이면 보이지 않는 덮개(찻길 위). 몸은 막지만 카메라와 그림자는 지나가고 내려앉지 못한다
//             bar   1이면 보이지만 내려앉지 못하는 곳
//             wire  1이면 가는 줄. 몸은 막지만 나는 동안의 카메라와 그림자는 지나간다
//   roofs     올라설 지붕의 기와 [도형, 행렬] 목록(cell이 있을 때). 기와 대신 매끈한 판으로 부딪힌다
//   wires(x, z, r)   둘레 r 안의 가는 줄(케이블, 기둥) [x0, y0, z0, x1, y1, z1] 목록. 나는 새가 부딪히기 전에 부드럽게 비켜 간다.
//             가늘어서 앞을 내다보는 줄기 하나로는 놓치는 것에만 쓴다
//   round(x, z, r)   둘레의 둥근 것(나무, 바위덩이) [x, y, z, 옆 반지름, 위아래 반지름] 목록
//             여섯째 값이 1이면 잎이라, 나무 밑의 땅에 내려앉을 때는 지나간다
//             일곱째 값이 1이면 움직이는 것(배)이라, 헤엄치던 새가 다가오기 전에 날아오른다
//   ground(x, z)     땅의 높이. 도형만으로 충분하면 뺀다
//   gap       그린 땅이 이만큼[m]까지 낮으면 셈한 높이 대신 그린 땅에 앉힌다. 자리마다 다르면 함수 (x, z)로 준다(그린 땅이 없는 얼음 위는 0)
//   water(x, z)      물의 높이(물결까지). 물이 아닌 곳은 -Infinity. 새가 물속으로 들어가지 않고, KIND.float가 있는 새는 물에 내려앉아 헤엄친다
//   bar(x, z)        셈한 땅이 우거진 갈대밭의 윗면이나 숲처럼 그 위로 날기만 할 곳이면 true. 새가 내려앉거나 걸어 들어가지 않고,
//             내려가기를 누르고 있으면 560m 안의 빈터 쪽으로 돌아간다
//
// ── 옵션: 새
//   roof(x, z)       자리마다 다른 천장이 있으면 준다(비행기가 내려오는 길 밑)
//   zone(x, z)       limit 안에도 새가 들어가지 못하는 넓은 곳이 있으면 준다(활주로와 유도로). 날아도 되면 null, 안 되면 가장 가까운 날아도
//             되는 데까지의 [dx, dz]. 1.7초 앞의 길을 미리 보고 부드럽게 돌아선다. 그 안의 땅과 나무에 앉지 않게 하는 것은 페이지의
//             ban과 perch가 한다
//   swift     높이 떠서 빠르게를 누를 때의 빠르기[m/s]. 넓은 곳에서만 준다
//   top       나는 범위 밖의 높은 곳에서 보다가 켤 때 시작할 높이[m]
//   shun(x, z)       내려앉을 때 되도록 피할 곳(우거진 풀)의 벌점[m]. 그만큼 먼 자리와 견준다
//   flee(x, y, z)    앉아 있던 새가 날아올라야 하면 true(곧 덮칠 파도). 화면마다 묻는다
//   perch     앉을 나무 { near, at, push, hold, cost, peak }
//             near(x, z, r)     우듬지 { x, y, z } 목록
//             at(s, out)        흔들리는 지금 자리
//             push(s, x, z)     민다
//             hold(s, dt)       화면마다. 앉은 가지를 그린다
//             cost              고를 때의 벌점[m]. 기본 1.5, 작을수록 땅보다 먼저 고른다
//             peak(x, y, z)     가까운 높은 꼭대기(주탑)에서 몸까지의 높이[m]. 없으면 Infinity. 바닥이 아주 먼 곳에서도 꼭대기에 내려앉게 한다
//   join(p, yaw)     낄 무리의 빈자리. 끼어들 만큼 가까우면 { x, y, z, vx, vy, vz, beat, look }, 아니면 null. 부드럽게 끌리다가, 방향을
//             틀거나 오르기, 내려가기, 빠르게를 누르면 바로 풀린다
//             beat   날갯짓의 때[라디안]
//             look   무리가 보이게 카메라를 돌릴 각도[라디안]
//
// ── 옵션: 고양이
//   paths     90m 넘게 멀리서 보다가 켤 때 설 길 [[x, y, z], …]의 목록이나 그것을 돌려주는 함수. 없으면 화면 가운데에 가까운 트인 바닥을 찾는다
//   rise      처음 서는 화면을 이만큼[라디안] 올려다보게 한다(높은 것이 하나 서 있는 곳). 걸으면 제자리로 돌아온다
//   climb(x, y, z, n)   벽을 타게 하려면 준다. 그 자리의 벽(n은 벽에서 바깥쪽)을 타도 되면 true(집 안, 석탑은 false)
//   tops      어디서도 벽을 타지 않으면 climb은 늘 false를 돌려주고 tops: false를 함께 준다(안내에서 벽 타기를 뺀다)
//   tall      한 번에 타고 오를 벽의 높이[m]. 이보다 높은 벽은 타지 않는다. 기본 17
//   vault     훌쩍 뛰어넘을 얇은 울타리의 높이[m]. 기본 .66
//   low       바닥에서 천장까지 이만큼[m]보다 낮은 곳에는 들어가지 않는다(건물 밑, 계단 밑, 걸상 밑의 애매한 틈)
//   fall      이 높이 밑으로 떨어지면 안전한 자리로 되돌린다
//   dim()     어두운 방 안이면 true(고양이의 눈동자가 커진다)
//
// ── 걷는 새의 KIND(../hero/의 클래스에 적는다)
//   walk      true나 move/sit.js의 STRUT에서 바꿀 값
//   float     물에 떠서 잠기는 만큼[m]. 있으면 헤엄친다
//   wade      바닥을 딛고 설 물의 깊이[m](안내에만 쓴다. 얕은 물을 땅으로 보는 것은 페이지의 solid.water가 한다)
//   wary      ban인 곳에는 낮게 떠도 저절로 내려앉지 않는다
//   dash      날아오르기 앞서 달리는 시간[초]
//   dance     땅에서 내려가기를 누르고 있으면 춤춘다
//   걸음의 폭과 발의 자리는 Hero.gait { stride(v), feet(step, v) }
import * as THREE from 'three';
import { film, steer } from './camera.js';
import { listen, read } from './input.js';
import { V, Y } from './maths.js';
import { fly } from './move/fly.js';
import { ring } from './move/land.js';
import { STRUT } from './move/sit.js';
import { halt, walk } from './move/walk.js';
import { CSS, ui, hint, say, place } from './panel.js';
import { LAYER, Shade } from './shade.js';
import { Solid } from './solid.js';
import { here, first } from './spot.js';

// 셈에 쓰는 그릇. 화면마다 새로 만들지 않는다
const LK = V();

const pause = ms => new Promise(r => setTimeout(r, ms));

export class Character {
  constructor(given) {
    const { start, ...o } = (this.given = { ...given.mate?.given, ...given });
    Object.assign(this, { fall: -Infinity, emit: '', unit: 1, tall: 17 }, o);
    this.from = start;
    if (this.low) {
      const no = this.ban, a = V();
      this.ban = (x, z, y) => !!no?.(x, z, y) || (y > -1e8 && !!this.solid.ray(a.set(x, y + .06, z), Y, this.low - .06, false));
    }
    this.base = this.scene;
    if (this.unit !== 1) this.twin();
    this.K = o.Hero.KIND;
    this.mode = this.K.mode;
    this.legs = { ...STRUT, ...this.K.walk };
    this.gait = o.Hero.gait;
    this.solid = o.mate?.solid ?? new Solid(o.solid);
    if (o.mate) o.mate.mate = this;
    this.on = false;
    this.eyes = false;
    this.fov = this.K.fov;
    this.pos = V();
    this.vel = V();
    this.yaw = 0;
    this.high = 0;
    this.t = 0;
    this.S = {};
    this.I = { x: 0, y: 0, up: false, down: false, run: false };
    this.held = new Set();
    this.st = { x: 0, y: 0 };
    this.pad = {};
    this.cam = { yaw: 0, pitch: 0, oy: 0, op: 0, idle: 9, dist: this.K.dist, free: this.K.dist, at: V(), look: V(), roll: 0, zoom: 1 };
    this.body = new o.Hero(o.std, { emit: o.emit ?? '' });
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
    const b = document.createElement('button');
    b.className = o.float ? 'hero-btn up' : 'hero-btn';
    b.textContent = o.label;
    b.setAttribute('aria-pressed', false);
    b.title = `${this.K.name}의 몸으로 돌아다니기. 다시 누르거나 Esc를 누르면 돌아온다`;
    b.onclick = () => {
      b.blur();
      this.on ? this.stop() : this.start();
    };
    document.querySelector(o.box).append(b);
    this.button = b;
    const c = new URLSearchParams(location.search).get('ch');
    this.want = c && c !== '0' ? c : null;
    listen(this);
  }
  // ── 길이 1이 1m가 아닌 장면. 몸이 들 그룹과, 미터로 셈하는 카메라와 조작기의 대역을 만든다. 켤 때 페이지의 것을 읽고(pull), 화면마다 옮겨
  //   적는다(push)
  twin() {
    const { camera, ctl, scene, unit } = this,
      pass = k => [
        k,
        {
          get: () => ctl[k],
          set: v => {
            ctl[k] = v;
          },
        },
      ];
    this.real = { c: camera, ctl };
    this.base = new THREE.Group();
    this.base.scale.setScalar(1 / unit);
    scene.add(this.base);
    this.camera = new THREE.PerspectiveCamera();
    this.ctl = Object.defineProperties(
      { target: V() },
      Object.fromEntries(['enabled', 'autoRotate', 'minDistance', 'maxDistance'].map(pass)),
    );
    this.pull();
  }
  pull() {
    if (!this.real) return;
    const { c, ctl } = this.real, m = this.camera, u = this.unit;
    m.position.copy(c.position).multiplyScalar(u);
    m.quaternion.copy(c.quaternion);
    m.up.copy(c.up);
    m.fov = c.fov;
    m.aspect = c.aspect;
    m.near = c.near * u;
    m.far = c.far * u;
    m.view = c.view;
    m.updateProjectionMatrix();
    m.updateMatrixWorld();
    this.ctl.target.copy(ctl.target).multiplyScalar(u);
  }
  push() {
    if (!this.real) return;
    const { c, ctl } = this.real, m = this.camera, u = this.unit;
    c.position.copy(m.position).divideScalar(u);
    c.quaternion.copy(m.quaternion);
    c.up.copy(m.up);
    c.fov = m.fov;
    c.near = m.near / u;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    ctl.target.copy(this.ctl.target).divideScalar(u);
  }
  // ── 준비: 첫 화면이 나온 뒤 조금씩. 끝나기 전에 단추를 누르면 끝나는 대로 켠다
  prepare(rush) {
    if (rush) this.rush = this.solid.rush = true;
    return (this.ready ??= (async () => {
      const go = async g => {
        let t = performance.now();
        for (const _ of g)
          if (performance.now() - t > (this.solid.rush ? 24 : 5)) {
            await pause(this.solid.rush ? 1 : 12);
            t = performance.now();
          }
      };
      await go(this.body.build());
      await (this.solid.work ??= go(this.solid.load()));
      this.body.root.traverse(o => {
        o.layers.enable(LAYER);
      });
      this.shade = new Shade(this.K.cast ?? .5, this.K.shade, this.K.grid, this.unit);
      this.body.root.visible = this.shade.root.visible = false;
      const more = this.mode === 'fly' ? [(this.mark = ring())] : [];
      this.base.add(this.body.root, this.shade.root, ...more);
      const r = this.renderer, T = [this.comp.renderTarget1, this.comp.renderTarget2];
      for (const o of [this.body.root, this.shade.root, ...more]) {
        const to = r.getRenderTarget();
        r.setRenderTarget(T[0]);
        const p = r.compileAsync(o, this.camera, this.scene);
        r.setRenderTarget(to);
        await p;
        await pause(20);
      }
      // 작은 그림에 한 번 그려 두면 처음 보일 때 멈추지 않는다
      for (const g of [this.shade.root, ...more])
        g.traverse(o => {
          if (o.isMesh) o.layers.enable(LAYER);
        });
      for (const rt of new Set(T)) {
        const t = rt.clone();
        t.setSize(4, 4);
        const cam = this.camera.clone(false);
        cam.layers.set(LAYER);
        cam.near /= this.unit;
        cam.far /= this.unit;
        cam.updateProjectionMatrix();
        cam.position.set(0, 0, 3 / this.unit);
        cam.rotation.set(0, 0, 0);
        cam.updateMatrixWorld();
        const to = r.getRenderTarget(), need = r.shadowMap.needsUpdate;
        this.lights(true);
        r.shadowMap.needsUpdate = false;
        for (const g of [this.body.root, this.shade.root, ...more]) {
          g.visible = true;
          r.setRenderTarget(t);
          r.render(this.scene, cam);
          g.visible = false;
          await pause(16);
        }
        r.setRenderTarget(to);
        r.shadowMap.needsUpdate = need;
        t.dispose();
      }
      for (const g of [this.shade.root, ...more])
        g.traverse(o => {
          if (o.isMesh) o.layers.disable(LAYER);
        });
      if ((this.pull(), this.rush || !here(this, this.camera.clone(false)))) this.pos.set(...this.from().at);
      for (let i = 0; i < 60 && this.solid.near(this.pos, 150); i++) await pause(this.rush ? 1 : 16);
      this.done = true;
    })());
  }
  lights(on) {
    this.scene.traverseVisible(o => {
      if (o.isLight) o.layers.enable(LAYER);
    });
  }
  async start(eyes = false) {
    if (this.on || this.busy) return;
    if (!this.done) {
      this.busy = true;
      const t = this.button.textContent;
      this.button.textContent = '준비 중';
      await this.prepare(true);
      this.button.textContent = t;
      this.busy = false;
    }
    const { camera: c, ctl } = this, cut = this.before?.();
    this.pull();
    const was = c.clone(false), R = this.real, old = this.mate?.on ? this.mate : null;
    old?.leave();
    this.onStart?.();
    this.back = {
      p: c.position.clone(), t: ctl.target.clone(), near: c.near, fov: c.fov, auto: ctl.autoRotate, min: ctl.minDistance,
      max: ctl.maxDistance, raw: R && { p: R.c.position.clone(), t: R.ctl.target.clone(), near: R.c.near },
    };
    {
      const y = c.view?.offsetY ?? 0, h = document.getElementById('panel').offsetHeight;
      Object.assign(this.back, { y, h, k: y / (h || 1) });
      this.cam.sink = y;
    }
    if (old) {
      this.back = old.back;
      this.cam.sink = old.cam.sink;
    }
    ctl.enabled = false;
    const s = here(this, was) ?? first(this);
    this.yaw = s.yaw ?? 0;
    this.vel.set(0, 0, 0);
    this.S = {};
    this.safe = [];
    for (const k in this.st) this.st[k] = 0;
    this.held.clear();
    this.pad = {};
    this.eyes = eyes;
    if (s.perch) this.S.perch = this.mode === 'fly';
    if (this.mode === 'fly' && !s.perch) {
      this.S.speed = this.K.speed?.[0] ?? 8;
      this.S.under = !!s.under;
      this.S.wait = s.at ? 0 : 2;
    }
    Object.assign(this.cam, {
      yaw: this.yaw, pitch: 0, oy: 0, gaze: null, op: s.op ?? 0, idle: s.at ? 9 : 0, free: this.K.dist, roll: 0, zoom: 1, first: true,
      glide: s.at || cut ? null : { p: was.position, q: was.quaternion, fov: was.fov, t: 0, T: 0 },
    });
    this.on = true;
    this.body.root.visible = this.shade.root.visible = true;
    this.body.reset?.();
    this.button.setAttribute('aria-pressed', true);
    document.body.classList.add('hero');
    ui(this);
    this.moreBtn.textContent = '더 보기';
    this.moreBtn.setAttribute('aria-expanded', false);
    hint(this, true, 6);
    this.update(1 / 60);
  }
  // 원래 시점으로 돌아간다. leave()는 돌아가지 않고 끄기만 한다(시점 단추를 눌렀을 때)
  stop() {
    if (!this.on) return;
    const { camera: c, ctl, back: b } = this;
    this.leave();
    c.position.copy(b.p);
    ctl.target.copy(b.t);
    c.lookAt(b.t);
    if (b.raw) {
      this.push();
      const { c, ctl } = this.real;
      c.position.copy(b.raw.p);
      ctl.target.copy(b.raw.t);
      c.updateMatrixWorld();
    }
    this.onStop?.();
  }
  leave() {
    if (!this.on) return;
    this.on = false;
    const { camera: c, ctl, back: b } = this;
    this.body.root.visible = this.shade.root.visible = false;
    if (this.mark) this.mark.visible = false;
    this.perch?.hold(null, 0);
    c.near = b.near;
    c.fov = b.fov;
    c.up.set(0, 1, 0);
    document.body.classList.remove('hero', 'hero-open');
    this.bar.remove();
    this.box_.remove();
    if (c.view) {
      const h = document.getElementById('panel').offsetHeight;
      c.view.offsetY = h === b.h ? b.y : b.k * h;
    }
    c.updateProjectionMatrix();
    ctl.enabled = true;
    ctl.autoRotate = b.auto;
    ctl.minDistance = b.min;
    ctl.maxDistance = b.max;
    this.button.setAttribute('aria-pressed', false);
    this.held.clear();
    if (b.raw) {
      this.push();
      this.real.c.near = b.raw.near;
      this.real.c.updateProjectionMatrix();
    }
  }
  update(dt) {
    if (this.real) {
      this.camera.aspect = this.real.c.aspect;
      this.camera.view = this.real.c.view;
    }
    const I = read(this);
    if (this.tipOn && (I.x || I.y || I.up || I.down) && (this.told -= dt) < 0) hint(this, false);
    this.step(dt, I);
    if (this.mode === 'walk') halt(this, I, dt);
    if (this.note && this.t - this.said > 1.8) this.note.classList.remove('on');
    const w = !!this.S.climb;
    if (this.pads && w !== !!this.wallOn) {
      this.wallOn = w;
      this.pads[1].textContent = w ? '놓기' : this.mode === 'fly' ? '내려가기' : '앉기';
    }
    this.solid.free = true;
    this.solid.fine = !!this.S.perch;
    film(this, dt);
    this.shade.update(this, this.solid);
    this.solid.free = false;
    this.push();
  }
  // 한 걸음. 그리지 않고 이것만 되풀이해 시험할 수 있다
  step(dt, I) {
    this.t += dt;
    this.tick = (this.tick ?? 0) + 1;
    if (this.mode === 'walk' && !this.eyes) steer(this, I);
    this.solid.near(this.pos, this.tick % 6 ? 0 : this.mode === 'fly' ? 400 : 60, this.S.stoop && LK.copy(this.vel));
    (this.mode === 'fly' ? fly : walk)(this, I, dt);
    const b = this.body.root;
    b.position.copy(this.pos);
    if (this.mode === 'fly') b.position.y += this.K.high + (this.S.perch ? (this.S.dip ?? 0) : 0);
    this.ctl.target.copy(this.pos);
  }
  // 나는 동안 해의 그림자 지도를 맞출 곳. 몸이 아니라 내려다보는 앞쪽 땅이고, 높이 날수록 넓다. ground: 땅의 높이, S: 고를 반지름 [m]의 작은 것부터.
  //   { at, r }를 돌려준다
  aim(ground, S) {
    const p = this.pos, A = (this.shadow ??= { at: V(), r: S[0] }), up = Math.max(0, p.y - ground(p.x, p.z)),
      want = (400 / 520) * S[0] + up * 1.3, i = S.indexOf(A.r);
    if (i < S.length - 1 && want > S[i + 1]) A.r = S[i + 1];
    else if (i && want < S[i - 1] * 1.05) A.r = S[i - 1];
    const k = Math.min(up * .8, A.r * .4);
    A.at.set(p.x + Math.cos(this.yaw) * k, 0, p.z - Math.sin(this.yaw) * k);
    A.at.y = ground(A.at.x, A.at.z);
    return A;
  }
  // 페이지가 부르는 것: 짧은 안내를 띄운다, 조작판의 자리를 다시 맞춘다
  say(t, keep) {
    say(this, t, keep);
  }
  place() {
    place(this);
  }
}

// 사람들 사이를 낮게 나는 새에게 길을 내준다. 길을 따라 걷는 사람(People의 list)은 새가 바로 앞에 있으면 멈춰 선다. b: 새의 자리(hero.pos). 꺼져 있을
//   때 null을 주면 원래대로 걷는다. 땅을 걷는 동물이면 dt도 준다. 5초가 지나도 비키지 않으면 사람이 돌아서 간다
export function giveWay(list, b, far = 1.5, dt = 0) {
  if (!b && !list.held) return;
  list.held = !!b;
  for (const p of list)
    if (p.path) {
      p.gait ??= p.speed;
      let stop = false;
      if (b) {
        const x = b.x - p.at[0], z = b.z - p.at[2], d = Math.hypot(x, z);
        stop = d < far && Math.abs(b.y - p.at[1] - .9) < 1.7 && x * Math.cos(p.face) - z * Math.sin(p.face) > .2 * d;
      }
      p.speed = stop ? 0 : p.gait;
      p.held = stop ? (p.held ?? 0) + dt : 0;
      if (p.held > 5) {
        p.held = 0;
        p.dir = -(p.dir ?? 1);
      }
    }
}
