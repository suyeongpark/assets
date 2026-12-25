import * as THREE from 'three';
// 걷는 사람과 나는 새. 몸의 부위 번호(aC.w)에 따라 관절을 돌리므로 여럿을 한 번에 그린다. 앞은 +x
//   aC: 빛깔(0~255)과 부위 번호(0 몸통, 사람은 1·2 다리와 3·4 팔, 새는 1·2 날개). 흰 곳은 인스턴스의 빛깔로 칠한다
//   aP: 엇갈림, 걸음이나 날갯짓의 크기, 페이지가 따로 쓰는 값
export const ROT = 'mat2 rt(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }';
// lean: 팔다리를 더 돌리는 각
export const walkMove = (lean = '') => `float k=aC.w, sw=sin(uT*5.2+aP.x)*aP.y; if(k>.5){ float leg=step(k,2.5), y0=mix(1.41,.90,leg), g=(k<1.5||k>3.5)?1.:-1.; transformed.y-=y0; transformed.xy=rt(sw*g*mix(.34,.46,leg)${lean})*transformed.xy; transformed.y+=y0; } transformed.y+=abs(sw)*.03;`;
const FLAP = 'float z=abs(transformed.z), f=sin(uT*9.+aP.x)*aP.y+.10; transformed.y+=z*sin(f)+max(z-.28,0.)*sin(f)*.5; transformed.z=sg*z*cos(f*.8);';
// perch: aP.y가 0보다 작으면 날개를 접고 앉아 있다
export const birdMove = perch => `float k=aC.w; if(k>.5){ float sg=k<1.5?-1.:1.; ${perch ? `if(aP.y<0.){ transformed.z*=.16; transformed.x=transformed.x*1.2-.06; transformed.y=.055; transformed.z+=sg*.035; } else { ${FLAP} }` : FLAP} }`;
export const WEAR = [[.35, .04, .03], [.03, .08, .22], [.05, .16, .12], [.45, .30, .06], [.10, .10, .11], [.42, .42, .40], [.06, .17, .26], [.28, .09, .14], [.50, .16, .04]];      // 등산복의 빛깔
export function flock(std, geometry, count, move, { bird, emit }) {
  geometry.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
  const I = new THREE.InstancedMesh(geometry, std({ roughness: bird ? .45 : .88, side: bird ? THREE.DoubleSide : THREE.FrontSide }, { vpars: `attribute vec4 aC; attribute vec3 aP; varying vec3 vP; ${ROT}`, pre: move, vert: 'vP=aC.rgb/255.; vP*=vP;', pars: 'varying vec3 vP;', albedo: 'diffuseColor.rgb=min(vP.r,min(vP.g,vP.b))>.97?vColor.rgb:vP;', emit }), count);
  I.setColorAt(0, new THREE.Color(1, 1, 1)); I.frustumCulled = false; I.castShadow = I.receiveShadow = true; return I;
}
const o = new THREE.Object3D();
export function pose(I, i, x, y, z, a, s, pitch = 0, bank = 0) { o.position.set(x, y, z); o.rotation.set(bank, a, pitch, 'YZX'); o.scale.setScalar(s); o.updateMatrix(); I.setMatrixAt(i, o.matrix); }
