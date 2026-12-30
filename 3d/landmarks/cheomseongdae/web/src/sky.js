import * as THREE from 'three';
import { S } from './day.js';
import { U, HEAD } from './look.js';
import { skyLight } from '../../../../shared/stage.js';
import { cloud, milkyWay, skyShader, skyMesh } from '../../../../shared/shader.js';
import { STARS, starAt, starDome } from '../../../../shared/sky.js';
import { t, named } from '../../../../shared/locale.js';
// 하늘: 노을, 해, 구름, 은하수. 돌려주는 것은 하늘빛(반사와 간접광)을 다시 굽는 함수
export function makeSky(renderer, scene) {
  const skyMat = skyShader(U, `${HEAD}${cloud('.47', '.76')}
  void main(){ vec3 d=normalize(vD); float y=max(d.y,0.), s=max(dot(d,uSun),0.); vec3 c=mix(uHor,uZen,sqrt(y));
    c=mix(c,uGlow,(pow(s,4.)*.5+pow(s,40.)*.4)*(.3+.7*exp(-5.*y)));
    if(uNight>.001&&d.y>0.){ ${milkyWay('.20')} }
    float a=0.; if(uNight<.999&&d.y>0.){ vec2 p=d.xz/(y+.13)+vec2(uT*.010,uT*.004); float k=den(p), lit=clamp(k-den(p+normalize(uSun.xz+1e-4)*.13)*.75,0.,1.); a=k*smoothstep(0.,.2,d.y)*.85*(1.-uNight); c=mix(c,mix(mix(uZen,uHor,.55),uCloudCol,clamp(lit*1.5+.12,0.,1.)),a); }
    c+=(uGlow+vec3(.3))*9.*smoothstep(.99972,.99988,s)*smoothstep(-.012,.004,d.y)*(1.-a);
    c=mix(c,uHor*.85,smoothstep(0.,-.03,d.y)); c+=(h21(gl_FragCoord.xy)-.5)*.0022; gl_FragColor=vec4(max(c,0.),1.); }`);
  const sky = skyMesh(skyMat, 4), envLight = skyLight(renderer, scene, sky, skyMat, { size: 128 }); scene.add(sky);      // 가까운 것부터 그려, 가려질 땅과 하늘은 계산하지 않는다
  return envLight;
}

// ── 별: 예일 밝은 별 목록의 실제 위치, 밝기, 색. 항성시에 맞춰 북극성 둘레를 돈다.
const FAR = 9000;
export function makeStars(scene) {
  const { dome, starPx, turn } = starDome(U, S, { ext: ['-.01', '.30'], far: FAR }),
    consMat = new THREE.LineBasicMaterial({ color: 0x7fa6e8, transparent: true, opacity: 0, depthWrite: false }), labels = []; let lineK = 0;
  scene.add(dome);
  // 이름표는 그림에 쓴 글이라 언어가 바뀌면 다시 그린다
  const write = s => {
    const { group, name, star } = s.userData, text = t(named(group, name)), old = s.material.map,
      c = document.createElement('canvas'), x = c.getContext('2d'), f = `500 ${star ? 30 : 34}px "Apple SD Gothic Neo","Noto Sans KR",sans-serif`;
    x.font = f; const w = Math.ceil(x.measureText(text).width) + 16; c.width = w; c.height = 48; x.font = f; x.fillStyle = star ? '#ffe2b0' : '#a9c6ff';
    x.textBaseline = 'middle'; x.fillText(text, 8, 24);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    s.material.map = map; s.userData.w = w / 48; old?.dispose();
  };
  const L = [], tag = (group, name, dir) => {
    const star = group === 'starName', s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: false }));
    s.userData = { group, name, dir, star }; write(s);
    if (star) s.center.set(-.06, .5); s.frustumCulled = false; scene.add(s); labels.push(s);
  };
  addEventListener('lang', () => labels.forEach(write));
  for (const [name, ...id] of STARS.lines) { const c = new THREE.Vector3(); for (let i = 0; i < id.length; i += 2) { const a = starAt(id[i]), b = starAt(id[i + 1]), d = b.clone().sub(a).normalize().multiplyScalar(Math.min(.012, a.distanceTo(b) * .2)); L.push(...a.clone().add(d).multiplyScalar(FAR), ...b.clone().sub(d).multiplyScalar(FAR)); c.add(a).add(b); } tag('constellation', name, c.normalize()); }
  for (const [i, name] of STARS.names) tag('starName', name, starAt(i));
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
  const ln = new THREE.LineSegments(lg, consMat); ln.frustumCulled = false; dome.add(ln);
  const at = new THREE.Vector3();
  return {
    px: starPx,
    // 별자리를 처음부터 켜 둔다
    open() { lineK = 1; },
    // clear: 구름에 덮이지 않은 정도   cons: 별자리를 켰는지   ease: 이번 화면에 다가갈 만큼
    show(clear, cons, ease, camera) {
      const n = S.night, fv = camera.fov / 66;
      turn(n > .01 && clear > 0); lineK += ((cons ? clear : 0) - lineK) * ease; consMat.opacity = .42 * lineK * n;
      for (const s of labels) {
        at.copy(s.userData.dir).applyMatrix3(S.eq); s.material.opacity = (s.userData.star ? .85 : .72) * lineK * n * THREE.MathUtils.clamp((at.y - .05) * 8, 0, 1); s.visible = s.material.opacity > .01; if (!s.visible) continue;
        s.position.copy(at).multiplyScalar(FAR * .9).add(camera.position); const k = .030 * fv * (s.userData.star ? .88 : 1) * (innerHeight > innerWidth ? .72 : 1); s.scale.set(k * s.userData.w, k, 1);
      }
    }
  };
}
