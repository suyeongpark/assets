import * as THREE from 'three';
import { rng } from '../../../../shared/noise.js';
import { P, ZC, ZG, std } from './look.js';
// 연등: 부처님오신날처럼 마당과 처마에 매단다. 켤 때만 보이게 하는 일은 main.js가 한다
export function buildLotus(scene) {
  const lotus = new THREE.Group(); lotus.visible = false; scene.add(lotus);
  const R = rng(5), pts = [];
  for (let i = 0; i <= 8; i++) { const a = -1.32 + i / 8 * 2.64; pts.push(new THREE.Vector2(.30 * Math.cos(a), .255 * Math.sin(a))); }
  const g = new THREE.LatheGeometry(pts, 14), at = [], C = [[1, .10, .30], [1, .62, .06], [.10, .62, .16], [.06, .24, .90], [1, .07, .04]];
  for (let i = -8; i <= 8; i++) for (let j = 0; j < 25; j++) { const x = i * .74, y = 5 + j * .74; if (Math.hypot(x, y - 17.6) < 1.1) continue; at.push([x, y, ZC + 3.55 - .10 * Math.sin((j % 5) / 5 * Math.PI) - .08 * Math.sin((i + 8) % 4 / 4 * Math.PI), j % 5]); }
  for (let y = 9; y < 29; y += .9) for (const [x, s] of [[-20.6, 0], [21.8, 2]]) at.push([x, y, ZC + 2.02, Math.round(y / .9 + s) % 5]);
  for (let x = -19.5; x < 20; x += .9) if (Math.abs(x) > 5.5) at.push([x, 3.35, ZC + 2.02, Math.round((x + 30) / .9) % 5]);
  for (let i = -5; i <= 5; i++) for (let j = 0; j < 11; j++) at.push([-46.1 + i * .78, 4.4 + j * .78, ZG + 3.6, (j + 1) % 5]);
  for (let x = -68; x < 28; x += 1.15) at.push([x, -25.2, 2.75 + .22 * Math.cos((x + 68) / 11.5 * Math.PI * 2), Math.round((x + 70) / 1.15) % 5]);
  const m = new THREE.InstancedMesh(g, std({ roughness: .75, side: THREE.DoubleSide }, { vpars: 'varying vec3 vL;', vert: 'vL=position;', pars: 'varying vec3 vL;', albedo: 'diffuseColor.rgb*=.80+.20*cos(atan(vL.z,vL.x)*28.);', emit: 'totalEmissiveRadiance+=(diffuseColor.rgb*.85+vec3(.16,.06,.015)*smoothstep(.22,-.2,vL.y))*uLamp*(.92+.08*sin(uT*2.+vI*40.))+diffuseColor.rgb*uSunCol*.10;' }), at.length), o = new THREE.Object3D(), col = new THREE.Color();
  at.forEach(([x, y, z, c], i) => { o.position.copy(P(x, y, z)); o.rotation.y = R() * 6; o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.setRGB(...C[c], THREE.LinearSRGBColorSpace)); });
  m.castShadow = true; lotus.add(m);
  const poles = []; for (const x of [-6.3, 6.3]) for (const y of [4.6, 9.4, 14.2, 19, 23]) poles.push([x, y, ZC, 3.95]);
  for (const x of [-50.4, -41.8]) for (const y of [4, 8.3, 12.6]) poles.push([x, y, ZG, 3.95]);
  for (let x = -68; x < 30; x += 11.5) poles.push([x, -25.2, 0, 3.3]);
  const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(.04, .05, 1, 8).translate(0, .5, 0), std({ color: 0x5f7a5a, roughness: .7 }, {}), poles.length);
  poles.forEach(([x, y, z, h], i) => { o.position.copy(P(x, y, z)); o.rotation.set(0, 0, 0); o.scale.set(1, h, 1); o.updateMatrix(); pm.setMatrixAt(i, o.matrix); });
  lotus.add(pm);
  return lotus;
}
