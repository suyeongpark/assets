import * as THREE from 'three';
import { G, SW, SE } from './geo.js';
import { U, HEAD, std } from './look.js';
import { Cars, traffic } from '../../../../shared/cars.js';
// 차량: 왕복 6차로. 오른쪽으로 달리므로 송도 쪽(+)은 먼바다 쪽 차로, 영종도 쪽(-)은 인천항 쪽 차로를 쓴다. 공항버스가 많은 다리다
const LANE = 3.6, LEFT = 1.45, EDGE = [.77, 15.17];      // 차로의 폭, 첫 차로의 왼쪽 끝, 그림자를 자를 노면의 왼쪽과 오른쪽 끝(모두 가운데에서 잰 거리)
const ROAD = { path: G.path.map(p => [p[0], p[2] + .02, -p[1]]), two: true, lanes: 3, lw: LANE, off: LEFT, speed: 27.5, gap: 3 * (SE - SW + 1000) / 170, mix: { sedan: 5, suv: 3.2, hatch: .6, van: 1.2, taxi: .8, minitruck: .8, coach: 2, bus: .6, truck: 2 } };
const S1 = G.s0 + (G.path.length - 1) * 10;      // 길의 송도 쪽 끝
// 밤에는 가로등 빛이 차체에도 든다
const body = (o, p) => std(o, { ...p, emit: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.56)*uLamp*.21*(.4+.6*max(vN0.y,0.));' });
export class Traffic extends Cars {
  constructor(scene, sun) {
    const me = { kind: 'sedan', road: ROAD, way: -1, lane: 1, s: 0, speed: 28, hide: true };      // 주행 시점의 차. 흐름에 섞여 달리고, 그리지는 않는다
    super(scene, body, [...traffic([ROAD]), me], { sun, far: 6000, haze: 9500 }); this.me = me; me.k = 2; this.cast = true;      // 화면 밖의 차도 바다에 비치므로 빼지 않는다
    // 불빛은 해무에 묻힌다
    const f = this.fl.mesh.material; Object.assign(f.uniforms, U); f.vertexShader = HEAD + f.vertexShader.replace('vC=aY.rgb*', 'vec3 fv=aX.xyz-cameraPosition; vC=aY.rgb*(1.-fogK(cameraPosition,normalize(fv),length(fv))*.92)*');
    // 그림자는 노면 끝에서 자른다(난간 밖의 허공에 떠 보이지 않게)
    const n = this.list.length, a = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage), m = this.sh.material, old = m.onBeforeCompile; this.sh.geometry.setAttribute('aOff', a); this.off = a;
    m.onBeforeCompile = s => { old(s); s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aOff; varying float vOff; void main() { vOff=aOff;'); s.fragmentShader = s.fragmentShader.replace('void main() {', `varying float vOff; void main() { float y=vOff+vCq.z; if(y<${EDGE[0]}||y>${EDGE[1]}) discard;`); }; m.customProgramCacheKey = () => 'carshade-cut';
  }
  // 주행 시점: s(다리 가운데에서 잰 거리) 둘레에서 앞뒤가 가장 빈 곳에 끼어든다. exact면 꼭 그 자리에 선다
  seat(s, exact) {
    const e = this.me, Q = e.R.Q[1].filter(c => c !== e && c.on), want = S1 - s; let best = [-1e9, want]; for (let o = exact ? 0 : -90; o <= (exact ? 0 : 90); o += 5) { const a = want + o, f = Math.min(90, ...Q.filter(c => c.s >= a).map(c => c.s - a)), b = Math.min(40, ...Q.filter(c => c.s < a).map(c => a - c.s)), k = Math.min(f, b * 2); if (k > best[0]) best = [k, a]; }
    if (exact) for (const c of Q) if (Math.abs(c.s - want) < 24) c.s = want + (c.s < want ? -24 : 24); e.s = best[1]; e.v = 26;
  }
  get ride() { return S1 - this.me.s; }      // 지금 달리는 자리
  spot(ahead, up, o) { const e = this.me, a = this.tmp ??= [0, 0, 0]; e.R.at(e.s + ahead, e.off, a); return o.set(a[0], a[1] + up, a[2]); }
  // 시간대에 따라 다니는 차의 비율이 바뀐다. riding: 주행 시점인가
  update(dt, hour, cam, riding) {
    this.share = .30 + .42 * (hour > 6 && hour < 23 ? 1 : .2) + .28 * Math.min(1, Math.exp(-((hour - 8.3) ** 2) / 3) + Math.exp(-((hour - 18.3) ** 2) / 5)); this.me.k = riding ? -1 : 2; this.lamp = U.uLamp.value; super.update(dt, cam);
    const n = this.sh.count, X = this.sh.instanceMatrix.array, a = this.off; let i = 0; for (const c of this.list) { if (i >= n) break; if (X[i * 16 + 12] === Math.fround(c.at[0]) && X[i * 16 + 14] === Math.fround(c.at[2])) a.array[i++] = c.off; } if (n) { a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true; }
  }
}
