import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { HEAD, U } from './look.js';
import { HYANG } from './walk.js';
// 경회루 연못과 향원지: 거울처럼 비치는 물. 두 곳은 멀리 떨어져 있어 가까운 쪽만 그린다
// 층   0번: 경회루 연못에 비치는 것, 1번: 비치지 않는 것, 2번: 경회루 밖에서 볼 때만 비치는 경회루, 3번: 향원지에 비치는 것(비친 모습을 그릴 때만 켠다)
const mirror = (scene, geo) => {
  const m = new Reflector(geo, {
    textureWidth: 1024, textureHeight: 768, clipBias: .003, multisample: 2,
    shader: {
      name: 'Pond', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, ...U },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vU; varying vec3 vW; void main(){ vU=textureMatrix*vec4(position,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D tDiffuse; varying vec4 vU; varying vec3 vW;\n${HEAD}
      void main(){ vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; vec2 p=vW.xz; float a=texture2D(uN,p*vec2(.05,.11)+vec2(uT*.006,uT*.004)).r-.5, b=texture2D(uN,p*vec2(.23,.31)-vec2(uT*.010,-uT*.013)).g-.5;
        vec2 rp=(vec2(a,b)*.9+vec2(b,a)*.6)*mix(.032,.010,smoothstep(10.,120.,dist)); vec2 uv=vU.xy/vU.w+vec2(rp.x*.6,rp.y*1.6); vec3 r=texture2D(tDiffuse,uv).rgb; float f=.10+.80*pow(1.-max(V.y,0.),3.5);
        float day=clamp(uHor.g*1.5,.03,1.); vec3 body=vec3(.020,.042,.032)*day*(.8+.8*texture2D(uN,p*.02).b); gl_FragColor=vec4(hazed(mix(body,r*vec3(.86,.94,.90),clamp(f,0.,.86)),vW),1.); }`
    }
  });
  Object.assign(m.material.uniforms, U); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return m;      // 시각과 물결은 다른 재질과 같은 값을 쓴다
};
// flat: 비치지 않을 때 보이는 수면 [경회루 연못, 향원지]
export function makePonds(scene, flat) {
  const pond = mirror(scene, new THREE.PlaneGeometry(127, 112.5)); pond.position.set(-127.5, -1.33, -418.25);
  const pond2 = mirror(scene, new THREE.ShapeGeometry(new THREE.Shape(HYANG.map(p => new THREE.Vector2(...p))))); pond2.position.y = -.79;
  return {
    list: [pond, pond2],
    // room: 카메라가 있는 방
    show(camera, room) {
      const P = camera.position, d1 = P.distanceTo(pond.position), d2 = Math.hypot(P.x + 11, P.y, P.z + 712);
      pond.visible = room !== 'hall' && d1 < d2 && d1 < (P.y < 9 ? 165 : 340); pond2.visible = !room && d2 < d1 && d2 < 170;
      const rc = pond.getReflectionCamera(camera); rc.layers.set(0); if (room !== 'loft') rc.layers.enable(2); pond2.getReflectionCamera(camera).layers.set(3);
      for (const m of flat[0]) m.visible = !pond.visible; for (const m of flat[1]) m.visible = !pond2.visible;
    }
  };
}
